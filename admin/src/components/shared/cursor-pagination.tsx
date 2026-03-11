'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface CursorPageInfo {
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
  readonly endCursor: string | null;
}

interface CursorPaginationProps {
  readonly pageInfo: CursorPageInfo | undefined;
  readonly totalCount: number;
  readonly cursor: string | null;
  readonly setCursor: (c: string | null) => void;
  readonly cursorStack: readonly string[];
  readonly setCursorStack: (s: string[]) => void;
  readonly pageSize: number;
  readonly setPageSize: (n: number) => void;
}

const PAGE_SIZES = [10, 20, 30, 50] as const;

export function CursorPagination({
  pageInfo,
  totalCount,
  cursor,
  setCursor,
  cursorStack,
  setCursorStack,
  pageSize,
  setPageSize,
}: CursorPaginationProps) {
  const tCommon = useTranslations('common');

  const currentPage = cursorStack.length + 1;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="flex items-center justify-between px-2">
      <div className="flex items-center space-x-6">
        <p className="text-sm text-muted-foreground">
          {totalCount} {tCommon('results')}
        </p>
        <div className="flex items-center space-x-2">
          <p className="text-sm font-medium">{tCommon('rowsPerPage')}</p>
          <Select
            value={`${pageSize}`}
            onValueChange={(value) => {
              setPageSize(Number(value));
              setCursor(null);
              setCursorStack([]);
            }}
          >
            <SelectTrigger className="h-8 w-[70px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top">
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={`${size}`}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {pageInfo && (
        <div className="flex items-center gap-4">
          <p className="text-sm font-medium">
            {tCommon('page')} {currentPage} {tCommon('of')} {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => {
                setCursor(null);
                setCursorStack([]);
              }}
            >
              {tCommon('first')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => {
                const prev = [...cursorStack];
                prev.pop();
                setCursorStack(prev);
                setCursor(prev.length > 0 ? prev[prev.length - 1] : null);
              }}
            >
              {tCommon('previous')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!pageInfo.hasNextPage}
              onClick={() => {
                setCursorStack([...cursorStack, pageInfo.endCursor!]);
                setCursor(pageInfo.endCursor);
              }}
            >
              {tCommon('next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
