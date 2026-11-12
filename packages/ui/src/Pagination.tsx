export interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, totalPages, total, onPageChange }: PaginationProps) {
  return (
    <nav className="pr-pagination" aria-label="Pagination">
      <span className="pr-pagination__info">
        Page {totalPages === 0 ? 0 : page} of {totalPages} · {total} records
      </span>
      <button type="button" className="pr-btn pr-btn--secondary pr-btn--sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        Previous
      </button>
      <button
        type="button"
        className="pr-btn pr-btn--secondary pr-btn--sm"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
