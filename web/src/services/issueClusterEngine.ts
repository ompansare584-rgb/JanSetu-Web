import {
  CATEGORY_META,
  type CivicAnalyticsSnapshot,
  type Complaint,
  type ComplaintCategory,
  ComplaintStatus,
  type DuplicateSuggestion,
  getAllPhotoUris,
  getEffectivePriority,
  PriorityLevel,
} from '../types/complaint';

const EARTH_RADIUS_METERS = 6371000.0;
const DUPLICATE_PROXIMITY_METERS = 350.0;
const DUPLICATE_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

export function formatTrackingId(
  sequenceNumber: number,
  year: number = new Date().getFullYear(),
): string {
  const safeSeq = Math.max(1, Math.floor(sequenceNumber));
  return `JS-${year}-${String(safeSeq).padStart(4, '0')}`;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export function tokenize(input: string): Set<string> {
  const parts = input.toLowerCase().split(/[^a-z0-9\u0900-\u097F]+/);
  return new Set(parts.filter((part) => part.length > 2));
}

export interface FindDuplicatesParams {
  existingComplaints: Complaint[];
  title: string;
  description: string;
  category: ComplaintCategory;
  locality: string;
  latitude?: number | null;
  longitude?: number | null;
  photoUris?: string[];
  referenceTimestampMs?: number;
  excludeId?: string | null;
}

export function findPossibleDuplicates(params: FindDuplicatesParams): DuplicateSuggestion[] {
  const {
    existingComplaints,
    title,
    description,
    category,
    locality,
    latitude = null,
    longitude = null,
    photoUris = [],
    referenceTimestampMs = Date.now(),
    excludeId = null,
  } = params;

  const queryTokens = tokenize(`${title} ${description} ${locality}`);
  const normalizedPhotos = new Set(photoUris.map((u) => u.trim()).filter(Boolean));
  const suggestions: DuplicateSuggestion[] = [];

  const lowerLocality = locality.trim().toLowerCase();

  for (const comp of existingComplaints) {
    if (excludeId && (comp.id === excludeId || comp.docId === excludeId)) continue;
    if (comp.status === ComplaintStatus.REJECTED) continue;

    const sameCategory = comp.category === category;
    const compTokens = tokenize(`${comp.title} ${comp.description} ${comp.locality}`);

    const intersection: string[] = [];
    queryTokens.forEach((tok) => {
      if (compTokens.has(tok)) intersection.push(tok);
    });
    const unionSize = new Set([...queryTokens, ...compTokens]).size;
    const jaccard = unionSize === 0 ? 0 : intersection.length / unionSize;

    const lowerCompLocality = comp.locality.trim().toLowerCase();
    const localityOverlap =
      lowerLocality.length > 0 &&
      lowerCompLocality.length > 0 &&
      (lowerCompLocality.includes(lowerLocality) || lowerLocality.includes(lowerCompLocality));

    const distanceMeters =
      latitude !== null &&
      longitude !== null &&
      comp.latitude !== null &&
      comp.longitude !== null
        ? haversineDistanceMeters(latitude, longitude, comp.latitude, comp.longitude)
        : null;

    const geoClose = distanceMeters !== null && distanceMeters <= DUPLICATE_PROXIMITY_METERS;
    const photoMatch =
      normalizedPhotos.size > 0 &&
      getAllPhotoUris(comp).some((uri) => normalizedPhotos.has(uri.trim()));
    const withinTimeWindow = Math.abs(referenceTimestampMs - comp.createdAt) <= DUPLICATE_WINDOW_MS;

    let score = 0;
    const reasons: string[] = [];

    if (sameCategory) {
      score += 0.25;
    }
    if (distanceMeters !== null && distanceMeters <= DUPLICATE_PROXIMITY_METERS) {
      score += 0.35;
      reasons.push(`Within ${Math.floor(distanceMeters)}m radius`);
    } else if (localityOverlap) {
      score += 0.25;
      reasons.push(`Matching area (${comp.locality})`);
    }
    if (jaccard >= 0.15) {
      score += Math.min(0.35, jaccard * 0.6);
      if (intersection.length > 0) {
        reasons.push(`Shared terms: ${intersection.slice(0, 3).join(', ')}`);
      }
    }
    if (photoMatch) {
      score += 0.25;
      reasons.push('Matching evidence photo');
    }
    if (!withinTimeWindow) {
      score *= 0.7;
    }

    const qualifies =
      (sameCategory && (geoClose || localityOverlap)) || photoMatch || score >= 0.45;

    if (qualifies) {
      const reasonText =
        reasons.length > 0
          ? reasons.join(' • ')
          : `Similar ${CATEGORY_META[comp.category].displayName} report in ${comp.locality}`;

      suggestions.push({
        existingComplaintId: comp.id,
        existingTitle: comp.title,
        locality: comp.locality,
        status: comp.status,
        similarityReason: reasonText,
        similarityScore: Math.min(0.99, Math.max(0.1, score)),
        clusterId: comp.clusterId,
      });
    }
  }

  return suggestions.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, 5);
}

export function computeAnalytics(
  complaints: Complaint[],
  activeClusterCount: number = 0,
): CivicAnalyticsSnapshot {
  const total = complaints.length;
  const submitted = complaints.filter((c) => c.status === ComplaintStatus.SUBMITTED).length;
  const underReview = complaints.filter((c) => c.status === ComplaintStatus.UNDER_REVIEW).length;
  const verified = complaints.filter((c) => c.status === ComplaintStatus.VERIFIED).length;
  const assigned = complaints.filter((c) => c.status === ComplaintStatus.ASSIGNED).length;
  const inProgress = complaints.filter((c) => c.status === ComplaintStatus.IN_PROGRESS).length;
  const resolvedComplaints = complaints.filter((c) => c.status === ComplaintStatus.RESOLVED);
  const resolved = resolvedComplaints.length;
  const rejected = complaints.filter((c) => c.status === ComplaintStatus.REJECTED).length;

  const resolutionRatePct = total === 0 ? 0 : Math.floor((resolved / total) * 100);
  const highCritical = complaints.filter((c) => {
    const eff = getEffectivePriority(c);
    return eff === PriorityLevel.HIGH || eff === PriorityLevel.CRITICAL;
  }).length;
  const highCriticalPct = total === 0 ? 0 : Math.floor((highCritical / total) * 100);
  const duplicateLinked = complaints.filter(
    (c) => Boolean(c.duplicateOfId?.trim()) || Boolean(c.clusterId?.trim()),
  ).length;

  const avgResolutionHours =
    resolvedComplaints.length === 0
      ? null
      : resolvedComplaints
          .map((c) => Math.max(0, c.updatedAt - c.createdAt) / 3_600_000)
          .reduce((acc, v) => acc + v, 0) / resolvedComplaints.length;

  return {
    totalComplaints: total,
    submittedCount: submitted,
    underReviewCount: underReview,
    verifiedCount: verified,
    assignedCount: assigned,
    inProgressCount: inProgress,
    resolvedCount: resolved,
    rejectedCount: rejected,
    resolutionRatePct,
    highCriticalCount: highCritical,
    highCriticalPct,
    clusterCount: activeClusterCount,
    duplicateLinkedCount: duplicateLinked,
    avgResolutionHours,
  };
}

export function sanitizeForPublicTracking(complaint: Complaint): Complaint {
  return {
    ...complaint,
    citizenContact: null,
    internalNotes: [],
    reporterUid: '',
  };
}

export function isValidAdminTransition(from: ComplaintStatus, to: ComplaintStatus): boolean {
  if (from === to) return true;
  switch (from) {
    case ComplaintStatus.SUBMITTED:
      return [
        ComplaintStatus.UNDER_REVIEW,
        ComplaintStatus.VERIFIED,
        ComplaintStatus.ASSIGNED,
        ComplaintStatus.IN_PROGRESS,
        ComplaintStatus.RESOLVED,
        ComplaintStatus.REJECTED,
      ].includes(to);
    case ComplaintStatus.UNDER_REVIEW:
      return [
        ComplaintStatus.VERIFIED,
        ComplaintStatus.ASSIGNED,
        ComplaintStatus.IN_PROGRESS,
        ComplaintStatus.RESOLVED,
        ComplaintStatus.REJECTED,
      ].includes(to);
    case ComplaintStatus.VERIFIED:
      return [
        ComplaintStatus.ASSIGNED,
        ComplaintStatus.IN_PROGRESS,
        ComplaintStatus.RESOLVED,
        ComplaintStatus.REJECTED,
      ].includes(to);
    case ComplaintStatus.ASSIGNED:
      return [
        ComplaintStatus.IN_PROGRESS,
        ComplaintStatus.RESOLVED,
        ComplaintStatus.REJECTED,
      ].includes(to);
    case ComplaintStatus.IN_PROGRESS:
      return [ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED].includes(to);
    case ComplaintStatus.RESOLVED:
    case ComplaintStatus.REJECTED:
      return true;
  }
}
