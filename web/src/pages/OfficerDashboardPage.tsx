import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Copy,
  Flame,
  LayoutDashboard,
  List,
  LogOut,
  Map as MapIcon,
  Navigation,
  RefreshCw,
  Search,
  Settings,
  UserCircle,
} from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import { APP_LANGUAGES, t } from '../localization/translations';
import { updateClusterStatus } from '../services/repository';
import {
  ALL_CATEGORIES,
  ALL_DEPARTMENTS,
  ALL_STATUSES,
  CivicDepartment,
  ClusterStatus,
  type Complaint,
  ComplaintCategory,
  ComplaintStatus,
  DEPARTMENT_META,
  departmentFromRaw,
  getCategoryLocalizedName,
  getEffectivePriority,
  getStatusLocalizedName,
  type IssueCluster,
  PRIORITY_ORDER,
  PriorityLevel,
  STATUS_META,
  UserRole,
} from '../types/complaint';
import {
  CategoryIcon,
  formatShortTime,
  PriorityBadge,
  StatusBadge,
} from '../components/CommonUi';
import { CivicIssueMapView } from '../components/JanSetuMapPicker';
import { IssueClusterReviewCard } from '../components/officer/IssueClusterReviewCard';
import { OfficerDistributionCharts } from '../components/officer/OfficerCharts';
import {
  DepartmentAssignModal,
  InternalNoteModal,
  PriorityOverrideModal,
  StatusUpdateModal,
  UrgentQueueModal,
} from '../components/officer/OfficerModals';
import { AnalyticsPage } from './AnalyticsPage';

type OfficerSection =
  | 'OVERVIEW'
  | 'ALL_COMPLAINTS'
  | 'PRIORITY_QUEUE'
  | 'DUPLICATE_REVIEW'
  | 'DEPARTMENT_ASSIGNMENT'
  | 'RESOLUTION_MANAGEMENT'
  | 'ANALYTICS'
  | 'SETTINGS';

const OFFICER_SECTIONS: Array<{
  id: OfficerSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'OVERVIEW', label: 'Overview', icon: LayoutDashboard },
  { id: 'ALL_COMPLAINTS', label: 'All Complaints', icon: List },
  { id: 'PRIORITY_QUEUE', label: 'Priority Queue', icon: Flame },
  { id: 'DUPLICATE_REVIEW', label: 'Duplicate Review', icon: Copy },
  { id: 'DEPARTMENT_ASSIGNMENT', label: 'Departments', icon: Building2 },
  { id: 'RESOLUTION_MANAGEMENT', label: 'Resolution', icon: ClipboardCheck },
  { id: 'ANALYTICS', label: 'Analytics', icon: BarChart3 },
  { id: 'SETTINGS', label: 'Settings', icon: Settings },
];

function OfficerComplaintCard({
  complaint,
  language,
  onOpenDetail,
  onUpdateStatus,
  onOverridePriority,
  onAssignDept,
  onAddNote,
}: {
  complaint: Complaint;
  language: 'en' | 'hi' | 'mr';
  onOpenDetail: () => void;
  onUpdateStatus: () => void;
  onOverridePriority: () => void;
  onAssignDept: () => void;
  onAddNote: () => void;
}) {
  return (
    <div
      onClick={onOpenDetail}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail();
        }
      }}
      className="jansetu-card p-3.5 space-y-2 hover:border-[#BFD3FA] transition-colors cursor-pointer"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-primary">
          <CategoryIcon category={complaint.category} className="w-4 h-4 shrink-0" />
          <span className="text-xs font-bold">{complaint.id}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <PriorityBadge priority={getEffectivePriority(complaint)} lang={language} />
          <StatusBadge status={complaint.status} lang={language} />
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold text-textPrimary">{complaint.title}</h3>
        {complaint.subcategory && (
          <p className="text-[11px] text-primary mt-0.5">
            {getCategoryLocalizedName(complaint.category, language)} • {complaint.subcategory}
          </p>
        )}
        <p className="text-[11px] text-textSecondary mt-0.5">
          {complaint.locality} • {complaint.assignedDepartment}
        </p>
        <p className="text-[10px] text-textSecondary mt-0.5">
          Reported {formatShortTime(complaint.createdAt)}
        </p>
      </div>

      <div
        className="flex flex-wrap gap-1.5 pt-1"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onUpdateStatus}
          className="px-2.5 py-1 rounded-lg border border-borderLight text-[11px] font-bold text-primary hover:bg-blueTint transition-colors"
        >
          Status
        </button>
        <button
          type="button"
          onClick={onOverridePriority}
          className="px-2.5 py-1 rounded-lg border border-borderLight text-[11px] font-bold text-textPrimary hover:bg-slateTint transition-colors"
        >
          Priority
        </button>
        <button
          type="button"
          onClick={onAssignDept}
          className="px-2.5 py-1 rounded-lg border border-borderLight text-[11px] font-bold text-textPrimary hover:bg-slateTint transition-colors"
        >
          Department
        </button>
        <button
          type="button"
          onClick={onAddNote}
          className="px-2.5 py-1 rounded-lg border border-borderLight text-[11px] font-bold text-textPrimary hover:bg-slateTint transition-colors"
        >
          Note
        </button>
      </div>
    </div>
  );
}

export function OfficerDashboardPage() {
  const navigate = useNavigate();
  const {
    language,
    setLanguage,
    user,
    complaints,
    clusters,
    switchRole,
    refreshSync,
    signOut,
  } = useJanSetu();

  const actorName = user?.displayName?.trim() || 'Municipal Officer';

  const [activeSection, setActiveSection] = useState<OfficerSection>('OVERVIEW');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ComplaintCategory | null>(null);
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | null>(null);
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<CivicDepartment | null>(null);
  const [showMapView, setShowMapView] = useState(false);

  const [actionFeedback, setActionFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  // Modal targets
  const [statusModalTarget, setStatusModalTarget] = useState<{
    complaint: Complaint;
    initialStatus?: ComplaintStatus;
  } | null>(null);
  const [priorityModalTarget, setPriorityModalTarget] = useState<Complaint | null>(null);
  const [noteModalTarget, setNoteModalTarget] = useState<Complaint | null>(null);
  const [deptModalTarget, setDeptModalTarget] = useState<Complaint | null>(null);
  const [showAlertsModal, setShowAlertsModal] = useState(false);
  const [showSignOutModal, setShowSignOutModal] = useState(false);

  function handleSwitchToCitizen() {
    switchRole(UserRole.CITIZEN);
    navigate('/');
  }

  function openDetail(id: string) {
    navigate(`/complaint/${encodeURIComponent(id)}`);
  }

  const totalCount = complaints.length;
  const newSubmittedCount = useMemo(
    () =>
      complaints.filter(
        (c) =>
          c.status === ComplaintStatus.SUBMITTED ||
          c.status === ComplaintStatus.UNDER_REVIEW,
      ).length,
    [complaints],
  );
  const highPriorityCount = useMemo(
    () =>
      complaints.filter((c) => {
        const p = getEffectivePriority(c);
        return p === PriorityLevel.HIGH || p === PriorityLevel.CRITICAL;
      }).length,
    [complaints],
  );
  const inProgressCount = useMemo(
    () =>
      complaints.filter(
        (c) =>
          c.status === ComplaintStatus.IN_PROGRESS ||
          c.status === ComplaintStatus.ASSIGNED ||
          c.status === ComplaintStatus.VERIFIED,
      ).length,
    [complaints],
  );

  const urgentQueue = useMemo(
    () =>
      complaints
        .filter(
          (c) =>
            c.status !== ComplaintStatus.RESOLVED &&
            c.status !== ComplaintStatus.REJECTED,
        )
        .sort((a, b) => {
          const prioDiff =
            PRIORITY_ORDER[getEffectivePriority(b)] -
            PRIORITY_ORDER[getEffectivePriority(a)];
          return prioDiff !== 0 ? prioDiff : b.createdAt - a.createdAt;
        }),
    [complaints],
  );

  const urgentBadgeCount = useMemo(
    () =>
      urgentQueue.filter((c) => {
        const p = getEffectivePriority(c);
        return p === PriorityLevel.CRITICAL || p === PriorityLevel.HIGH;
      }).length,
    [urgentQueue],
  );

  const recentActivityEvents = useMemo(
    () =>
      complaints
        .flatMap((c) => c.timeline.map((ev) => ({ complaintId: c.id, ev })))
        .sort((a, b) => b.ev.timestamp - a.ev.timestamp)
        .slice(0, 5),
    [complaints],
  );

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = complaints.filter((comp) => {
      const matchQuery =
        !q ||
        comp.id.toLowerCase().includes(q) ||
        comp.title.toLowerCase().includes(q) ||
        comp.locality.toLowerCase().includes(q) ||
        comp.assignedDepartment.toLowerCase().includes(q);

      const matchCat = categoryFilter === null || comp.category === categoryFilter;
      const matchStatus = statusFilter === null || comp.status === statusFilter;
      const matchDept =
        selectedDeptFilter === null ||
        comp.assignedDepartment.toLowerCase() ===
          DEPARTMENT_META[selectedDeptFilter].displayName.toLowerCase();

      const effPrio = getEffectivePriority(comp);
      const sectionMatch =
        activeSection === 'PRIORITY_QUEUE'
          ? effPrio === PriorityLevel.HIGH || effPrio === PriorityLevel.CRITICAL
          : activeSection === 'RESOLUTION_MANAGEMENT'
            ? comp.status === ComplaintStatus.ASSIGNED ||
              comp.status === ComplaintStatus.IN_PROGRESS ||
              comp.status === ComplaintStatus.RESOLVED ||
              comp.status === ComplaintStatus.REJECTED
            : activeSection === 'DEPARTMENT_ASSIGNMENT'
              ? matchDept
              : true;

      return matchQuery && matchCat && matchStatus && sectionMatch;
    });

    if (activeSection === 'PRIORITY_QUEUE') {
      return [...list].sort((a, b) => {
        const prioDiff =
          PRIORITY_ORDER[getEffectivePriority(b)] -
          PRIORITY_ORDER[getEffectivePriority(a)];
        return prioDiff !== 0 ? prioDiff : b.createdAt - a.createdAt;
      });
    }
    return list;
  }, [
    complaints,
    searchQuery,
    categoryFilter,
    statusFilter,
    selectedDeptFilter,
    activeSection,
  ]);

  async function handleClusterStatus(cluster: IssueCluster, status: ClusterStatus) {
    try {
      await updateClusterStatus(cluster.docId, status);
      const labelMap: Record<ClusterStatus, string> = {
        [ClusterStatus.OPEN]: 'reopened',
        [ClusterStatus.CONFIRMED_DUPLICATE]: 'confirmed as grouped duplicate',
        [ClusterStatus.IN_PROGRESS]: 'marked In Progress',
        [ClusterStatus.RESOLVED]: 'marked Resolved',
        [ClusterStatus.DISMISSED]: 'dismissed as separate issues',
      };
      setActionFeedback({
        message: `Cluster ${cluster.clusterCode} ${labelMap[status]}.`,
        isError: false,
      });
    } catch (err) {
      setActionFeedback({
        message: err instanceof Error ? err.message : 'Failed to update cluster.',
        isError: true,
      });
    }
  }

  return (
    <div
      data-testid="officer_dashboard_screen"
      className="min-h-screen bg-mainBg flex flex-col lg:flex-row"
    >
      {/* Desktop Left Sidebar (#183B75 DeepBlue) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[230px] shrink-0 bg-deepBlue text-white p-4 justify-between sticky top-0 h-screen">
        <div>
          <div className="flex items-center gap-2.5 pb-6">
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight">JanSetu</span>
          </div>

          <nav className="space-y-1">
            {OFFICER_SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const selected = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSection(sec.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-colors ${
                    selected
                      ? 'bg-primary text-white font-bold'
                      : 'text-[#CBD5E1] hover:bg-white/10 font-medium'
                  }`}
                >
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      selected ? 'text-white' : 'text-[#94A3B8]'
                    }`}
                  />
                  <span className="truncate">{sec.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-greenText" />
            <span className="text-[11px] text-[#94A3B8]">Officer Control Centre</span>
          </div>
          <button
            type="button"
            onClick={handleSwitchToCitizen}
            data-testid="btn_switch_to_citizen_sidebar"
            className="w-full h-10 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <ArrowLeftRight className="w-4 h-4" />
            Switch to Citizen View
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-white border-b border-borderLight h-16 px-4 flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm flex items-center bg-white border border-borderLight rounded-xl px-3 h-10 focus-within:border-primary">
            <Search className="w-4 h-4 text-textSecondary mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search complaints..."
              data-testid="officer_search_input"
              className="w-full text-xs sm:text-sm bg-transparent text-textPrimary placeholder:text-textSecondary focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAlertsModal(true)}
              aria-label="Urgent Alerts"
              className="relative w-10 h-10 rounded-xl flex items-center justify-center text-textSecondary hover:bg-slateTint transition-colors"
            >
              <Bell className="w-5 h-5" />
              {urgentBadgeCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-redText text-white text-[9px] font-bold flex items-center justify-center">
                  {Math.min(9, urgentBadgeCount)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleSwitchToCitizen}
              title="Switch to Citizen View"
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-slateTint border border-borderLight hover:bg-[#E2E8F0] transition-colors"
            >
              <UserCircle className="w-5 h-5 text-deepBlue shrink-0" />
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-[11px] font-bold text-textPrimary truncate max-w-[120px]">
                  {actorName}
                </p>
                <p className="text-[9px] text-textSecondary truncate max-w-[120px]">
                  {user?.department || 'Municipal Control'}
                </p>
              </div>
            </button>
          </div>
        </header>

        {/* Mobile / Tablet Section Chips */}
        <div className="lg:hidden bg-white border-b border-borderLight px-3 py-2 flex gap-1.5 overflow-x-auto">
          {OFFICER_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const selected = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                  selected
                    ? 'bg-deepBlue text-white'
                    : 'bg-slateTint text-textPrimary hover:bg-[#E2E8F0]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {sec.label}
              </button>
            );
          })}
        </div>

        {/* Inline Feedback Banner */}
        {actionFeedback && (
          <div className="px-4 pt-3">
            <div
              className={`rounded-xl border px-3 py-2 flex items-center justify-between text-xs font-semibold ${
                actionFeedback.isError
                  ? 'bg-redTint border-[#FECACA] text-redText'
                  : 'bg-greenTint border-[#BBF7D0] text-greenText'
              }`}
            >
              <span>{actionFeedback.message}</span>
              <button
                type="button"
                onClick={() => setActionFeedback(null)}
                className="underline ml-2"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Active Section Body */}
        <main className="flex-1 p-4 pb-16 max-w-6xl w-full mx-auto">
          {activeSection === 'ANALYTICS' ? (
            <AnalyticsPage embedded />
          ) : activeSection === 'OVERVIEW' ? (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-extrabold text-textPrimary">
                  Operations Overview
                </h1>
                <p className="text-xs text-textSecondary mt-0.5">
                  {t('officer_badge', language)}
                </p>
              </div>

              {/* 4 Operational Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="jansetu-card p-3.5 space-y-2">
                  <div className="w-8 h-8 rounded-lg bg-blueTint text-primary flex items-center justify-center">
                    <ClipboardList className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] text-textSecondary">Total Complaints</p>
                    <p className="text-2xl font-extrabold text-textPrimary">{totalCount}</p>
                  </div>
                </div>

                <div className="jansetu-card p-3.5 space-y-2">
                  <div className="w-8 h-8 rounded-lg bg-amberTint text-amberText flex items-center justify-center">
                    <Navigation className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] text-textSecondary">New / Review</p>
                    <p className="text-2xl font-extrabold text-textPrimary">
                      {newSubmittedCount}
                    </p>
                  </div>
                </div>

                <div className="jansetu-card p-3.5 space-y-2">
                  <div className="w-8 h-8 rounded-lg bg-redTint text-redText flex items-center justify-center">
                    <Flame className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] text-textSecondary">High / Critical</p>
                    <p className="text-2xl font-extrabold text-textPrimary">
                      {highPriorityCount}
                    </p>
                  </div>
                </div>

                <div className="jansetu-card p-3.5 space-y-2">
                  <div className="w-8 h-8 rounded-lg bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
                    <ClipboardCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] text-textSecondary">Active / Dispatch</p>
                    <p className="text-2xl font-extrabold text-textPrimary">
                      {inProgressCount}
                    </p>
                  </div>
                </div>
              </div>

              {/* Priority Queue Preview Table */}
              <div className="jansetu-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-textPrimary">Priority Queue</h2>
                  <button
                    type="button"
                    onClick={() => setActiveSection('ALL_COMPLAINTS')}
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    View All
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[540px]">
                    <thead>
                      <tr className="bg-slateTint text-[11px] font-bold text-textSecondary">
                        <th className="py-2 px-2.5 rounded-l-lg">ID</th>
                        <th className="py-2 px-2.5">Issue</th>
                        <th className="py-2 px-2.5">Priority</th>
                        <th className="py-2 px-2.5">Status</th>
                        <th className="py-2 px-2.5 rounded-r-lg text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-borderLight">
                      {filteredComplaints.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-4 text-xs text-textSecondary text-center">
                            {t('empty_complaints', language)}
                          </td>
                        </tr>
                      ) : (
                        filteredComplaints.slice(0, 6).map((comp) => (
                          <tr
                            key={comp.docId || comp.id}
                            onClick={() => openDetail(comp.id)}
                            className="hover:bg-slateTint/60 cursor-pointer transition-colors"
                          >
                            <td className="py-2.5 px-2.5 text-xs font-bold text-primary whitespace-nowrap">
                              {comp.id}
                            </td>
                            <td className="py-2.5 px-2.5 max-w-[240px]">
                              <p className="text-xs font-semibold text-textPrimary truncate">
                                {comp.title}
                              </p>
                              <p className="text-[11px] text-textSecondary truncate">
                                {comp.locality}
                              </p>
                            </td>
                            <td className="py-2.5 px-2.5 whitespace-nowrap">
                              <PriorityBadge
                                priority={getEffectivePriority(comp)}
                                lang={language}
                              />
                            </td>
                            <td className="py-2.5 px-2.5 whitespace-nowrap">
                              <StatusBadge status={comp.status} lang={language} />
                            </td>
                            <td className="py-2.5 px-2.5 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openDetail(comp.id);
                                }}
                                className="text-xs font-bold text-primary hover:underline"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Category Donut & Priority Bar Charts */}
              <OfficerDistributionCharts complaints={complaints} />

              {/* Recent Activity Feed */}
              <div className="jansetu-card p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-textPrimary">Recent Activity</h2>
                  <button
                    type="button"
                    onClick={() => setActiveSection('ALL_COMPLAINTS')}
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    View All
                  </button>
                </div>

                {recentActivityEvents.length === 0 ? (
                  <p className="text-xs text-textSecondary">
                    No recent timeline activity recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-borderLight">
                    {recentActivityEvents.map(({ complaintId, ev }) => {
                      const badgeStyle =
                        ev.status === ComplaintStatus.RESOLVED
                          ? 'bg-greenTint text-greenText'
                          : ev.status === ComplaintStatus.REJECTED
                            ? 'bg-redTint text-redText'
                            : ev.status === ComplaintStatus.ASSIGNED
                              ? 'bg-amberTint text-amberText'
                              : 'bg-blueTint text-primary';

                      return (
                        <button
                          key={`${complaintId}-${ev.id}`}
                          type="button"
                          onClick={() => openDetail(complaintId)}
                          className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-slateTint/60 rounded-lg px-1 transition-colors"
                        >
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${badgeStyle}`}
                          >
                            <ClipboardList className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-primary">{complaintId}</p>
                            <p className="text-xs text-textPrimary truncate">
                              {ev.note ||
                                `${STATUS_META[ev.status].displayName} by ${ev.actor}`}
                            </p>
                          </div>
                          <span className="text-[10px] text-textSecondary shrink-0">
                            {formatShortTime(ev.timestamp)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Quick Officer Actions */}
              <div className="jansetu-card p-4 space-y-3">
                <h2 className="text-sm font-bold text-textPrimary">Quick Officer Actions</h2>
                {complaints[0] ? (
                  <>
                    <p className="text-xs text-textSecondary truncate">
                      Latest report {complaints[0].id} — {complaints[0].title}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setStatusModalTarget({ complaint: complaints[0] })}
                        className="h-9 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0] transition-colors"
                      >
                        Update Status
                      </button>
                      <button
                        type="button"
                        onClick={() => setPriorityModalTarget(complaints[0])}
                        className="h-9 rounded-xl border border-borderLight text-xs font-bold text-textPrimary hover:bg-slateTint transition-colors"
                      >
                        Priority
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoteModalTarget(complaints[0])}
                        className="h-9 rounded-xl border border-borderLight text-xs font-bold text-textPrimary hover:bg-slateTint transition-colors"
                      >
                        Add Note
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-textSecondary">
                    Submit or sync a civic report to take operational actions.
                  </p>
                )}
              </div>
            </div>
          ) : activeSection === 'ALL_COMPLAINTS' ? (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-xl font-extrabold text-textPrimary">
                    All Civic Complaints
                  </h1>
                  <p className="text-xs text-textSecondary">
                    {filteredComplaints.length} matching reports
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMapView((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-borderLight bg-white text-xs font-bold text-primary hover:bg-blueTint transition-colors"
                >
                  <MapIcon className="w-4 h-4" />
                  {showMapView ? 'Hide Map' : 'Map View'}
                </button>
              </div>

              {showMapView && (
                <CivicIssueMapView
                  complaints={filteredComplaints}
                  clusters={clusters}
                  onSelectComplaint={openDetail}
                />
              )}

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter(null)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-semibold border ${
                    categoryFilter === null
                      ? 'bg-blueTint border-primary text-primary'
                      : 'bg-white border-borderLight text-textSecondary'
                  }`}
                >
                  All Categories
                </button>
                {ALL_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() =>
                      setCategoryFilter((prev) => (prev === cat ? null : cat))
                    }
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-semibold border ${
                      categoryFilter === cat
                        ? 'bg-blueTint border-primary text-primary'
                        : 'bg-white border-borderLight text-textSecondary'
                    }`}
                  >
                    {getCategoryLocalizedName(cat, language)}
                  </button>
                ))}
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setStatusFilter(null)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-semibold border ${
                    statusFilter === null
                      ? 'bg-blueTint border-primary text-primary'
                      : 'bg-white border-borderLight text-textSecondary'
                  }`}
                >
                  All Statuses
                </button>
                {ALL_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      setStatusFilter((prev) => (prev === st ? null : st))
                    }
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-semibold border ${
                      statusFilter === st
                        ? 'bg-blueTint border-primary text-primary'
                        : 'bg-white border-borderLight text-textSecondary'
                    }`}
                  >
                    {getStatusLocalizedName(st, language)}
                  </button>
                ))}
              </div>

              {filteredComplaints.length === 0 ? (
                <div className="jansetu-card p-6 text-sm text-textSecondary">
                  {t('empty_complaints', language)}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredComplaints.map((comp) => (
                    <OfficerComplaintCard
                      key={comp.docId || comp.id}
                      complaint={comp}
                      language={language}
                      onOpenDetail={() => openDetail(comp.id)}
                      onUpdateStatus={() => setStatusModalTarget({ complaint: comp })}
                      onOverridePriority={() => setPriorityModalTarget(comp)}
                      onAssignDept={() => setDeptModalTarget(comp)}
                      onAddNote={() => setNoteModalTarget(comp)}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : activeSection === 'PRIORITY_QUEUE' ? (
            <div className="space-y-3.5">
              <div>
                <h1 className="text-xl font-extrabold text-textPrimary">
                  High & Critical Priority Queue
                </h1>
                <p className="text-xs text-textSecondary">
                  {filteredComplaints.length} escalated issues requiring rapid review
                </p>
              </div>

              {filteredComplaints.length === 0 ? (
                <div className="jansetu-card p-6 text-sm text-textSecondary">
                  No High or Critical complaints matching search.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredComplaints.map((comp) => (
                    <OfficerComplaintCard
                      key={comp.docId || comp.id}
                      complaint={comp}
                      language={language}
                      onOpenDetail={() => openDetail(comp.id)}
                      onUpdateStatus={() => setStatusModalTarget({ complaint: comp })}
                      onOverridePriority={() => setPriorityModalTarget(comp)}
                      onAssignDept={() => setDeptModalTarget(comp)}
                      onAddNote={() => setNoteModalTarget(comp)}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : activeSection === 'DUPLICATE_REVIEW' ? (
            <div className="space-y-3.5">
              <div>
                <h1 className="text-xl font-extrabold text-textPrimary">
                  Duplicate & Community Clusters
                </h1>
                <p className="text-xs text-textSecondary">
                  Coordinated clusters detected by location proximity, category, and report
                  similarity.
                </p>
              </div>

              {clusters.length === 0 ? (
                <div className="jansetu-card p-6 text-sm text-textSecondary">
                  No overlapping civic issue clusters detected yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {clusters.map((cluster) => (
                    <IssueClusterReviewCard
                      key={cluster.docId || cluster.clusterCode}
                      cluster={cluster}
                      language={language}
                      onUpdateStatus={handleClusterStatus}
                      onOpenComplaint={openDetail}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : activeSection === 'DEPARTMENT_ASSIGNMENT' ? (
            <div className="space-y-3.5">
              <div>
                <h1 className="text-xl font-extrabold text-textPrimary">
                  Department Routing & Assignment
                </h1>
                <p className="text-xs text-textSecondary">
                  Filter by department or reassign reports across municipal wings.
                </p>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedDeptFilter(null)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-semibold border ${
                    selectedDeptFilter === null
                      ? 'bg-blueTint border-primary text-primary'
                      : 'bg-white border-borderLight text-textSecondary'
                  }`}
                >
                  All Departments
                </button>
                {ALL_DEPARTMENTS.map((dept) => (
                  <button
                    key={dept}
                    type="button"
                    onClick={() =>
                      setSelectedDeptFilter((prev) => (prev === dept ? null : dept))
                    }
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-semibold border ${
                      selectedDeptFilter === dept
                        ? 'bg-blueTint border-primary text-primary'
                        : 'bg-white border-borderLight text-textSecondary'
                    }`}
                  >
                    {DEPARTMENT_META[dept].displayName}
                  </button>
                ))}
              </div>

              {filteredComplaints.length === 0 ? (
                <div className="jansetu-card p-6 text-sm text-textSecondary">
                  No reports in selected department filter.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredComplaints.map((comp) => (
                    <OfficerComplaintCard
                      key={comp.docId || comp.id}
                      complaint={comp}
                      language={language}
                      onOpenDetail={() => openDetail(comp.id)}
                      onUpdateStatus={() => setStatusModalTarget({ complaint: comp })}
                      onOverridePriority={() => setPriorityModalTarget(comp)}
                      onAssignDept={() => setDeptModalTarget(comp)}
                      onAddNote={() => setNoteModalTarget(comp)}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : activeSection === 'RESOLUTION_MANAGEMENT' ? (
            <div className="space-y-3.5">
              <div>
                <h1 className="text-xl font-extrabold text-textPrimary">
                  Resolution & Closure Workflow
                </h1>
                <p className="text-xs text-textSecondary">
                  Verify field completion, attach resolution evidence, or document rejection
                  reasons.
                </p>
              </div>

              {filteredComplaints.length === 0 ? (
                <div className="jansetu-card p-6 text-sm text-textSecondary">
                  No reports currently in dispatch or closure stages.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredComplaints.map((comp) => (
                    <OfficerComplaintCard
                      key={comp.docId || comp.id}
                      complaint={comp}
                      language={language}
                      onOpenDetail={() => openDetail(comp.id)}
                      onUpdateStatus={() =>
                        setStatusModalTarget({
                          complaint: comp,
                          initialStatus: ComplaintStatus.RESOLVED,
                        })
                      }
                      onOverridePriority={() => setPriorityModalTarget(comp)}
                      onAssignDept={() => setDeptModalTarget(comp)}
                      onAddNote={() => setNoteModalTarget(comp)}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <h1 className="text-xl font-extrabold text-textPrimary">
                Administrator Settings
              </h1>

              <div className="jansetu-card p-4 space-y-3">
                <h2 className="text-sm font-bold text-textPrimary">
                  Verified Administrator Profile
                </h2>
                <div>
                  <p className="text-sm font-bold text-deepBlue">{actorName}</p>
                  <p className="text-xs text-textSecondary">
                    {user?.email || 'Verified Google Account'}
                  </p>
                  {user?.uid && (
                    <p className="text-[10px] text-textSecondary mt-0.5">UID: {user.uid}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      refreshSync();
                      setActionFeedback({
                        message: 'Cloud Firestore sync refreshed.',
                        isError: false,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-borderLight text-xs font-semibold text-textPrimary hover:bg-slateTint transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Refresh Sync
                  </button>
                  <button
                    type="button"
                    onClick={handleSwitchToCitizen}
                    className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0] transition-colors"
                  >
                    Citizen View
                  </button>
                </div>
              </div>

              <div className="jansetu-card p-4 space-y-3.5">
                <h2 className="text-sm font-bold text-textPrimary">Interface Language</h2>
                <div className="flex flex-wrap gap-2">
                  {APP_LANGUAGES.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setLanguage(opt.code)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        opt.code === language
                          ? 'bg-blueTint border-primary text-primary'
                          : 'bg-white border-borderLight text-textSecondary hover:text-textPrimary'
                      }`}
                    >
                      {opt.code === language && (
                        <CheckCircle2 className="w-3 h-3 inline mr-1" />
                      )}
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowSignOutModal(true)}
                  className="w-full h-10 rounded-xl border border-[#FECACA] text-redText text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-redTint transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Officer Modals */}
      {statusModalTarget && (
        <StatusUpdateModal
          complaint={statusModalTarget.complaint}
          initialStatus={statusModalTarget.initialStatus}
          language={language}
          actorName={actorName}
          onClose={() => setStatusModalTarget(null)}
          onSuccess={(msg) => setActionFeedback({ message: msg, isError: false })}
        />
      )}

      {priorityModalTarget && (
        <PriorityOverrideModal
          complaint={priorityModalTarget}
          language={language}
          actorName={actorName}
          onClose={() => setPriorityModalTarget(null)}
          onSuccess={(msg) => setActionFeedback({ message: msg, isError: false })}
        />
      )}

      {noteModalTarget && (
        <InternalNoteModal
          complaint={noteModalTarget}
          language={language}
          actorName={actorName}
          onClose={() => setNoteModalTarget(null)}
          onSuccess={(msg) => setActionFeedback({ message: msg, isError: false })}
        />
      )}

      {deptModalTarget && (
        <DepartmentAssignModal
          complaint={deptModalTarget}
          language={language}
          actorName={actorName}
          initialDept={departmentFromRaw(deptModalTarget.assignedDepartment)}
          onClose={() => setDeptModalTarget(null)}
          onSuccess={(msg) => setActionFeedback({ message: msg, isError: false })}
        />
      )}

      {showAlertsModal && (
        <UrgentQueueModal
          urgentQueue={urgentQueue}
          language={language}
          onSelectComplaint={openDetail}
          onOpenPriorityQueue={() => setActiveSection('PRIORITY_QUEUE')}
          onClose={() => setShowAlertsModal(false)}
        />
      )}

      {showSignOutModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-borderLight w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h2 className="text-base font-bold text-textPrimary">Sign Out</h2>
            <p className="text-sm text-textSecondary">
              Sign out of your administrator account on JanSetu?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSignOutModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-textSecondary hover:bg-slateTint"
              >
                {t('cancel', language)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSignOutModal(false);
                  void signOut();
                }}
                className="px-4 py-2 rounded-xl bg-redText text-white text-xs font-bold hover:opacity-90"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
