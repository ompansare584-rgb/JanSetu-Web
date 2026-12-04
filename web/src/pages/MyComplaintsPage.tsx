import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  ImageOff,
  LocateFixed,
  Map as MapIcon,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import {
  CategoryIcon,
  formatShortTime,
  JanSetuSearchField,
  PriorityBadge,
  StatusBadge,
} from '../components/CommonUi';
import { CivicIssueMapView } from '../components/JanSetuMapPicker';
import { formatDistanceLabel, t } from '../localization/translations';
import { haversineDistanceMeters } from '../services/issueClusterEngine';
import { isLegacyLocalUri } from '../services/storageService';
import {
  ALL_CATEGORIES,
  categoryFromRaw,
  ComplaintCategory,
  ComplaintStatus,
  getAllPhotoUris,
  getCategoryLocalizedName,
  getEffectivePriority,
  getStatusLocalizedName,
} from '../types/complaint';

export function MyComplaintsPage() {
  const { language, complaints, clusters } = useJanSetu();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialCat = searchParams.get('category');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ComplaintCategory | null>(
    initialCat ? categoryFromRaw(initialCat) : null,
  );
  const [selectedStatus, setSelectedStatus] = useState<ComplaintStatus | null>(null);
  const [showCategoryRow, setShowCategoryRow] = useState<boolean>(Boolean(initialCat));
  const [showMapView, setShowMapView] = useState(false);
  const [sortByNearby, setSortByNearby] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const counts = useMemo(() => {
    const total = complaints.length;
    const submitted = complaints.filter(
      (c) => c.status === ComplaintStatus.SUBMITTED,
    ).length;
    const active = complaints.filter(
      (c) =>
        c.status === ComplaintStatus.UNDER_REVIEW ||
        c.status === ComplaintStatus.VERIFIED ||
        c.status === ComplaintStatus.ASSIGNED ||
        c.status === ComplaintStatus.IN_PROGRESS,
    ).length;
    const resolved = complaints.filter(
      (c) => c.status === ComplaintStatus.RESOLVED,
    ).length;
    const rejected = complaints.filter(
      (c) => c.status === ComplaintStatus.REJECTED,
    ).length;
    return { total, submitted, active, resolved, rejected };
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = complaints.filter((comp) => {
      const matchesQuery =
        !q ||
        comp.id.toLowerCase().includes(q) ||
        comp.title.toLowerCase().includes(q) ||
        comp.locality.toLowerCase().includes(q) ||
        comp.subcategory.toLowerCase().includes(q);
      const matchesCat =
        selectedCategory === null || comp.category === selectedCategory;
      const matchesStatus =
        selectedStatus === null
          ? true
          : selectedStatus === ComplaintStatus.IN_PROGRESS
            ? [
                ComplaintStatus.UNDER_REVIEW,
                ComplaintStatus.VERIFIED,
                ComplaintStatus.ASSIGNED,
                ComplaintStatus.IN_PROGRESS,
              ].includes(comp.status)
            : comp.status === selectedStatus;
      return matchesQuery && matchesCat && matchesStatus;
    });

    if (sortByNearby && userCoords) {
      return [...base].sort((a, b) => {
        const dA =
          a.latitude !== null && a.longitude !== null
            ? haversineDistanceMeters(
                userCoords.lat,
                userCoords.lng,
                a.latitude,
                a.longitude,
              )
            : Number.MAX_VALUE;
        const dB =
          b.latitude !== null && b.longitude !== null
            ? haversineDistanceMeters(
                userCoords.lat,
                userCoords.lng,
                b.latitude,
                b.longitude,
              )
            : Number.MAX_VALUE;
        return dA - dB;
      });
    }
    return base;
  }, [
    complaints,
    searchQuery,
    selectedCategory,
    selectedStatus,
    sortByNearby,
    userCoords,
  ]);

  function handleToggleNearby() {
    if (sortByNearby) {
      setSortByNearby(false);
      return;
    }
    if (!navigator.geolocation) {
      setGpsNotice('GPS sorting is unavailable in this browser.');
      return;
    }
    setGpsNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortByNearby(true);
      },
      (err) => {
        setGpsNotice(err.message || 'Location access denied.');
        setSortByNearby(false);
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  }

  return (
    <div data-testid="my_complaints_screen" className="pb-10">
      {/* Page Toolbar */}
      <div className="bg-white border-b border-borderLight px-4 h-14 flex items-center justify-between">
        <h1 className="text-base font-bold text-textPrimary">
          {t('my_complaints_title', language)}
        </h1>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowMapView((v) => !v)}
            aria-label="Map View"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              showMapView
                ? 'bg-blueTint text-primary'
                : 'text-textSecondary hover:bg-slateTint'
            }`}
          >
            <MapIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleNearby}
            aria-label={t('nearby_only', language)}
            className={`px-2.5 h-9 rounded-xl flex items-center gap-1 text-xs font-semibold transition-colors ${
              sortByNearby
                ? 'bg-blueTint text-primary'
                : 'text-textSecondary hover:bg-slateTint'
            }`}
          >
            <LocateFixed className="w-4 h-4" />
            <span className="hidden sm:inline">{t('nearby_only', language)}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCategoryRow((v) => !v)}
            aria-label="Filter Categories"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              showCategoryRow || selectedCategory
                ? 'bg-blueTint text-primary'
                : 'text-textSecondary hover:bg-slateTint'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/report')}
            aria-label={t('nav_report', language)}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-primary hover:bg-blueTint transition-colors"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="p-4 space-y-3.5">
        <JanSetuSearchField
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={t('search_hint', language)}
          testId="my_complaints_search"
        />

        {gpsNotice && (
          <div className="p-2.5 rounded-xl bg-amberTint border border-[#FDE68A] text-xs text-[#78350F]">
            {gpsNotice}
          </div>
        )}

        {/* Status Filter Chips */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            {
              key: null,
              label: `${t('all_statuses', language)} (${counts.total})`,
            },
            {
              key: ComplaintStatus.SUBMITTED,
              label: `${getStatusLocalizedName(ComplaintStatus.SUBMITTED, language)} (${counts.submitted})`,
            },
            {
              key: ComplaintStatus.IN_PROGRESS,
              label: `${getStatusLocalizedName(ComplaintStatus.IN_PROGRESS, language)} (${counts.active})`,
            },
            {
              key: ComplaintStatus.RESOLVED,
              label: `${getStatusLocalizedName(ComplaintStatus.RESOLVED, language)} (${counts.resolved})`,
            },
            ...(counts.rejected > 0
              ? [
                  {
                    key: ComplaintStatus.REJECTED,
                    label: `${getStatusLocalizedName(ComplaintStatus.REJECTED, language)} (${counts.rejected})`,
                  },
                ]
              : []),
          ].map((chip) => {
            const active = selectedStatus === chip.key;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => setSelectedStatus(chip.key)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-primary border-primary text-white'
                    : 'bg-white border-borderLight text-textSecondary hover:text-textPrimary'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Collapsible Category Chips */}
        {showCategoryRow && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                selectedCategory === null
                  ? 'bg-deepBlue border-deepBlue text-white'
                  : 'bg-white border-borderLight text-textSecondary'
              }`}
            >
              {t('all_categories', language)}
            </button>
            {ALL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() =>
                  setSelectedCategory(selectedCategory === cat ? null : cat)
                }
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                  selectedCategory === cat
                    ? 'bg-deepBlue border-deepBlue text-white'
                    : 'bg-white border-borderLight text-textSecondary'
                }`}
              >
                {getCategoryLocalizedName(cat, language)}
              </button>
            ))}
          </div>
        )}

        {showMapView && (
          <CivicIssueMapView
            complaints={filteredComplaints}
            clusters={clusters}
            onSelectComplaint={(id) => navigate(`/complaint/${id}`)}
          />
        )}

        {filteredComplaints.length === 0 ? (
          <div className="jansetu-card p-8 text-center space-y-3">
            <p className="text-sm text-textSecondary">
              {t('empty_complaints', language)}
            </p>
            <button
              type="button"
              onClick={() => navigate('/report')}
              className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-[#1E4AC0]"
            >
              {t('btn_submit_first', language)}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredComplaints.map((comp) => {
              const firstPhoto = getAllPhotoUris(comp)[0];
              const isLegacy = firstPhoto ? isLegacyLocalUri(firstPhoto) : false;
              const distMeters =
                userCoords && comp.latitude !== null && comp.longitude !== null
                  ? haversineDistanceMeters(
                      userCoords.lat,
                      userCoords.lng,
                      comp.latitude,
                      comp.longitude,
                    )
                  : null;

              return (
                <button
                  key={comp.docId || comp.id}
                  type="button"
                  onClick={() => navigate(`/complaint/${comp.id}`)}
                  className="w-full jansetu-card p-3.5 flex items-center gap-3 text-left hover:border-primary/40 transition-colors"
                >
                  <div className="w-[60px] h-[60px] rounded-xl bg-blueTint border border-borderLight overflow-hidden flex items-center justify-center shrink-0">
                    {firstPhoto && !isLegacy ? (
                      <img
                        src={firstPhoto}
                        alt={comp.title}
                        className="w-full h-full object-cover"
                      />
                    ) : isLegacy ? (
                      <ImageOff className="w-5 h-5 text-textSecondary" />
                    ) : (
                      <CategoryIcon
                        category={comp.category}
                        className="w-6 h-6 text-primary"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-deepBlue">
                        {comp.id}
                      </span>
                      <span className="text-[10px] text-textSecondary">
                        {formatShortTime(comp.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-textPrimary truncate mt-0.5">
                      {comp.title}
                    </p>
                    <p className="text-xs text-textSecondary truncate">
                      {comp.locality} • {comp.ward}
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                      <StatusBadge status={comp.status} lang={language} />
                      <PriorityBadge
                        priority={getEffectivePriority(comp)}
                        lang={language}
                      />
                      {distMeters !== null && (
                        <span className="px-2 py-0.5 rounded-xl bg-slateTint text-[10px] font-semibold text-deepBlue">
                          {formatDistanceLabel(distMeters, language)}
                        </span>
                      )}
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-textSecondary shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
