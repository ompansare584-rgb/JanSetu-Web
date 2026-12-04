export type AppLanguageCode = 'en' | 'hi' | 'mr';

export enum ComplaintCategory {
  ROADS = 'ROADS',
  SANITATION = 'SANITATION',
  WATER_DRAINAGE = 'WATER_DRAINAGE',
  ELECTRICITY = 'ELECTRICITY',
  PUBLIC_SPACES = 'PUBLIC_SPACES',
  OTHER = 'OTHER',
}

export interface CategoryMeta {
  id: ComplaintCategory;
  displayName: string;
  hindiName: string;
  marathiName: string;
  subcategories: string[];
  defaultDept: CivicDepartment;
}

export enum CivicDepartment {
  ROADS_INFRA = 'ROADS_INFRA',
  SANITATION_WASTE = 'SANITATION_WASTE',
  WATER_DRAINAGE = 'WATER_DRAINAGE',
  ELECTRICAL_INFRA = 'ELECTRICAL_INFRA',
  PUBLIC_FACILITIES = 'PUBLIC_FACILITIES',
  GENERAL_ADMIN = 'GENERAL_ADMIN',
}

export const DEPARTMENT_META: Record<CivicDepartment, { displayName: string; code: CivicDepartment }> = {
  [CivicDepartment.ROADS_INFRA]: {
    displayName: 'Roads & Infrastructure',
    code: CivicDepartment.ROADS_INFRA,
  },
  [CivicDepartment.SANITATION_WASTE]: {
    displayName: 'Sanitation & Waste Management',
    code: CivicDepartment.SANITATION_WASTE,
  },
  [CivicDepartment.WATER_DRAINAGE]: {
    displayName: 'Water Supply & Drainage',
    code: CivicDepartment.WATER_DRAINAGE,
  },
  [CivicDepartment.ELECTRICAL_INFRA]: {
    displayName: 'Electrical Infrastructure',
    code: CivicDepartment.ELECTRICAL_INFRA,
  },
  [CivicDepartment.PUBLIC_FACILITIES]: {
    displayName: 'Public Facilities',
    code: CivicDepartment.PUBLIC_FACILITIES,
  },
  [CivicDepartment.GENERAL_ADMIN]: {
    displayName: 'Municipal Civic Administration',
    code: CivicDepartment.GENERAL_ADMIN,
  },
};

export const ALL_DEPARTMENTS: CivicDepartment[] = [
  CivicDepartment.ROADS_INFRA,
  CivicDepartment.SANITATION_WASTE,
  CivicDepartment.WATER_DRAINAGE,
  CivicDepartment.ELECTRICAL_INFRA,
  CivicDepartment.PUBLIC_FACILITIES,
  CivicDepartment.GENERAL_ADMIN,
];

export const CATEGORY_META: Record<ComplaintCategory, CategoryMeta> = {
  [ComplaintCategory.ROADS]: {
    id: ComplaintCategory.ROADS,
    displayName: 'Road Infrastructure',
    hindiName: 'सड़क अवसंरचना',
    marathiName: 'रस्ते पायाभूत सुविधा',
    subcategories: [
      'Potholes',
      'Damaged roads',
      'Broken footpaths',
      'Damaged road dividers',
      'Missing road signs',
    ],
    defaultDept: CivicDepartment.ROADS_INFRA,
  },
  [ComplaintCategory.SANITATION]: {
    id: ComplaintCategory.SANITATION,
    displayName: 'Sanitation & Waste',
    hindiName: 'स्वच्छता और कचरा प्रबंधन',
    marathiName: 'स्वच्छता आणि कचरा व्यवस्थापन',
    subcategories: [
      'Garbage accumulation',
      'Overflowing garbage bins',
      'Illegal dumping',
      'Public cleanliness issues',
    ],
    defaultDept: CivicDepartment.SANITATION_WASTE,
  },
  [ComplaintCategory.WATER_DRAINAGE]: {
    id: ComplaintCategory.WATER_DRAINAGE,
    displayName: 'Water & Drainage',
    hindiName: 'जल आपूर्ति और निकासी',
    marathiName: 'पाणीपुरवठा आणि निचरा',
    subcategories: [
      'Water leakage',
      'Blocked drains',
      'Waterlogging',
      'Damaged drainage covers',
      'Public water supply problems',
    ],
    defaultDept: CivicDepartment.WATER_DRAINAGE,
  },
  [ComplaintCategory.ELECTRICITY]: {
    id: ComplaintCategory.ELECTRICITY,
    displayName: 'Electricity & Streetlights',
    hindiName: 'बिजली और स्ट्रीट लाइट',
    marathiName: 'वीज आणि पथदिवे',
    subcategories: [
      'Non-functional streetlights',
      'Exposed electrical wires',
      'Damaged public electrical infrastructure',
    ],
    defaultDept: CivicDepartment.ELECTRICAL_INFRA,
  },
  [ComplaintCategory.PUBLIC_SPACES]: {
    id: ComplaintCategory.PUBLIC_SPACES,
    displayName: 'Public Spaces & Facilities',
    hindiName: 'सार्वजनिक स्थान और सुविधाएं',
    marathiName: 'सार्वजनिक ठिकाणे आणि सुविधा',
    subcategories: [
      'Damaged parks',
      'Broken benches',
      'Damaged public toilets',
      'Unsafe public spaces',
    ],
    defaultDept: CivicDepartment.PUBLIC_FACILITIES,
  },
  [ComplaintCategory.OTHER]: {
    id: ComplaintCategory.OTHER,
    displayName: 'Other Civic Issues',
    hindiName: 'अन्य नागरिक मुद्दे',
    marathiName: 'इतर नागरी समस्या',
    subcategories: [
      'Public safety hazard',
      'Civic signage issue',
      'Other urban infrastructure',
    ],
    defaultDept: CivicDepartment.GENERAL_ADMIN,
  },
};

export const ALL_CATEGORIES: ComplaintCategory[] = [
  ComplaintCategory.ROADS,
  ComplaintCategory.SANITATION,
  ComplaintCategory.WATER_DRAINAGE,
  ComplaintCategory.ELECTRICITY,
  ComplaintCategory.PUBLIC_SPACES,
  ComplaintCategory.OTHER,
];

export function getCategoryLocalizedName(category: ComplaintCategory, lang: AppLanguageCode): string {
  const meta = CATEGORY_META[category];
  if (lang === 'hi') return meta.hindiName;
  if (lang === 'mr') return meta.marathiName;
  return meta.displayName;
}

export function getDefaultDepartmentForCategory(category: ComplaintCategory): {
  code: CivicDepartment;
  displayName: string;
} {
  const code = CATEGORY_META[category].defaultDept;
  return { code, displayName: DEPARTMENT_META[code].displayName };
}

export function categoryFromRaw(raw?: string | null): ComplaintCategory {
  if (!raw || !raw.trim()) return ComplaintCategory.OTHER;
  const normalized = raw.trim().toUpperCase();
  switch (normalized) {
    case 'ROADS':
    case 'ROAD INFRASTRUCTURE':
    case 'ROADS & POTHOLES':
      return ComplaintCategory.ROADS;
    case 'SANITATION':
    case 'GARBAGE':
    case 'SANITATION & WASTE':
    case 'SANITATION AND WASTE MANAGEMENT':
    case 'GARBAGE & WASTE':
      return ComplaintCategory.SANITATION;
    case 'WATER_DRAINAGE':
    case 'WATER':
    case 'DRAINAGE':
    case 'WATER & DRAINAGE':
    case 'WATER SUPPLY AND DRAINAGE':
    case 'WATER LEAKAGE':
    case 'DRAINAGE & SEWAGE':
      return ComplaintCategory.WATER_DRAINAGE;
    case 'ELECTRICITY':
    case 'STREETLIGHT':
    case 'ELECTRICITY & STREETLIGHTS':
    case 'ELECTRICITY AND STREET INFRASTRUCTURE':
    case 'STREETLIGHTS':
      return ComplaintCategory.ELECTRICITY;
    case 'PUBLIC_SPACES':
    case 'PUBLIC SPACES & FACILITIES':
    case 'PUBLIC SPACES AND FACILITIES':
      return ComplaintCategory.PUBLIC_SPACES;
    default: {
      const match = ALL_CATEGORIES.find(
        (cat) =>
          cat.toUpperCase() === normalized ||
          CATEGORY_META[cat].displayName.toUpperCase() === normalized,
      );
      return match ?? ComplaintCategory.OTHER;
    }
  }
}

export function departmentFromRaw(raw?: string | null): CivicDepartment {
  if (!raw || !raw.trim()) return CivicDepartment.GENERAL_ADMIN;
  const trimmed = raw.trim().toLowerCase();
  const match = ALL_DEPARTMENTS.find(
    (d) =>
      d.toLowerCase() === trimmed ||
      DEPARTMENT_META[d].displayName.toLowerCase() === trimmed,
  );
  return match ?? CivicDepartment.GENERAL_ADMIN;
}

export enum ComplaintStatus {
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  VERIFIED = 'VERIFIED',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
}

export const ALL_STATUSES: ComplaintStatus[] = [
  ComplaintStatus.SUBMITTED,
  ComplaintStatus.UNDER_REVIEW,
  ComplaintStatus.VERIFIED,
  ComplaintStatus.ASSIGNED,
  ComplaintStatus.IN_PROGRESS,
  ComplaintStatus.RESOLVED,
  ComplaintStatus.REJECTED,
];

export const STATUS_META: Record<
  ComplaintStatus,
  { displayName: string; hindiName: string; marathiName: string }
> = {
  [ComplaintStatus.SUBMITTED]: {
    displayName: 'Submitted',
    hindiName: 'दर्ज की गई',
    marathiName: 'नोंदवले',
  },
  [ComplaintStatus.UNDER_REVIEW]: {
    displayName: 'Under Review',
    hindiName: 'समीक्षाधीन',
    marathiName: 'पडताळणी सुरू',
  },
  [ComplaintStatus.VERIFIED]: {
    displayName: 'Verified',
    hindiName: 'सत्यापित',
    marathiName: 'पडताळणी पूर्ण',
  },
  [ComplaintStatus.ASSIGNED]: {
    displayName: 'Assigned',
    hindiName: 'विभाग नियुक्त',
    marathiName: 'नियुक्त',
  },
  [ComplaintStatus.IN_PROGRESS]: {
    displayName: 'In Progress',
    hindiName: 'प्रगति पर',
    marathiName: 'प्रगतीपथावर',
  },
  [ComplaintStatus.RESOLVED]: {
    displayName: 'Resolved',
    hindiName: 'निराकरण हुआ',
    marathiName: 'निकाली काढले',
  },
  [ComplaintStatus.REJECTED]: {
    displayName: 'Rejected',
    hindiName: 'अस्वीकृत',
    marathiName: 'नाकारले',
  },
};

export function getStatusLocalizedName(status: ComplaintStatus, lang: AppLanguageCode): string {
  const meta = STATUS_META[status];
  if (lang === 'hi') return meta.hindiName;
  if (lang === 'mr') return meta.marathiName;
  return meta.displayName;
}

export function statusFromRaw(raw?: string | null): ComplaintStatus {
  if (!raw || !raw.trim()) return ComplaintStatus.SUBMITTED;
  const trimmed = raw.trim().toLowerCase();
  const match = ALL_STATUSES.find(
    (st) =>
      st.toLowerCase() === trimmed ||
      STATUS_META[st].displayName.toLowerCase() === trimmed,
  );
  return match ?? ComplaintStatus.SUBMITTED;
}

export enum PriorityLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export const ALL_PRIORITIES: PriorityLevel[] = [
  PriorityLevel.LOW,
  PriorityLevel.MEDIUM,
  PriorityLevel.HIGH,
  PriorityLevel.CRITICAL,
];

export const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  [PriorityLevel.LOW]: 0,
  [PriorityLevel.MEDIUM]: 1,
  [PriorityLevel.HIGH]: 2,
  [PriorityLevel.CRITICAL]: 3,
};

export const PRIORITY_META: Record<
  PriorityLevel,
  { displayName: string; hindiName: string; marathiName: string }
> = {
  [PriorityLevel.LOW]: { displayName: 'Low', hindiName: 'निम्न', marathiName: 'कमी' },
  [PriorityLevel.MEDIUM]: { displayName: 'Medium', hindiName: 'मध्यम', marathiName: 'मध्यम' },
  [PriorityLevel.HIGH]: { displayName: 'High', hindiName: 'उच्च', marathiName: 'उच्च' },
  [PriorityLevel.CRITICAL]: {
    displayName: 'Critical',
    hindiName: 'अति गंभीर',
    marathiName: 'अति गंभीर',
  },
};

export function getPriorityLocalizedName(priority: PriorityLevel, lang: AppLanguageCode): string {
  const meta = PRIORITY_META[priority];
  if (lang === 'hi') return meta.hindiName;
  if (lang === 'mr') return meta.marathiName;
  return meta.displayName;
}

export function priorityFromRaw(raw?: string | null): PriorityLevel {
  if (!raw || !raw.trim()) return PriorityLevel.MEDIUM;
  const trimmed = raw.trim().toLowerCase();
  const match = ALL_PRIORITIES.find(
    (p) =>
      p.toLowerCase() === trimmed ||
      PRIORITY_META[p].displayName.toLowerCase() === trimmed,
  );
  return match ?? PriorityLevel.MEDIUM;
}

export enum ClusterStatus {
  OPEN = 'OPEN',
  CONFIRMED_DUPLICATE = 'CONFIRMED_DUPLICATE',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  DISMISSED = 'DISMISSED',
}

export const CLUSTER_STATUS_LABELS: Record<ClusterStatus, string> = {
  [ClusterStatus.OPEN]: 'Open Cluster',
  [ClusterStatus.CONFIRMED_DUPLICATE]: 'Confirmed Duplicate',
  [ClusterStatus.IN_PROGRESS]: 'Resolution In Progress',
  [ClusterStatus.RESOLVED]: 'Cluster Resolved',
  [ClusterStatus.DISMISSED]: 'Rejected / Separate Issues',
};

export function clusterStatusFromRaw(raw?: string | null): ClusterStatus {
  if (!raw || !raw.trim()) return ClusterStatus.OPEN;
  const upper = raw.trim().toUpperCase();
  return (Object.values(ClusterStatus) as string[]).includes(upper)
    ? (upper as ClusterStatus)
    : ClusterStatus.OPEN;
}

export enum UserRole {
  CITIZEN = 'CITIZEN',
  OFFICER = 'OFFICER',
}

export interface AiAnalysisResult {
  suggestedCategory: string;
  issueTitle: string;
  summary: string;
  detectedProblem: string;
  suggestedPriority: string;
  priorityReason: string;
  safetyImplications: string;
  suggestedDepartment: string;
  keywords: string[];
  possibleSafetyConcern: boolean;
  missingInformation: string[];
  recommendedHumanReviewAction: string;
  imageUnclear: boolean;
  uncertaintyNote: string;
  confidence: number;
  isAiGenerated: boolean;
  disclaimer: string;
}

export interface TimelineEvent {
  id: string;
  timestamp: number;
  status: ComplaintStatus;
  actor: string;
  note: string;
}

export interface OfficerNote {
  id: string;
  timestamp: number;
  author: string;
  authorUid: string;
  note: string;
}

export interface CitizenFeedback {
  id: string;
  reporterUid: string;
  rating: number;
  resolvedConfirmed: boolean;
  comment: string;
  createdAt: number;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  details: string;
  timestamp: number;
}

export interface IssueCluster {
  docId: string;
  clusterCode: string;
  title: string;
  category: ComplaintCategory;
  areaLabel: string;
  ward: string;
  centroidLat: number | null;
  centroidLng: number | null;
  complaintIds: string[];
  reportCount: number;
  severity: PriorityLevel;
  status: ClusterStatus;
  createdAt: number;
  updatedAt: number;
}

export interface DuplicateSuggestion {
  existingComplaintId: string;
  existingTitle: string;
  locality: string;
  status: ComplaintStatus;
  similarityReason: string;
  similarityScore: number;
  clusterId: string | null;
}

export interface CivicAnnouncement {
  id: string;
  title: string;
  message: string;
  createdAt: number;
}

export interface CivicAnalyticsSnapshot {
  totalComplaints: number;
  submittedCount: number;
  underReviewCount: number;
  verifiedCount: number;
  assignedCount: number;
  inProgressCount: number;
  resolvedCount: number;
  rejectedCount: number;
  resolutionRatePct: number;
  highCriticalCount: number;
  highCriticalPct: number;
  clusterCount: number;
  duplicateLinkedCount: number;
  avgResolutionHours: number | null;
}

export interface Complaint {
  id: string;
  docId: string;
  reporterUid: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  subcategory: string;
  locality: string;
  ward: string;
  latitude: number | null;
  longitude: number | null;
  photoUri: string | null;
  photoUris: string[];
  resolutionPhotoUri: string | null;
  status: ComplaintStatus;
  rejectionReason: string | null;
  suggestedPriority: PriorityLevel;
  officerPriorityOverride: PriorityLevel | null;
  assignedDepartment: string;
  clusterId: string | null;
  duplicateOfId: string | null;
  aiAnalysis: AiAnalysisResult | null;
  timeline: TimelineEvent[];
  citizenContact: string | null;
  internalNotes: OfficerNote[];
  resolutionNote: string | null;
  feedback: CitizenFeedback | null;
  createdAt: number;
  updatedAt: number;
  isDemoSeed?: boolean;
}

export function getEffectivePriority(complaint: Complaint): PriorityLevel {
  return complaint.officerPriorityOverride ?? complaint.suggestedPriority;
}

export function getAllPhotoUris(complaint: Complaint): string[] {
  if (complaint.photoUris.length > 0) return complaint.photoUris;
  return complaint.photoUri ? [complaint.photoUri] : [];
}

export interface JanSetuUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
  role: UserRole;
  isAdmin: boolean;
  preferredLanguage: AppLanguageCode;
  department: string | null;
}

export interface UploadProgress {
  currentFileIndex: number;
  totalFiles: number;
  bytesTransferred: number;
  totalBytes: number;
  label: string;
}

export function getUploadFraction(progress: UploadProgress): number {
  if (progress.totalFiles <= 0) return 0;
  const perFileFraction =
    progress.totalBytes > 0
      ? Math.min(1, Math.max(0, progress.bytesTransferred / progress.totalBytes))
      : 0;
  return Math.min(
    1,
    Math.max(0, (Math.max(0, progress.currentFileIndex - 1) + perFileFraction) / progress.totalFiles),
  );
}
