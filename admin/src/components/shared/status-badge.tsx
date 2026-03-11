import { Badge } from '@/components/ui/badge';

type StatusVariant = 'default' | 'secondary' | 'destructive' | 'outline';

const statusVariantMap: Record<string, StatusVariant> = {
  ACTIVE: 'default',
  PUBLISHED: 'default',
  CONFIRMED: 'default',
  FULFILLED: 'default',
  PAID: 'default',
  DRAFT: 'secondary',
  PENDING: 'secondary',
  INACTIVE: 'outline',
  ARCHIVED: 'outline',
  CANCELLED: 'destructive',
  REFUNDED: 'destructive',
  FAILED: 'destructive',
};

interface StatusBadgeProps {
  status: string;
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const variant = statusVariantMap[status.toUpperCase()] ?? 'secondary';

  return (
    <Badge variant={variant}>
      {label ?? status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()}
    </Badge>
  );
}
