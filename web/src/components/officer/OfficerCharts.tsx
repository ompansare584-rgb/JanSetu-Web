import { ComplaintCategory, type Complaint, getEffectivePriority, PriorityLevel } from '../../types/complaint';

interface CategorySlice {
  category: ComplaintCategory;
  shortLabel: string;
  count: number;
  color: string;
}

export function OfficerDistributionCharts({ complaints }: { complaints: Complaint[] }) {
  const totalCount = complaints.length;

  const categorySlices: CategorySlice[] = [
    {
      category: ComplaintCategory.ROADS,
      shortLabel: 'Roads',
      count: complaints.filter((c) => c.category === ComplaintCategory.ROADS).length,
      color: '#2457D6',
    },
    {
      category: ComplaintCategory.SANITATION,
      shortLabel: 'Sanitation',
      count: complaints.filter((c) => c.category === ComplaintCategory.SANITATION).length,
      color: '#D97706',
    },
    {
      category: ComplaintCategory.WATER_DRAINAGE,
      shortLabel: 'Water & Drain',
      count: complaints.filter((c) => c.category === ComplaintCategory.WATER_DRAINAGE).length,
      color: '#0284C7',
    },
    {
      category: ComplaintCategory.ELECTRICITY,
      shortLabel: 'Electricity',
      count: complaints.filter((c) => c.category === ComplaintCategory.ELECTRICITY).length,
      color: '#0D9488',
    },
    {
      category: ComplaintCategory.PUBLIC_SPACES,
      shortLabel: 'Public Spaces',
      count: complaints.filter((c) => c.category === ComplaintCategory.PUBLIC_SPACES).length,
      color: '#6366F1',
    },
    {
      category: ComplaintCategory.OTHER,
      shortLabel: 'Other',
      count: complaints.filter((c) => c.category === ComplaintCategory.OTHER).length,
      color: '#667085',
    },
  ];

  const priorityCounts = [
    {
      label: 'Critical',
      count: complaints.filter((c) => getEffectivePriority(c) === PriorityLevel.CRITICAL).length,
      color: '#DC2626',
    },
    {
      label: 'High',
      count: complaints.filter((c) => getEffectivePriority(c) === PriorityLevel.HIGH).length,
      color: '#D97706',
    },
    {
      label: 'Medium',
      count: complaints.filter((c) => getEffectivePriority(c) === PriorityLevel.MEDIUM).length,
      color: '#15803D',
    },
    {
      label: 'Low',
      count: complaints.filter((c) => getEffectivePriority(c) === PriorityLevel.LOW).length,
      color: '#2457D6',
    },
  ];

  const maxPrioCount = Math.max(1, ...priorityCounts.map((p) => p.count));
  const activeSlices = categorySlices.filter((s) => s.count > 0);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
      {/* Category Donut Chart */}
      <div className="lg:col-span-7 jansetu-card p-4 space-y-3">
        <h3 className="text-sm font-bold text-textPrimary">Complaint Distribution</h3>

        <div className="flex flex-wrap items-center gap-5">
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth="14"
              />
              {totalCount > 0 &&
                activeSlices.map((slice) => {
                  const fraction = slice.count / totalCount;
                  const gapPx = activeSlices.length > 1 ? 3 : 0;
                  const dashLength = Math.max(2, fraction * circumference - gapPx);
                  const dashOffset = -cumulativeFraction * circumference;
                  cumulativeFraction += fraction;
                  return (
                    <circle
                      key={slice.category}
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke={slice.color}
                      strokeWidth="14"
                      strokeLinecap="round"
                      strokeDasharray={`${dashLength} ${circumference}`}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-base font-extrabold text-textPrimary leading-none">
                {totalCount}
              </span>
              <span className="text-[9px] text-textSecondary mt-0.5">Total</span>
            </div>
          </div>

          <div className="flex-1 min-w-[160px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
            {categorySlices.map((slice) => (
              <div key={slice.category} className="flex items-center gap-2 text-[11px]">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="text-textSecondary truncate w-24">{slice.shortLabel}</span>
                <span className="font-bold text-textPrimary">{slice.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Vertical Priority Distribution Bar Chart */}
      <div className="lg:col-span-5 jansetu-card p-4 flex flex-col justify-between">
        <h3 className="text-sm font-bold text-textPrimary">Priority Distribution</h3>
        <div className="h-28 flex items-end justify-around pt-4">
          {priorityCounts.map((item) => {
            const barPx =
              item.count === 0 ? 4 : Math.max(10, Math.round((item.count / maxPrioCount) * 72));
            return (
              <div key={item.label} className="flex flex-col items-center">
                <span className="text-[11px] font-bold text-textPrimary mb-1">
                  {item.count}
                </span>
                <div
                  className="w-6 rounded-t-md transition-all"
                  style={{ height: `${barPx}px`, backgroundColor: item.color }}
                />
                <span className="text-[10px] text-textSecondary mt-1.5">{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
