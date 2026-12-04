package com.example.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.util.Log
import com.google.firebase.storage.FirebaseStorage
import com.google.firebase.storage.StorageMetadata
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.util.UUID
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

data class UploadProgress(
    val currentFileIndex: Int = 0,
    val totalFiles: Int = 0,
    val bytesTransferred: Long = 0L,
    val totalBytes: Long = 0L,
    val label: String = ""
) {
    val overallFraction: Float
        get() {
            if (totalFiles <= 0) return 0f
            val perFileFraction = if (totalBytes > 0L) {
                (bytesTransferred.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f)
            } else {
                0f
            }
            return (((currentFileIndex - 1).coerceAtLeast(0) + perFileFraction) / totalFiles.toFloat()).coerceIn(0f, 1f)
        }
}

object JanSetuStorageManager {
    private const val TAG = "JanSetuStorage"
    private const val MAX_IMAGE_DIMENSION = 1280
    private const val JPEG_QUALITY_DEFAULT = 85
    private const val JPEG_QUALITY_COMPACT = 68
    private const val MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // Enforced in storage.rules

    private val storage: FirebaseStorage? by lazy {
        try {
            FirebaseStorage.getInstance()
        } catch (e: Exception) {
            Log.w(TAG, "FirebaseStorage unavailable: ${e.message}")
            null
        }
    }

    fun isRemoteStorageUrl(uri: String?): Boolean {
        if (uri.isNullOrBlank()) return false
        val lower = uri.trim().lowercase()
        return lower.startsWith("https://") || lower.startsWith("http://")
    }

    fun isLegacyLocalUri(uri: String?): Boolean {
        if (uri.isNullOrBlank()) return false
        val lower = uri.trim().lowercase()
        return lower.startsWith("content://") || lower.startsWith("file://")
    }

    fun hasAnyLegacyLocalAttachment(uris: List<String>, resolutionPhotoUri: String? = null): Boolean {
        return uris.any { isLegacyLocalUri(it) } || isLegacyLocalUri(resolutionPhotoUri)
    }

    fun buildComplaintPhotoPath(
        reporterUid: String,
        complaintDocId: String,
        index: Int,
        uniqueSuffix: String = UUID.randomUUID().toString().take(8)
    ): String {
        val safeUid = reporterUid.trim().replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
        val safeDoc = complaintDocId.trim().replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
        return "complaints/$safeUid/$safeDoc/evidence_${index}_$uniqueSuffix.jpg"
    }

    fun buildResolutionPhotoPath(
        complaintDocId: String,
        uniqueSuffix: String = UUID.randomUUID().toString().take(8)
    ): String {
        val safeDoc = complaintDocId.trim().replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
        return "resolutions/$safeDoc/proof_$uniqueSuffix.jpg"
    }

    suspend fun uploadComplaintPhotos(
        context: Context,
        reporterUid: String,
        complaintDocId: String,
        uris: List<String>,
        onProgress: (UploadProgress) -> Unit = {}
    ): Result<List<String>> {
        if (uris.isEmpty()) return Result.success(emptyList())
        if (reporterUid.isBlank() || complaintDocId.isBlank()) {
            return Result.failure(
                IllegalArgumentException("Authenticated reporter UID and complaint ID are required to upload photos.")
            )
        }

        val cleanUris = uris.map { it.trim() }.filter { it.isNotBlank() }.take(5)
        val localCount = cleanUris.count { !isRemoteStorageUrl(it) }
        val uploadedUrls = mutableListOf<String>()
        var localIndex = 0

        for ((idx, rawUri) in cleanUris.withIndex()) {
            if (isRemoteStorageUrl(rawUri)) {
                uploadedUrls.add(rawUri)
                continue
            }
            localIndex++
            val storagePath = buildComplaintPhotoPath(reporterUid, complaintDocId, idx + 1)
            val result = uploadSingleLocalImage(
                context = context,
                uriString = rawUri,
                storagePath = storagePath,
                fileIndex = localIndex,
                totalFiles = localCount,
                label = "Uploading evidence photo $localIndex of $localCount...",
                onProgress = onProgress
            )
            if (result.isFailure) {
                return Result.failure(
                    result.exceptionOrNull()
                        ?: IllegalStateException("Failed to upload evidence photo #$localIndex.")
                )
            }
            uploadedUrls.add(result.getOrThrow())
        }
        return Result.success(uploadedUrls)
    }

    suspend fun uploadResolutionPhoto(
        context: Context,
        complaintDocId: String,
        uriString: String,
        onProgress: (UploadProgress) -> Unit = {}
    ): Result<String> {
        val clean = uriString.trim()
        if (clean.isBlank()) return Result.failure(IllegalArgumentException("Resolution photo URI is blank."))
        if (isRemoteStorageUrl(clean)) return Result.success(clean)
        if (complaintDocId.isBlank()) {
            return Result.failure(IllegalArgumentException("Complaint document ID is required."))
        }
        return uploadSingleLocalImage(
            context = context,
            uriString = clean,
            storagePath = buildResolutionPhotoPath(complaintDocId),
            fileIndex = 1,
            totalFiles = 1,
            label = "Uploading resolution proof photo...",
            onProgress = onProgress
        )
    }

    private suspend fun uploadSingleLocalImage(
        context: Context,
        uriString: String,
        storagePath: String,
        fileIndex: Int,
        totalFiles: Int,
        label: String,
        onProgress: (UploadProgress) -> Unit
    ): Result<String> {
        val storageInstance = storage ?: return Result.failure(
            IllegalStateException("Firebase Storage is not initialized on this device.")
        )

        val encodedBytes = compressUriToJpegBytes(context, uriString)
            ?: return Result.failure(
                IllegalStateException("Could not read selected image file. Please re-pick or retake the photo.")
            )

        if (encodedBytes.size > MAX_UPLOAD_BYTES) {
            return Result.failure(
                IllegalArgumentException("Compressed photo exceeds the 5 MB security limit.")
            )
        }

        val storageRef = storageInstance.reference.child(storagePath)
        val metadata = StorageMetadata.Builder()
            .setContentType("image/jpeg")
            .build()

        onProgress(
            UploadProgress(
                currentFileIndex = fileIndex,
                totalFiles = totalFiles,
                bytesTransferred = 0L,
                totalBytes = encodedBytes.size.toLong(),
                label = label
            )
        )

        return try {
            suspendCancellableCoroutine { cont ->
                val uploadTask = storageRef.putBytes(encodedBytes, metadata)
                uploadTask.addOnProgressListener { snapshot ->
                    onProgress(
                        UploadProgress(
                            currentFileIndex = fileIndex,
                            totalFiles = totalFiles,
                            bytesTransferred = snapshot.bytesTransferred,
                            totalBytes = snapshot.totalByteCount.coerceAtLeast(encodedBytes.size.toLong()),
                            label = label
                        )
                    )
                }
                uploadTask.addOnSuccessListener {
                    if (cont.isActive) cont.resume(Unit)
                }
                uploadTask.addOnFailureListener { exc ->
                    if (cont.isActive) cont.resumeWithException(exc)
                }
                cont.invokeOnCancellation {
                    uploadTask.cancel()
                }
            }
            val downloadUrl = storageRef.downloadUrl.await().toString()
            Result.success(downloadUrl)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Firebase Storage upload failed for $storagePath", e)
            val reason = e.localizedMessage?.takeIf { it.isNotBlank() } ?: "Unknown storage error"
            Result.failure(
                IllegalStateException("Photo upload failed: $reason. Please check connectivity and retry.")
            )
        }
    }

    private suspend fun compressUriToJpegBytes(context: Context, uriString: String): ByteArray? {
        return withContext(Dispatchers.IO) {
            var bitmap: Bitmap? = null
            try {
                val uri = Uri.parse(uriString)
                bitmap = decodeScaledBitmap(context, uri) ?: return@withContext null

                val firstPass = ByteArrayOutputStream().use { out ->
                    bitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY_DEFAULT, out)
                    out.toByteArray()
                }
                if (firstPass.size <= MAX_UPLOAD_BYTES) {
                    firstPass
                } else {
                    ByteArrayOutputStream().use { out ->
                        bitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY_COMPACT, out)
                        out.toByteArray()
                    }
                }
            } catch (e: Exception) {
                Log.w(TAG, "Failed compressing photo URI $uriString: ${e.message}")
                null
            } finally {
                bitmap?.recycle()
            }
        }
    }

    private fun decodeScaledBitmap(context: Context, uri: Uri): Bitmap? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val source = ImageDecoder.createSource(context.contentResolver, uri)
            ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
                val maxDim = maxOf(info.size.width, info.size.height).coerceAtLeast(1)
                if (maxDim > MAX_IMAGE_DIMENSION) {
                    val scale = MAX_IMAGE_DIMENSION.toFloat() / maxDim.toFloat()
                    decoder.setTargetSize(
                        (info.size.width * scale).toInt().coerceAtLeast(1),
                        (info.size.height * scale).toInt().coerceAtLeast(1)
                    )
                }
                decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            }
        } else {
            val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, boundsOpts)
            }
            val maxDim = maxOf(boundsOpts.outWidth, boundsOpts.outHeight).coerceAtLeast(1)
            var sampleSize = 1
            while (maxDim / sampleSize > MAX_IMAGE_DIMENSION) {
                sampleSize *= 2
            }
            val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, decodeOpts)
            }
        }
    }
}
