import { Button } from '@/components/ui/button';

interface TablePaginationProps {
  page: number;
  totalItems: number;
  perPage: number;
  onPageChange: (page: number) => void;
  isRTL?: boolean;
}

export function TablePagination({ page, totalItems, perPage, onPageChange, isRTL }: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  if (totalPages <= 1) return null;

  const start = (page - 1) * perPage + 1;
  const end = Math.min(page * perPage, totalItems);

  return (
    <div className="flex items-center justify-between pt-4">
      <p className="text-sm text-muted-foreground">
        {isRTL ? `${start}-${end} من ${totalItems}` : `${start}-${end} of ${totalItems}`}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          {isRTL ? 'السابق' : 'Previous'}
        </Button>
        <span className="text-sm text-muted-foreground">{page} / {totalPages}</span>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          {isRTL ? 'التالي' : 'Next'}
        </Button>
      </div>
    </div>
  );
}

export function paginate<T>(items: T[], page: number, perPage: number): T[] {
  return items.slice((page - 1) * perPage, page * perPage);
}
