import {
  collection,
  doc,
  type DocumentData,
  type DocumentSnapshot,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  type AiAnalysisResult,
  type AuditLogEntry,
  CATEGORY_META,
  categoryFromRaw,
  type CitizenFeedback,
  type CivicAnnouncement,
  type CivicDepartment,
  ClusterStatus,
  clusterStatusFromRaw,
  type Complaint,
  type ComplaintCategory,
  ComplaintStatus,
  DEPARTMENT_META,
  getDefaultDepartmentForCategory,
  getEffectivePriority,
  type IssueCluster,
  type OfficerNote,
  PRIORITY_META,
  PRIORITY_ORDER,
  PriorityLevel,
  priorityFromRaw,
  STATUS_META,
  statusFromRaw,
  type TimelineEvent,
  type UploadProgress,
} from '../types/complaint';
import { getCurrentFirebaseUser } from './authService';
import { getFirebaseDb } from './firebaseClient';
import { handleFirestoreError, OperationType } from './firestoreErrorHandler';
import {
  findPossibleDuplicates,
  formatTrackingId,
  haversineDistanceMeters,
  isValidAdminTransition,
} from './issueClusterEngine';
import {
  type PendingPhotoAttachment,
  uploadComplaintPhotos,
  uploadResolutionPhoto,
} from './storageService';

function timestampToMillis(value: unknown, fallback: number = Date.now()): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return fallback;
}

function parseComplaint(docSnap: DocumentSnapshot<DocumentData>): Complaint | null {
  const data = docSnap.data();
  if (!data) return null;

  try {
    const trackingId =
      typeof data.trackingId === 'string' && data.trackingId.trim()
        ? data.trackingId
        : docSnap.id;
    const category = categoryFromRaw(data.category as string | undefined);
    const status = statusFromRaw(data.status as string | undefined);
    const suggestedPriority = priorityFromRaw(data.suggestedPriority as string | undefined);
    const officerPriorityOverride = data.officerPriorityOverride
      ? priorityFromRaw(data.officerPriorityOverride as string)
      : null;

    const createdAt = timestampToMillis(data.createdAt, Date.now());
    const updatedAt = timestampToMillis(data.updatedAt, createdAt);

    const photos = Array.isArray(data.photoUris)
      ? data.photoUris.filter(
          (item): item is string => typeof item === 'string' && item.trim().length > 0,
        )
      : [];

    let aiAnalysis: AiAnalysisResult | null = null;
    if (typeof data.aiAnalysis === 'object' && data.aiAnalysis !== null) {
      const m = data.aiAnalysis as Record<string, unknown>;
      aiAnalysis = {
        suggestedCategory: typeof m.suggestedCategory === 'string' ? m.suggestedCategory : '',
        issueTitle: typeof m.issueTitle === 'string' ? m.issueTitle : '',
        summary: typeof m.summary === 'string' ? m.summary : '',
        detectedProblem: typeof m.detectedProblem === 'string' ? m.detectedProblem : '',
        suggestedPriority:
          typeof m.suggestedPriority === 'string'
            ? m.suggestedPriority
            : PRIORITY_META[suggestedPriority].displayName,
        priorityReason: typeof m.priorityReason === 'string' ? m.priorityReason : '',
        safetyImplications:
          typeof m.safetyImplications === 'string' ? m.safetyImplications : '',
        suggestedDepartment:
          typeof m.suggestedDepartment === 'string' ? m.suggestedDepartment : '',
        keywords: Array.isArray(m.keywords)
          ? m.keywords.filter((k): k is string => typeof k === 'string')
          : [],
        possibleSafetyConcern: Boolean(m.possibleSafetyConcern),
        missingInformation: Array.isArray(m.missingInformation)
          ? m.missingInformation.filter((i): i is string => typeof i === 'string')
          : [],
        recommendedHumanReviewAction:
          typeof m.recommendedHumanReviewAction === 'string'
            ? m.recommendedHumanReviewAction
            : 'Human review required before dispatch',
        imageUnclear: Boolean(m.imageUnclear),
        uncertaintyNote: typeof m.uncertaintyNote === 'string' ? m.uncertaintyNote : '',
        confidence: typeof m.confidence === 'number' ? m.confidence : 0.85,
        isAiGenerated: typeof m.isAiGenerated === 'boolean' ? m.isAiGenerated : true,
        disclaimer:
          typeof m.disclaimer === 'string'
            ? m.disclaimer
            : 'AI-generated suggestion — requires human review',
      };
    }

    const timeline: TimelineEvent[] = Array.isArray(data.timeline)
      ? data.timeline
          .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
          .map((item) => ({
            id: typeof item.id === 'string' ? item.id : crypto.randomUUID(),
            timestamp: timestampToMillis(item.timestamp, createdAt),
            status: statusFromRaw(item.status as string | undefined),
            actor: typeof item.actor === 'string' ? item.actor : '',
            note: typeof item.note === 'string' ? item.note : '',
          }))
      : [];

    return {
      id: trackingId,
      docId: docSnap.id,
      reporterUid: typeof data.reporterUid === 'string' ? data.reporterUid : '',
      title: typeof data.title === 'string' ? data.title : '',
      description: typeof data.description === 'string' ? data.description : '',
      category,
      subcategory: typeof data.subcategory === 'string' ? data.subcategory : '',
      locality: typeof data.locality === 'string' ? data.locality : '',
      ward: typeof data.ward === 'string' && data.ward.trim() ? data.ward : 'General Ward',
      latitude: typeof data.latitude === 'number' ? data.latitude : null,
      longitude: typeof data.longitude === 'number' ? data.longitude : null,
      photoUri: photos[0] ?? null,
      photoUris: photos,
      resolutionPhotoUri:
        typeof data.resolutionPhotoUri === 'string' ? data.resolutionPhotoUri : null,
      status,
      rejectionReason:
        typeof data.rejectionReason === 'string' ? data.rejectionReason : null,
      suggestedPriority,
      officerPriorityOverride,
      assignedDepartment:
        typeof data.assignedDepartment === 'string' && data.assignedDepartment.trim()
          ? data.assignedDepartment
          : getDefaultDepartmentForCategory(category).displayName,
      clusterId: typeof data.clusterId === 'string' ? data.clusterId : null,
      duplicateOfId: typeof data.duplicateOfId === 'string' ? data.duplicateOfId : null,
      aiAnalysis,
      timeline,
      citizenContact: null,
      internalNotes: [],
      resolutionNote: typeof data.resolutionNote === 'string' ? data.resolutionNote : null,
      feedback: null,
      createdAt,
      updatedAt,
      isDemoSeed: false,
    };
  } catch (err) {
    console.error(`[Repository] Failed parsing complaint ${docSnap.id}`, err);
    return null;
  }
}

function parseIssueCluster(docSnap: DocumentSnapshot<DocumentData>): IssueCluster | null {
  const data = docSnap.data();
  if (!data) return null;

  try {
    const createdAt = timestampToMillis(data.createdAt, Date.now());
    const updatedAt = timestampToMillis(data.updatedAt, createdAt);
    return {
      docId: docSnap.id,
      clusterCode:
        typeof data.clusterCode === 'string' && data.clusterCode.trim()
          ? data.clusterCode
          : docSnap.id,
      title: typeof data.title === 'string' ? data.title : '',
      category: categoryFromRaw(data.category as string | undefined),
      areaLabel: typeof data.areaLabel === 'string' ? data.areaLabel : '',
      ward: typeof data.ward === 'string' ? data.ward : '',
      centroidLat: typeof data.centroidLat === 'number' ? data.centroidLat : null,
      centroidLng: typeof data.centroidLng === 'number' ? data.centroidLng : null,
      complaintIds: Array.isArray(data.complaintIds)
        ? data.complaintIds.filter((id): id is string => typeof id === 'string')
        : [],
      reportCount: typeof data.reportCount === 'number' ? data.reportCount : 1,
      severity: priorityFromRaw(data.severity as string | undefined),
      status: clusterStatusFromRaw(data.status as string | undefined),
      createdAt,
      updatedAt,
    };
  } catch (err) {
    console.error(`[Repository] Failed parsing cluster ${docSnap.id}`, err);
    return null;
  }
}

function timelineToFirestore(events: TimelineEvent[]) {
  return events.slice(-50).map((ev) => ({
    id: ev.id,
    timestamp: ev.timestamp,
    status: ev.status,
    actor: ev.actor,
    note: ev.note,
  }));
}

async function writeAuditLog(
  complaintDocId: string,
  actorUid: string,
  actorName: string,
  action: string,
  details: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const logRef = doc(collection(db, 'complaints', complaintDocId, 'audit_logs'));
  try {
    await setDoc(logRef, {
      actorUid,
      actorName: actorName.slice(0, 100) || 'Administrator',
      action: action.slice(0, 100),
      details: details.slice(0, 1000) || action,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, logRef.path);
  }
}

export interface SyncStateUpdate {
  complaints?: Complaint[];
  clusters?: IssueCluster[];
  announcements?: CivicAnnouncement[];
  loading?: boolean;
  error?: string | null;
}

export function startAuthenticatedSync(
  uid: string,
  onUpdate: (update: SyncStateUpdate) => void,
): () => void {
  const db = getFirebaseDb();
  if (!db || !uid) {
    onUpdate({
      complaints: [],
      clusters: [],
      announcements: [],
      loading: false,
      error: db ? null : 'Cloud Firestore is not initialized.',
    });
    return () => {};
  }

  let publicComplaints: Complaint[] = [];
  let myComplaints: Complaint[] = [];
  let publicLoaded = false;
  let myLoaded = false;

  const emitMergedComplaints = () => {
    const map = new Map<string, Complaint>();
    for (const item of [...myComplaints, ...publicComplaints]) {
      const key = item.docId || item.id;
      if (!map.has(key)) {
        map.set(key, item);
      }
    }
    const sorted = Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
    onUpdate({
      complaints: sorted,
      loading: !(publicLoaded && myLoaded),
      error: null,
    });
  };

  onUpdate({ loading: true, error: null });

  const unsubPublic = onSnapshot(
    query(collection(db, 'complaints'), where('isPublic', '==', true)),
    (snap) => {
      publicComplaints = snap.docs
        .map((d) => parseComplaint(d))
        .filter((c): c is Complaint => c !== null);
      publicLoaded = true;
      emitMergedComplaints();
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'complaints');
      onUpdate({ loading: false, error: err.message || 'Failed to sync civic reports.' });
    },
  );

  const unsubMy = onSnapshot(
    query(collection(db, 'complaints'), where('reporterUid', '==', uid)),
    (snap) => {
      myComplaints = snap.docs
        .map((d) => parseComplaint(d))
        .filter((c): c is Complaint => c !== null);
      myLoaded = true;
      emitMergedComplaints();
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'complaints');
      onUpdate({ loading: false, error: err.message || 'Failed to sync your reports.' });
    },
  );

  const unsubClusters = onSnapshot(
    query(collection(db, 'issue_clusters'), where('isPublic', '==', true)),
    (snap) => {
      const list = snap.docs
        .map((d) => parseIssueCluster(d))
        .filter((c): c is IssueCluster => c !== null)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      onUpdate({ clusters: list });
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'issue_clusters');
    },
  );

  const unsubAnnouncements = onSnapshot(
    query(collection(db, 'announcements'), where('active', '==', true)),
    (snap) => {
      const list: CivicAnnouncement[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: typeof data.title === 'string' ? data.title : '',
            message: typeof data.message === 'string' ? data.message : '',
            createdAt: timestampToMillis(data.createdAt, 0),
          };
        })
        .sort((a, b) => b.createdAt - a.createdAt);
      onUpdate({ announcements: list });
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'announcements');
    },
  );

  return () => {
    unsubPublic();
    unsubMy();
    unsubClusters();
    unsubAnnouncements();
  };
}

export function subscribeInternalNotes(
  complaintDocId: string,
  isAdmin: boolean,
  onData: (notes: OfficerNote[]) => void,
): () => void {
  const db = getFirebaseDb();
  if (!db || !isAdmin || !complaintDocId) {
    onData([]);
    return () => {};
  }
  const path = `complaints/${complaintDocId}/internal_notes`;
  return onSnapshot(
    collection(db, 'complaints', complaintDocId, 'internal_notes'),
    (snap) => {
      const notes = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            timestamp: timestampToMillis(data.createdAt, 0),
            author: typeof data.authorName === 'string' ? data.authorName : 'Officer',
            authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
            note: typeof data.note === 'string' ? data.note : '',
          };
        })
        .sort((a, b) => b.timestamp - a.timestamp);
      onData(notes);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
      onData([]);
    },
  );
}

export function subscribeComplaintFeedback(
  complaintDocId: string,
  viewerUid: string,
  isAdmin: boolean,
  onData: (feedback: CitizenFeedback | null) => void,
): () => void {
  const db = getFirebaseDb();
  if (!db || !complaintDocId || !viewerUid) {
    onData(null);
    return () => {};
  }
  const baseRef = collection(db, 'complaints', complaintDocId, 'feedback');
  const q = isAdmin ? baseRef : query(baseRef, where('reporterUid', '==', viewerUid));
  return onSnapshot(
    q,
    (snap) => {
      const first = snap.docs[0];
      if (!first) {
        onData(null);
        return;
      }
      const data = first.data();
      onData({
        id: first.id,
        reporterUid: typeof data.reporterUid === 'string' ? data.reporterUid : '',
        rating: typeof data.rating === 'number' ? data.rating : 5,
        resolvedConfirmed:
          typeof data.resolvedConfirmed === 'boolean' ? data.resolvedConfirmed : true,
        comment: typeof data.comment === 'string' ? data.comment : '',
        createdAt: timestampToMillis(data.createdAt, 0),
      });
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `complaints/${complaintDocId}/feedback`);
      onData(null);
    },
  );
}

export function subscribePrivateContact(
  complaintDocId: string,
  viewerUid: string,
  isAdmin: boolean,
  onData: (contact: string | null) => void,
): () => void {
  const db = getFirebaseDb();
  if (!db || !complaintDocId || !viewerUid) {
    onData(null);
    return () => {};
  }
  const baseRef = collection(db, 'complaints', complaintDocId, 'private_contact');
  const q = isAdmin ? baseRef : query(baseRef, where('reporterUid', '==', viewerUid));
  return onSnapshot(
    q,
    (snap) => {
      const val = snap.docs[0]?.data()?.contactValue;
      onData(typeof val === 'string' ? val : null);
    },
    (err) => {
      handleFirestoreError(
        err,
        OperationType.LIST,
        `complaints/${complaintDocId}/private_contact`,
      );
      onData(null);
    },
  );
}

export function subscribeAuditLogs(
  complaintDocId: string,
  isAdmin: boolean,
  onData: (logs: AuditLogEntry[]) => void,
): () => void {
  const db = getFirebaseDb();
  if (!db || !isAdmin || !complaintDocId) {
    onData([]);
    return () => {};
  }
  return onSnapshot(
    collection(db, 'complaints', complaintDocId, 'audit_logs'),
    (snap) => {
      const logs = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
            actorName: typeof data.actorName === 'string' ? data.actorName : '',
            action: typeof data.action === 'string' ? data.action : '',
            details: typeof data.details === 'string' ? data.details : '',
            timestamp: timestampToMillis(data.createdAt, 0),
          };
        })
        .sort((a, b) => b.timestamp - a.timestamp);
      onData(logs);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `complaints/${complaintDocId}/audit_logs`);
      onData([]);
    },
  );
}

function findMatchingCluster(
  clusters: IssueCluster[],
  category: ComplaintCategory,
  locality: string,
  lat: number | null,
  lng: number | null,
): IssueCluster | undefined {
  return clusters.find((cluster) => {
    if (cluster.status === ClusterStatus.DISMISSED || cluster.status === ClusterStatus.RESOLVED) {
      return false;
    }
    if (cluster.category !== category) return false;
    const geoClose =
      lat !== null &&
      lng !== null &&
      cluster.centroidLat !== null &&
      cluster.centroidLng !== null &&
      haversineDistanceMeters(lat, lng, cluster.centroidLat, cluster.centroidLng) <= 400;
    const areaOverlap =
      locality.trim().length > 0 &&
      cluster.areaLabel.trim().length > 0 &&
      (cluster.areaLabel.toLowerCase().includes(locality.toLowerCase()) ||
        locality.toLowerCase().includes(cluster.areaLabel.toLowerCase()));
    return geoClose || areaOverlap;
  });
}

export interface SubmitComplaintInput {
  title: string;
  description: string;
  category: ComplaintCategory;
  subcategory?: string;
  locality: string;
  ward: string;
  latitude: number | null;
  longitude: number | null;
  attachments: PendingPhotoAttachment[];
  citizenContact?: string | null;
  aiAnalysis?: AiAnalysisResult | null;
  existingComplaints: Complaint[];
  existingClusters: IssueCluster[];
  onUploadProgress?: (p: UploadProgress) => void;
}

export async function submitComplaint(input: SubmitComplaintInput): Promise<Complaint> {
  const db = getFirebaseDb();
  const fbUser = getCurrentFirebaseUser();
  if (!db || !fbUser?.uid) {
    throw new Error('Sign in with Google before submitting a civic report.');
  }

  const reporterUid = fbUser.uid;
  const cleanTitle = input.title.trim().slice(0, 160);
  const cleanDesc = input.description.trim().slice(0, 2000);
  const cleanLocality = input.locality.trim().slice(0, 240);
  const cleanWard = (input.ward.trim() || 'General Ward').slice(0, 120);

  if (cleanTitle.length < 3 || cleanDesc.length < 10 || cleanLocality.length < 2) {
    throw new Error('Title (3+), description (10+), and locality (2+) are required.');
  }

  const nextSeq = input.existingComplaints.length + 1;
  const trackingId = `${formatTrackingId(nextSeq)}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
  const docRef = doc(collection(db, 'complaints'));
  const now = Date.now();

  const uploadedUrls =
    input.attachments.length > 0
      ? await uploadComplaintPhotos(
          reporterUid,
          docRef.id,
          input.attachments,
          input.onUploadProgress,
        )
      : [];
  const cleanPhotos = uploadedUrls.filter((u) => u.length <= 950).slice(0, 5);

  const suggestedPrio = input.aiAnalysis?.suggestedPriority
    ? priorityFromRaw(input.aiAnalysis.suggestedPriority)
    : PriorityLevel.MEDIUM;

  const assignedDept =
    input.aiAnalysis?.suggestedDepartment?.trim().slice(0, 120) ||
    getDefaultDepartmentForCategory(input.category).displayName;

  const initialTimeline: TimelineEvent[] = [
    {
      id: crypto.randomUUID(),
      timestamp: now,
      status: ComplaintStatus.SUBMITTED,
      actor: fbUser.displayName || 'Citizen',
      note: `Complaint registered via JanSetu 2.0 (${trackingId}).`,
    },
  ];

  const aiMap = input.aiAnalysis
    ? {
        suggestedCategory: input.aiAnalysis.suggestedCategory,
        issueTitle: input.aiAnalysis.issueTitle,
        summary: input.aiAnalysis.summary,
        detectedProblem: input.aiAnalysis.detectedProblem,
        suggestedPriority: input.aiAnalysis.suggestedPriority,
        priorityReason: input.aiAnalysis.priorityReason,
        safetyImplications: input.aiAnalysis.safetyImplications,
        suggestedDepartment: input.aiAnalysis.suggestedDepartment,
        keywords: input.aiAnalysis.keywords.slice(0, 8),
        possibleSafetyConcern: input.aiAnalysis.possibleSafetyConcern,
        missingInformation: input.aiAnalysis.missingInformation.slice(0, 6),
        recommendedHumanReviewAction: input.aiAnalysis.recommendedHumanReviewAction,
        imageUnclear: input.aiAnalysis.imageUnclear,
        uncertaintyNote: input.aiAnalysis.uncertaintyNote,
        confidence: Number(input.aiAnalysis.confidence),
        isAiGenerated: input.aiAnalysis.isAiGenerated,
        disclaimer: input.aiAnalysis.disclaimer,
      }
    : undefined;

  const matchingCluster = findMatchingCluster(
    input.existingClusters,
    input.category,
    cleanLocality,
    input.latitude,
    input.longitude,
  );

  const duplicateCandidates = findPossibleDuplicates({
    existingComplaints: input.existingComplaints,
    title: cleanTitle,
    description: cleanDesc,
    category: input.category,
    locality: cleanLocality,
    latitude: input.latitude,
    longitude: input.longitude,
    photoUris: cleanPhotos,
  });

  let linkedClusterId: string | null = matchingCluster?.docId ?? null;
  const linkedDuplicateId: string | null = duplicateCandidates[0]?.existingComplaintId ?? null;

  try {
    if (matchingCluster && matchingCluster.docId) {
      const updatedIds = Array.from(new Set([...matchingCluster.complaintIds, docRef.id])).slice(
        0,
        50,
      );
      const newCount = Math.min(10000, matchingCluster.reportCount + 1);
      const updatedSeverity =
        PRIORITY_ORDER[suggestedPrio] > PRIORITY_ORDER[matchingCluster.severity]
          ? suggestedPrio
          : matchingCluster.severity;

      await updateDoc(doc(db, 'issue_clusters', matchingCluster.docId), {
        complaintIds: updatedIds,
        reportCount: newCount,
        severity: updatedSeverity,
        updatedAt: serverTimestamp(),
      });
    } else if (duplicateCandidates.length > 0) {
      const firstMatched = input.existingComplaints.find(
        (c) => c.id === duplicateCandidates[0].existingComplaintId,
      );
      const clusterRef = doc(collection(db, 'issue_clusters'));
      const memberIds = Array.from(
        new Set([firstMatched ? firstMatched.docId || firstMatched.id : null, docRef.id].filter(Boolean)),
      ) as string[];
      const clusterCode = `CL-${input.category.slice(0, 4)}-${crypto
        .randomUUID()
        .slice(0, 6)
        .toUpperCase()}`;

      const clusterPayload: Record<string, unknown> = {
        clusterCode,
        title: `${CATEGORY_META[input.category].displayName} cluster near ${cleanLocality}`.slice(
          0,
          160,
        ),
        category: input.category,
        areaLabel: cleanLocality.slice(0, 200),
        ward: cleanWard,
        complaintIds: memberIds,
        reportCount: memberIds.length,
        severity: suggestedPrio,
        status: ClusterStatus.OPEN,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.latitude !== null && input.longitude !== null) {
        clusterPayload.centroidLat = input.latitude;
        clusterPayload.centroidLng = input.longitude;
      }
      await setDoc(clusterRef, clusterPayload);
      linkedClusterId = clusterRef.id;
    }

    const payload: Record<string, unknown> = {
      trackingId,
      reporterUid,
      title: cleanTitle,
      description: cleanDesc,
      category: input.category,
      locality: cleanLocality,
      ward: cleanWard,
      photoUris: cleanPhotos,
      status: ComplaintStatus.SUBMITTED,
      suggestedPriority: suggestedPrio,
      assignedDepartment: assignedDept,
      isPublic: true,
      timeline: timelineToFirestore(initialTimeline),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (input.subcategory?.trim()) {
      payload.subcategory = input.subcategory.trim().slice(0, 100);
    }
    if (input.latitude !== null && input.longitude !== null) {
      payload.latitude = input.latitude;
      payload.longitude = input.longitude;
    }
    if (linkedClusterId) payload.clusterId = linkedClusterId;
    if (linkedDuplicateId) payload.duplicateOfId = linkedDuplicateId;
    if (aiMap) payload.aiAnalysis = aiMap;

    await setDoc(docRef, payload);

    const cleanContact = input.citizenContact?.trim().slice(0, 200);
    if (cleanContact && cleanContact.length >= 3) {
      await setDoc(doc(db, 'complaints', docRef.id, 'private_contact', 'contact_01'), {
        reporterUid,
        contactValue: cleanContact,
        createdAt: serverTimestamp(),
      });
    }

    return {
      id: trackingId,
      docId: docRef.id,
      reporterUid,
      title: cleanTitle,
      description: cleanDesc,
      category: input.category,
      subcategory: input.subcategory ?? '',
      locality: cleanLocality,
      ward: cleanWard,
      latitude: input.latitude,
      longitude: input.longitude,
      photoUri: cleanPhotos[0] ?? null,
      photoUris: cleanPhotos,
      resolutionPhotoUri: null,
      status: ComplaintStatus.SUBMITTED,
      rejectionReason: null,
      suggestedPriority: suggestedPrio,
      officerPriorityOverride: null,
      assignedDepartment: assignedDept,
      clusterId: linkedClusterId,
      duplicateOfId: linkedDuplicateId,
      aiAnalysis: input.aiAnalysis ?? null,
      timeline: initialTimeline,
      citizenContact: null,
      internalNotes: [],
      resolutionNote: null,
      feedback: null,
      createdAt: now,
      updatedAt: now,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docRef.path);
    throw err;
  }
}

export async function editCitizenComplaint(
  complaint: Complaint,
  updates: { title: string; description: string; locality: string; ward: string },
): Promise<void> {
  const db = getFirebaseDb();
  const fbUser = getCurrentFirebaseUser();
  if (!db || !fbUser?.uid) throw new Error('Authentication required.');
  if (complaint.reporterUid !== fbUser.uid) {
    throw new Error('Only the original reporter can edit this complaint.');
  }
  if (complaint.status !== ComplaintStatus.SUBMITTED) {
    throw new Error('Edits are locked once review has started.');
  }

  const cleanTitle = updates.title.trim().slice(0, 160);
  const cleanDesc = updates.description.trim().slice(0, 2000);
  const cleanLocality = updates.locality.trim().slice(0, 240);
  const cleanWard = (updates.ward.trim() || 'General Ward').slice(0, 120);

  if (cleanTitle.length < 3 || cleanDesc.length < 10 || cleanLocality.length < 2) {
    throw new Error('Title (3+), description (10+), and locality (2+) are required.');
  }

  const docKey = complaint.docId || complaint.id;
  try {
    await updateDoc(doc(db, 'complaints', docKey), {
      title: cleanTitle,
      description: cleanDesc,
      locality: cleanLocality,
      ward: cleanWard,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `complaints/${docKey}`);
    throw err;
  }
}

export async function updateComplaintStatus(params: {
  complaint: Complaint;
  newStatus: ComplaintStatus;
  actor: string;
  note: string;
  resolutionPhotoSource?: File | string | null;
  rejectionReason?: string | null;
  onUploadProgress?: (p: UploadProgress) => void;
}): Promise<void> {
  const db = getFirebaseDb();
  const fbUser = getCurrentFirebaseUser();
  if (!db || !fbUser?.uid) throw new Error('Authentication required.');

  const { complaint, newStatus, actor, note, resolutionPhotoSource, rejectionReason } = params;
  const docKey = complaint.docId || complaint.id;

  if (!isValidAdminTransition(complaint.status, newStatus)) {
    throw new Error(`Invalid transition from ${complaint.status} to ${newStatus}`);
  }

  const cleanReason = rejectionReason?.trim().slice(0, 500) ?? null;
  if (newStatus === ComplaintStatus.REJECTED && (!cleanReason || cleanReason.length < 5)) {
    throw new Error('Rejection reason (at least 5 characters) is required.');
  }

  let resolvedPhotoUrl: string | null = null;
  if (resolutionPhotoSource) {
    resolvedPhotoUrl = await uploadResolutionPhoto(
      docKey,
      resolutionPhotoSource,
      params.onUploadProgress,
    );
  }

  const now = Date.now();
  const effectiveNote =
    (note.trim() || `Status updated to ${STATUS_META[newStatus].displayName}`).slice(0, 1000);
  const updatedTimeline: TimelineEvent[] = [
    ...complaint.timeline,
    {
      id: crypto.randomUUID(),
      timestamp: now,
      status: newStatus,
      actor,
      note: effectiveNote,
    },
  ];

  const updates: Record<string, unknown> = {
    status: newStatus,
    timeline: timelineToFirestore(updatedTimeline),
    updatedAt: serverTimestamp(),
  };
  if (resolvedPhotoUrl && resolvedPhotoUrl.length <= 1000) {
    updates.resolutionPhotoUri = resolvedPhotoUrl;
  }
  if (newStatus === ComplaintStatus.RESOLVED) {
    updates.resolutionNote = effectiveNote;
  }
  if (newStatus === ComplaintStatus.REJECTED && cleanReason) {
    updates.rejectionReason = cleanReason;
  }

  try {
    await updateDoc(doc(db, 'complaints', docKey), updates);
    await writeAuditLog(docKey, fbUser.uid, actor, `STATUS_${newStatus}`, effectiveNote);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `complaints/${docKey}`);
    throw err;
  }
}

export async function overrideComplaintPriority(
  complaint: Complaint,
  newPriority: PriorityLevel,
  actor: string,
  reason: string,
): Promise<void> {
  const db = getFirebaseDb();
  const fbUser = getCurrentFirebaseUser();
  if (!db || !fbUser?.uid) throw new Error('Authentication required.');

  const docKey = complaint.docId || complaint.id;
  const now = Date.now();
  const currentPrio = getEffectivePriority(complaint);
  const details = `Priority updated from ${PRIORITY_META[currentPrio].displayName} to ${PRIORITY_META[newPriority].displayName}. Reason: ${reason.trim() || 'Officer assessment'}`;

  const updatedTimeline: TimelineEvent[] = [
    ...complaint.timeline,
    {
      id: crypto.randomUUID(),
      timestamp: now,
      status: complaint.status,
      actor,
      note: details,
    },
  ];

  try {
    await updateDoc(doc(db, 'complaints', docKey), {
      officerPriorityOverride: newPriority,
      timeline: timelineToFirestore(updatedTimeline),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(docKey, fbUser.uid, actor, 'PRIORITY_OVERRIDE', details);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `complaints/${docKey}`);
    throw err;
  }
}

export async function reassignComplaintDepartment(
  complaint: Complaint,
  newDepartment: CivicDepartment,
  actor: string,
  note: string = '',
): Promise<void> {
  const db = getFirebaseDb();
  const fbUser = getCurrentFirebaseUser();
  if (!db || !fbUser?.uid) throw new Error('Authentication required.');

  const docKey = complaint.docId || complaint.id;
  const deptName = DEPARTMENT_META[newDepartment].displayName;
  const details = note.trim()
    ? `Assigned to ${deptName}. ${note.trim()}`
    : `Assigned to ${deptName}.`;

  const nextStatus =
    complaint.status === ComplaintStatus.SUBMITTED ||
    complaint.status === ComplaintStatus.UNDER_REVIEW ||
    complaint.status === ComplaintStatus.VERIFIED
      ? ComplaintStatus.ASSIGNED
      : complaint.status;

  const updatedTimeline: TimelineEvent[] = [
    ...complaint.timeline,
    {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      status: nextStatus,
      actor,
      note: details,
    },
  ];

  try {
    await updateDoc(doc(db, 'complaints', docKey), {
      assignedDepartment: deptName,
      status: nextStatus,
      timeline: timelineToFirestore(updatedTimeline),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(docKey, fbUser.uid, actor, 'DEPARTMENT_ASSIGN', details);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `complaints/${docKey}`);
    throw err;
  }
}

export async function overrideComplaintCategory(
  complaint: Complaint,
  newCategory: ComplaintCategory,
  actor: string,
  newSubcategory: string = '',
): Promise<void> {
  const db = getFirebaseDb();
  const fbUser = getCurrentFirebaseUser();
  if (!db || !fbUser?.uid) throw new Error('Authentication required.');

  const docKey = complaint.docId || complaint.id;
  const details = `Category corrected from ${CATEGORY_META[complaint.category].displayName} to ${CATEGORY_META[newCategory].displayName}.`;

  const updatedTimeline: TimelineEvent[] = [
    ...complaint.timeline,
    {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      status: complaint.status,
      actor,
      note: details,
    },
  ];

  const updates: Record<string, unknown> = {
    category: newCategory,
    assignedDepartment: getDefaultDepartmentForCategory(newCategory).displayName,
    timeline: timelineToFirestore(updatedTimeline),
    updatedAt: serverTimestamp(),
  };
  if (newSubcategory.trim()) {
    updates.subcategory = newSubcategory.trim().slice(0, 100);
  }

  try {
    await updateDoc(doc(db, 'complaints', docKey), updates);
    await writeAuditLog(docKey, fbUser.uid, actor, 'CATEGORY_OVERRIDE', details);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `complaints/${docKey}`);
    throw err;
  }
}

export async function addOfficerNote(
  complaint: Complaint,
  author: string,
  note: string,
): Promise<void> {
  const db = getFirebaseDb();
  const fbUser = getCurrentFirebaseUser();
  if (!db || !fbUser?.uid) throw new Error('Authentication required.');

  const cleanNote = note.trim().slice(0, 1500);
  if (cleanNote.length < 2) {
    throw new Error('Internal note must be at least 2 characters.');
  }

  const docKey = complaint.docId || complaint.id;
  const noteRef = doc(collection(db, 'complaints', docKey, 'internal_notes'));
  try {
    await setDoc(noteRef, {
      authorUid: fbUser.uid,
      authorName: author.slice(0, 100) || 'Municipal Officer',
      note: cleanNote,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, noteRef.path);
    throw err;
  }
}

export async function addCitizenFeedback(
  complaint: Complaint,
  rating: number,
  resolvedConfirmed: boolean,
  comment: string,
): Promise<void> {
  const db = getFirebaseDb();
  const fbUser = getCurrentFirebaseUser();
  if (!db || !fbUser?.uid) throw new Error('Authentication required.');

  if (complaint.status !== ComplaintStatus.RESOLVED) {
    throw new Error('Feedback is only enabled once the issue is Resolved.');
  }

  const docKey = complaint.docId || complaint.id;
  const feedbackRef = doc(db, 'complaints', docKey, 'feedback', 'citizen_feedback');
  const payload: Record<string, unknown> = {
    reporterUid: fbUser.uid,
    rating: Math.min(5, Math.max(1, Math.round(rating))),
    resolvedConfirmed,
    createdAt: serverTimestamp(),
  };
  const cleanComment = comment.trim().slice(0, 600);
  if (cleanComment) {
    payload.comment = cleanComment;
  }

  try {
    await setDoc(feedbackRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, feedbackRef.path);
    throw err;
  }
}

export async function updateClusterStatus(
  clusterDocId: string,
  newStatus: ClusterStatus,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firestore not initialized.');
  if (!clusterDocId.trim()) throw new Error('Cluster ID missing.');

  try {
    await updateDoc(doc(db, 'issue_clusters', clusterDocId), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `issue_clusters/${clusterDocId}`);
    throw err;
  }
}
