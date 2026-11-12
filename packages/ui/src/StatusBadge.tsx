const TONES: Record<string, string> = {
  ACTIVE: "success",
  INACTIVE: "muted",
  DRAFT: "muted",
  SUBMITTED: "info",
  APPROVED: "success",
  REJECTED: "danger",
  CALCULATED: "info",
  PAID: "success",
};

function label(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export function StatusBadge({ status }: { status: string }) {
  const tone = TONES[status] ?? "muted";
  return <span className={`pr-badge pr-badge--${tone}`}>{label(status)}</span>;
}
