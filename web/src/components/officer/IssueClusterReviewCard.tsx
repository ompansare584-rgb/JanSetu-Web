import {
  type AppLanguageCode,
  CLUSTER_STATUS_LABELS,
  ClusterStatus,
  getCategoryLocalizedName,
  type IssueCluster,
} from '../../types/complaint';
import { PriorityBadge } from '../CommonUi';

export function IssueClusterReviewCard({
  cluster,
  language,
  onUpdateStatus,
  onOpenComplaint,
}: {
  cluster: IssueCluster;
  language: AppLanguageCode;
  onUpdateStatus: (cluster: IssueCluster, status: ClusterStatus) => void;
  onOpenComplaint: (idOrDoc: string) => void;
}) {
  return (
    <div className="jansetu-card p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-primary">{cluster.clusterCode}</span>
        <span className="px-2 py-0.5 rounded-lg bg-tealTint text-tealAccent text-[11px] font-bold">
          {CLUSTER_STATUS_LABELS[cluster.status]}
        </span>
      </div>

      <div>
        <h3 className="text-sm font-bold text-textPrimary">{cluster.title}</h3>
        <p className="text-xs text-textSecondary mt-0.5">
          {getCategoryLocalizedName(cluster.category, language)} • {cluster.areaLabel} •{' '}
          {cluster.reportCount} linked report(s)
        </p>
      </div>

      <div>
        <PriorityBadge priority={cluster.severity} lang={language} />
      </div>

      {cluster.complaintIds.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {cluster.complaintIds.slice(0, 5).map((idOrDoc) => (
            <button
              key={idOrDoc}
              type="button"
              onClick={() => onOpenComplaint(idOrDoc)}
              className="px-2.5 py-1 rounded-lg bg-slateTint text-[11px] font-semibold text-primary hover:bg-blueTint transition-colors"
            >
              Inspect {idOrDoc}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => onUpdateStatus(cluster, ClusterStatus.CONFIRMED_DUPLICATE)}
          className="px-3 py-1.5 rounded-lg bg-primary text-white text-[11px] font-bold hover:bg-[#1E4AC0] transition-colors"
        >
          Confirm Duplicate
        </button>
        <button
          type="button"
          onClick={() => onUpdateStatus(cluster, ClusterStatus.IN_PROGRESS)}
          className="px-3 py-1.5 rounded-lg border border-borderLight text-[11px] font-semibold text-textPrimary hover:bg-slateTint transition-colors"
        >
          In Progress
        </button>
        <button
          type="button"
          onClick={() => onUpdateStatus(cluster, ClusterStatus.RESOLVED)}
          className="px-3 py-1.5 rounded-lg border border-borderLight text-[11px] font-semibold text-textPrimary hover:bg-slateTint transition-colors"
        >
          Resolve
        </button>
        <button
          type="button"
          onClick={() => onUpdateStatus(cluster, ClusterStatus.DISMISSED)}
          className="px-3 py-1.5 rounded-lg border border-borderLight text-[11px] font-semibold text-textPrimary hover:bg-slateTint transition-colors"
        >
          Separate Issues
        </button>
      </div>
    </div>
  );
}
