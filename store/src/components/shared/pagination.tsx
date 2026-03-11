'use client';

import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

interface CursorPaginationProps {
  hasNextPage: boolean;
  isLoading: boolean;
  onLoadMore: () => void;
  label?: string;
}

export function CursorPagination({
  hasNextPage,
  isLoading,
  onLoadMore,
  label = 'Load more',
}: CursorPaginationProps) {
  if (!hasNextPage) return null;

  return (
    <div className="flex justify-center py-8">
      <Button variant="outline" size="lg" onClick={onLoadMore} disabled={isLoading}>
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading...
          </>
        ) : (
          label
        )}
      </Button>
    </div>
  );
}
