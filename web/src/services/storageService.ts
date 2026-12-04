import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import type { UploadProgress } from '../types/complaint';
import { getFirebaseStorage } from './firebaseClient';

const MAX_EDGE_PX = 1280;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const PRIMARY_QUALITY = 0.85;
const FALLBACK_QUALITY = 0.68;

export interface PendingPhotoAttachment {
  id: string;
  previewUrl: string;
  file?: File;
  remoteUrl?: string;
}

export function isRemoteStorageUrl(uri: string): boolean {
  const trimmed = uri.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('gs://')
  );
}

export function isLegacyLocalUri(uri: string): boolean {
  const trimmed = uri.trim();
  if (!trimmed || isRemoteStorageUrl(trimmed) || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return false;
  }
  return (
    trimmed.startsWith('content://') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('/')
  );
}

export function hasAnyLegacyLocalAttachment(uris: string[]): boolean {
  return uris.some((uri) => isLegacyLocalUri(uri));
}

export function buildComplaintPhotoPath(
  reporterUid: string,
  complaintDocId: string,
  index: number,
  timestamp: number = Date.now(),
): string {
  const safeUid = reporterUid.trim();
  const safeDocId = complaintDocId.trim();
  return `complaints/${safeUid}/${safeDocId}/photo_${index + 1}_${timestamp}.jpg`;
}

export function buildResolutionPhotoPath(
  complaintDocId: string,
  timestamp: number = Date.now(),
): string {
  const safeDocId = complaintDocId.trim();
  return `resolutions/${safeDocId}/resolution_${timestamp}.jpg`;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to decode selected image.'));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Image JPEG compression produced empty output.'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      quality,
    );
  });
}

export async function compressImageForUpload(source: File | string): Promise<Blob> {
  let objectUrl: string | null = null;
  const src =
    typeof source === 'string' ? source : (objectUrl = URL.createObjectURL(source));

  try {
    const img = await loadImageElement(src);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    const maxDim = Math.max(width, height);
    const scale = maxDim > MAX_EDGE_PX ? MAX_EDGE_PX / maxDim : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let blob = await canvasToBlob(canvas, PRIMARY_QUALITY);
    if (blob.size > MAX_UPLOAD_BYTES) {
      blob = await canvasToBlob(canvas, FALLBACK_QUALITY);
    }
    if (blob.size > MAX_UPLOAD_BYTES) {
      throw new Error('Selected image exceeds 5 MB upload limit even after compression.');
    }
    return blob;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export async function compressImageToBase64(
  source: File | string,
  maxDimension: number = 1024,
): Promise<{ base64: string; mimeType: string }> {
  let objectUrl: string | null = null;
  const src =
    typeof source === 'string' ? source : (objectUrl = URL.createObjectURL(source));

  try {
    const img = await loadImageElement(src);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const maxDim = Math.max(width, height);
    const scale = maxDim > maxDimension ? maxDimension / maxDim : 1;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const base64 = dataUrl.split(',')[1] ?? '';
    return { base64, mimeType: 'image/jpeg' };
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

async function uploadBlobWithProgress(
  path: string,
  blob: Blob,
  currentFileIndex: number,
  totalFiles: number,
  label: string,
  onProgress: (p: UploadProgress) => void,
): Promise<string> {
  const storage = getFirebaseStorage();
  if (!storage) {
    throw new Error('Firebase Storage is not configured.');
  }
  const storageRef = ref(storage, path);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, blob, { contentType: 'image/jpeg' });
    task.on(
      'state_changed',
      (snapshot) => {
        onProgress({
          currentFileIndex,
          totalFiles,
          bytesTransferred: snapshot.bytesTransferred,
          totalBytes: snapshot.totalBytes || blob.size,
          label,
        });
      },
      (error) => reject(error),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      },
    );
  });
}

export async function uploadComplaintPhotos(
  reporterUid: string,
  complaintDocId: string,
  attachments: PendingPhotoAttachment[],
  onProgress: (p: UploadProgress) => void = () => {},
): Promise<string[]> {
  const limited = attachments.slice(0, 5);
  const results: string[] = [];

  for (let idx = 0; idx < limited.length; idx++) {
    const item = limited[idx];
    const currentIndex = idx + 1;

    if (item.remoteUrl && isRemoteStorageUrl(item.remoteUrl)) {
      onProgress({
        currentFileIndex: currentIndex,
        totalFiles: limited.length,
        bytesTransferred: 100,
        totalBytes: 100,
        label: `Verified photo ${currentIndex} of ${limited.length}`,
      });
      results.push(item.remoteUrl);
      continue;
    }

    onProgress({
      currentFileIndex: currentIndex,
      totalFiles: limited.length,
      bytesTransferred: 0,
      totalBytes: 100,
      label: `Compressing photo ${currentIndex} of ${limited.length}...`,
    });

    const source = item.file ?? item.previewUrl;
    const blob = await compressImageForUpload(source);
    const path = buildComplaintPhotoPath(reporterUid, complaintDocId, idx);

    const downloadUrl = await uploadBlobWithProgress(
      path,
      blob,
      currentIndex,
      limited.length,
      `Uploading photo ${currentIndex} of ${limited.length}...`,
      onProgress,
    );
    results.push(downloadUrl);
  }

  return results;
}

export async function uploadResolutionPhoto(
  complaintDocId: string,
  source: File | string,
  onProgress: (p: UploadProgress) => void = () => {},
): Promise<string> {
  if (typeof source === 'string' && isRemoteStorageUrl(source)) {
    return source.trim();
  }

  onProgress({
    currentFileIndex: 1,
    totalFiles: 1,
    bytesTransferred: 0,
    totalBytes: 100,
    label: 'Compressing resolution evidence...',
  });

  const blob = await compressImageForUpload(source);
  const path = buildResolutionPhotoPath(complaintDocId);

  return uploadBlobWithProgress(
    path,
    blob,
    1,
    1,
    'Uploading resolution evidence...',
    onProgress,
  );
}
