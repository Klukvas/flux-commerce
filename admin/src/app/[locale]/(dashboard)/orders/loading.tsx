import { LoadingSkeleton } from '@/components/shared/loading-skeleton';

export default function OrdersLoading() {
  return <LoadingSkeleton variant="table" rows={8} />;
}
