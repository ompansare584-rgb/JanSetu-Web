import { describe, expect, it } from 'vitest';
import {
  computeAnalytics,
  findPossibleDuplicates,
  formatTrackingId,
  haversineDistanceMeters,
  isValidAdminTransition,
  sanitizeForPublicTracking,
} from '../services/issueClusterEngine';
import {
  type Complaint,
  ComplaintCategory,
  ComplaintStatus,
  PriorityLevel,
} from '../types/complaint';

function makeComplaint(overrides: Partial<Complaint> = {}): Complaint {
  return {
    id: 'JS-2026-0001',
    docId: 'doc-1',
    reporterUid: 'user-123',
    title: 'Deep pothole near Bus Stand',
    description: 'Large crater causing traffic hazard on Bus Stand Road',
    category: ComplaintCategory.ROADS,
    subcategory: 'Potholes',
    locality: 'Central Bus Stand Road',
    ward: 'Ward 7 - Central',
    latitude: 18.5204,
    longitude: 73.8567,
    photoUri: null,
    photoUris: [],
    resolutionPhotoUri: null,
    status: ComplaintStatus.SUBMITTED,
    rejectionReason: null,
    suggestedPriority: PriorityLevel.HIGH,
    officerPriorityOverride: null,
    assignedDepartment: 'Roads & Infrastructure',
    clusterId: null,
    duplicateOfId: null,
    aiAnalysis: null,
    timeline: [],
    citizenContact: 'citizen@example.com',
    internalNotes: [
      {
        id: 'note-1',
        timestamp: 1000,
        author: 'Officer',
        authorUid: 'admin-1',
        note: 'Confidential dispatch note',
      },
    ],
    resolutionNote: null,
    feedback: null,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    ...overrides,
  };
}

describe('issueClusterEngine', () => {
  it('formats tracking IDs with zero-padded 4-digit sequence', () => {
    expect(formatTrackingId(1, 2026)).toBe('JS-2026-0001');
    expect(formatTrackingId(42, 2026)).toBe('JS-2026-0042');
    expect(formatTrackingId(0, 2026)).toBe('JS-2026-0001');
  });

  it('computes realistic haversine distances in meters', () => {
    const samePoint = haversineDistanceMeters(18.5204, 73.8567, 18.5204, 73.8567);
    expect(samePoint).toBe(0);

    const nearby = haversineDistanceMeters(18.5204, 73.8567, 18.5214, 73.8567);
    expect(nearby).toBeGreaterThan(100);
    expect(nearby).toBeLessThan(120);
  });

  it('detects nearby same-category duplicates while skipping rejected reports', () => {
    const now = 1_700_000_000_000;
    const existing = [
      makeComplaint({ id: 'JS-2026-0001', createdAt: now }),
      makeComplaint({
        id: 'JS-2026-0002',
        status: ComplaintStatus.REJECTED,
        createdAt: now,
      }),
    ];

    const matches = findPossibleDuplicates({
      existingComplaints: existing,
      title: 'Huge pothole near Bus Stand entrance',
      description: 'Deep pothole near bus stand road risking two wheelers',
      category: ComplaintCategory.ROADS,
      locality: 'Central Bus Stand Road',
      latitude: 18.5208,
      longitude: 73.8569,
      referenceTimestampMs: now + 60_000,
    });

    expect(matches.length).toBe(1);
    expect(matches[0].existingComplaintId).toBe('JS-2026-0001');
    expect(matches[0].similarityScore).toBeGreaterThan(0.5);
  });

  it('computes real analytics metrics including resolution rate and average hours', () => {
    const t0 = 1_700_000_000_000;
    const items = [
      makeComplaint({
        id: 'JS-1',
        status: ComplaintStatus.RESOLVED,
        createdAt: t0,
        updatedAt: t0 + 4 * 3_600_000,
        suggestedPriority: PriorityLevel.CRITICAL,
      }),
      makeComplaint({
        id: 'JS-2',
        status: ComplaintStatus.IN_PROGRESS,
        createdAt: t0,
        updatedAt: t0 + 3_600_000,
        suggestedPriority: PriorityLevel.LOW,
        clusterId: 'cluster-1',
      }),
    ];

    const snapshot = computeAnalytics(items, 1);
    expect(snapshot.totalComplaints).toBe(2);
    expect(snapshot.resolvedCount).toBe(1);
    expect(snapshot.inProgressCount).toBe(1);
    expect(snapshot.resolutionRatePct).toBe(50);
    expect(snapshot.highCriticalCount).toBe(1);
    expect(snapshot.highCriticalPct).toBe(50);
    expect(snapshot.clusterCount).toBe(1);
    expect(snapshot.duplicateLinkedCount).toBe(1);
    expect(snapshot.avgResolutionHours).toBe(4);
  });

  it('strips PII fields in sanitizeForPublicTracking', () => {
    const raw = makeComplaint();
    const sanitized = sanitizeForPublicTracking(raw);
    expect(sanitized.citizenContact).toBeNull();
    expect(sanitized.internalNotes).toEqual([]);
    expect(sanitized.reporterUid).toBe('');
    expect(sanitized.title).toBe(raw.title);
  });

  it('validates admin workflow status transitions', () => {
    expect(isValidAdminTransition(ComplaintStatus.SUBMITTED, ComplaintStatus.UNDER_REVIEW)).toBe(true);
    expect(isValidAdminTransition(ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED)).toBe(true);
    expect(isValidAdminTransition(ComplaintStatus.IN_PROGRESS, ComplaintStatus.SUBMITTED)).toBe(false);
  });
});
