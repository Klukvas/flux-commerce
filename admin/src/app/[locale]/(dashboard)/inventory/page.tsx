'use client';

import { useMemo, useState, useCallback } from 'react';
import { useQuery, useMutation } from 'urql';
import { useTranslations } from 'next-intl';
import { useForm, type Resolver } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Package, Search } from 'lucide-react';
import {
  WAREHOUSES_QUERY,
  SEARCH_VARIANTS_QUERY,
  INVENTORY_ITEM_QUERY,
  INVENTORY_MOVEMENTS_QUERY,
  ADJUST_STOCK_MUTATION,
} from '@/operations/inventory';
import { handleMutationResult } from '@/lib/utils/result';
import { formatDateTime } from '@/lib/utils/format-date';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { EmptyState } from '@/components/shared/empty-state';
import { LoadingSkeleton } from '@/components/shared/loading-skeleton';

// ── Interfaces ──────────────────────────────────────────────────────────────

interface Warehouse {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly isActive: boolean;
}

interface VariantSearchResult {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly productName: string;
  readonly productId: string;
}

interface StockLevel {
  readonly id: string;
  readonly inventoryItemId: string;
  readonly warehouseId: string;
  readonly onHand: number;
  readonly reserved: number;
  readonly available: number;
}

interface InventoryItem {
  readonly id: string;
  readonly variantId: string;
  readonly trackInventory: boolean;
  readonly allowBackorder: boolean;
  readonly stockLevels: ReadonlyArray<StockLevel>;
}

interface InventoryMovement {
  readonly id: string;
  readonly stockLevelId: string;
  readonly type: string;
  readonly quantity: number;
  readonly referenceType: string | null;
  readonly referenceId: string | null;
  readonly note: string | null;
  readonly createdBy: string | null;
  readonly createdAt: string;
}

interface AdjustTarget {
  readonly variantId: string;
  readonly warehouseId: string;
  readonly warehouseName: string;
}

// ── Schema ──────────────────────────────────────────────────────────────────

const MOVEMENT_TYPES = ['RECEIPT', 'SALE', 'RETURN', 'ADJUSTMENT', 'TRANSFER'] as const;

const adjustStockSchema = z.object({
  quantity: z.coerce.number().int(),
  type: z.enum(MOVEMENT_TYPES),
  note: z.string().optional(),
});

type AdjustStockFormValues = z.infer<typeof adjustStockSchema>;

// ── Page ────────────────────────────────────────────────────────────────────

export default function InventoryPage() {
  const t = useTranslations('inventory');

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVariant, setSelectedVariant] = useState<VariantSearchResult | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<AdjustTarget | null>(null);
  const [selectedStockLevelId, setSelectedStockLevelId] = useState<string | null>(null);

  const [{ data: warehouseData, fetching: warehousesFetching }] = useQuery({
    query: WAREHOUSES_QUERY,
  });

  const [{ data: searchData, fetching: searchFetching }] = useQuery({
    query: SEARCH_VARIANTS_QUERY,
    variables: { query: searchQuery, limit: 20 },
    pause: !searchQuery,
  });

  const [{ data: itemData, fetching: itemFetching }, reexecuteItem] = useQuery({
    query: INVENTORY_ITEM_QUERY,
    variables: { variantId: selectedVariant?.id ?? '' },
    pause: !selectedVariant,
  });

  const [{ data: movementsData, fetching: movementsFetching }] = useQuery({
    query: INVENTORY_MOVEMENTS_QUERY,
    variables: { stockLevelId: selectedStockLevelId!, limit: 20 },
    pause: !selectedStockLevelId,
  });

  const [{ fetching: adjusting }, executeAdjust] = useMutation(ADJUST_STOCK_MUTATION);

  const warehouses: ReadonlyArray<Warehouse> = useMemo(
    () => warehouseData?.warehouses ?? [],
    [warehouseData],
  );

  const warehouseMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w.name])), [warehouses]);

  const searchResults: ReadonlyArray<VariantSearchResult> = useMemo(
    () => searchData?.searchVariants ?? [],
    [searchData],
  );

  const inventoryItem: InventoryItem | null = useMemo(
    () => itemData?.inventoryItem ?? null,
    [itemData],
  );

  const movements: ReadonlyArray<InventoryMovement> = useMemo(
    () => movementsData?.inventoryMovements ?? [],
    [movementsData],
  );

  const handleSearch = useCallback(() => {
    const trimmed = searchInput.trim();
    if (trimmed.length > 0) {
      setSearchQuery(trimmed);
      setSelectedVariant(null);
      setSelectedStockLevelId(null);
    }
  }, [searchInput]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        handleSearch();
      }
    },
    [handleSearch],
  );

  const handleSelectVariant = useCallback((variant: VariantSearchResult) => {
    setSelectedVariant(variant);
    setSelectedStockLevelId(null);
  }, []);

  const handleAdjustStock = useCallback(
    async (values: AdjustStockFormValues) => {
      if (!adjustTarget) return;

      const input = {
        variantId: adjustTarget.variantId,
        warehouseId: adjustTarget.warehouseId,
        quantity: values.quantity,
        type: values.type,
        note: values.note || undefined,
      };

      const result = await executeAdjust({ input });
      handleMutationResult(result.data?.adjustStock, {
        successType: 'AdjustStockSuccess',
        successMessage: t('stockAdjusted'),
        onSuccess: () => {
          setAdjustTarget(null);
          reexecuteItem({ requestPolicy: 'network-only' });
        },
      });
    },
    [adjustTarget, executeAdjust, t, reexecuteItem],
  );

  if (warehousesFetching) return <LoadingSkeleton variant="card" />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-2">
            <Input
              placeholder={t('searchPlaceholder')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <Button onClick={handleSearch}>
              <Search className="mr-2 h-4 w-4" />
              {t('searchButton')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Search Results */}
      {searchQuery && !selectedVariant && (
        <Card>
          <CardHeader>
            <CardTitle>{t('searchResults')}</CardTitle>
          </CardHeader>
          <CardContent>
            {searchFetching ? (
              <LoadingSkeleton variant="table" rows={3} />
            ) : searchResults.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('variantNotFound')}</p>
            ) : (
              <div className="rounded-md border">
                {searchResults.map((variant) => (
                  <div
                    key={variant.id}
                    className="flex cursor-pointer items-center justify-between border-b p-3 text-sm transition-colors last:border-b-0 hover:bg-muted/50"
                    onClick={() => handleSelectVariant(variant)}
                  >
                    <div className="space-y-0.5">
                      <p className="font-medium">{variant.productName}</p>
                      <p className="text-muted-foreground">
                        {variant.name} &middot; SKU: {variant.sku}
                      </p>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs">
                      {variant.id.slice(0, 8)}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* No search yet */}
      {!searchQuery && !selectedVariant && (
        <EmptyState
          icon={Package}
          title={t('noInventory')}
          description={t('noInventoryDescription')}
        />
      )}

      {/* Selected variant stock levels */}
      {selectedVariant && itemFetching && <LoadingSkeleton variant="table" />}

      {selectedVariant && !itemFetching && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex flex-col gap-1">
                <span>{selectedVariant.productName}</span>
                <span className="text-sm font-normal text-muted-foreground">
                  {selectedVariant.name} &middot; SKU: {selectedVariant.sku}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!inventoryItem || inventoryItem.stockLevels.length === 0 ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">{t('noStockLevels')}</p>
                  {warehouses.filter((w) => w.isActive).length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const activeWarehouse = warehouses.find((w) => w.isActive);
                        if (activeWarehouse) {
                          setAdjustTarget({
                            variantId: selectedVariant.id,
                            warehouseId: activeWarehouse.id,
                            warehouseName: activeWarehouse.name,
                          });
                        }
                      }}
                    >
                      {t('adjustStock')}
                    </Button>
                  )}
                </div>
              ) : (
                <StockLevelsTable
                  stockLevels={inventoryItem.stockLevels}
                  warehouseMap={warehouseMap}
                  selectedStockLevelId={selectedStockLevelId}
                  onSelectStockLevel={setSelectedStockLevelId}
                  onAdjust={(warehouseId) => {
                    setAdjustTarget({
                      variantId: selectedVariant.id,
                      warehouseId,
                      warehouseName: warehouseMap.get(warehouseId) ?? warehouseId,
                    });
                  }}
                />
              )}
            </CardContent>
          </Card>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSelectedVariant(null);
              setSelectedStockLevelId(null);
            }}
          >
            &larr; {t('backToResults')}
          </Button>
        </>
      )}

      {selectedStockLevelId && (
        <MovementsSection movements={movements} fetching={movementsFetching} />
      )}

      <AdjustStockDialog
        open={!!adjustTarget}
        onOpenChange={(open) => {
          if (!open) setAdjustTarget(null);
        }}
        adjustTarget={adjustTarget}
        warehouses={warehouses}
        onWarehouseChange={(warehouseId) => {
          if (adjustTarget) {
            setAdjustTarget({
              ...adjustTarget,
              warehouseId,
              warehouseName: warehouseMap.get(warehouseId) ?? warehouseId,
            });
          }
        }}
        isLoading={adjusting}
        onSubmit={handleAdjustStock}
      />
    </div>
  );
}

// ── Stock Levels Table ──────────────────────────────────────────────────────

function StockLevelsTable({
  stockLevels,
  warehouseMap,
  selectedStockLevelId,
  onSelectStockLevel,
  onAdjust,
}: {
  readonly stockLevels: ReadonlyArray<StockLevel>;
  readonly warehouseMap: ReadonlyMap<string, string>;
  readonly selectedStockLevelId: string | null;
  readonly onSelectStockLevel: (id: string | null) => void;
  readonly onAdjust: (warehouseId: string) => void;
}) {
  const t = useTranslations('inventory');

  return (
    <div className="rounded-md border">
      <div className="grid grid-cols-5 gap-4 border-b p-4 text-sm font-medium text-muted-foreground">
        <span>{t('warehouse')}</span>
        <span>{t('onHand')}</span>
        <span>{t('reserved')}</span>
        <span>{t('available')}</span>
        <span />
      </div>
      {stockLevels.map((level) => (
        <div
          key={level.id}
          className={`grid cursor-pointer grid-cols-5 gap-4 border-b p-4 text-sm transition-colors hover:bg-muted/50 ${
            selectedStockLevelId === level.id ? 'bg-muted/50' : ''
          }`}
          onClick={() =>
            onSelectStockLevel(selectedStockLevelId === level.id ? null : level.id)
          }
        >
          <span className="font-medium">
            {warehouseMap.get(level.warehouseId) ?? level.warehouseId}
          </span>
          <span>{level.onHand}</span>
          <span>{level.reserved}</span>
          <span>{level.available}</span>
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onAdjust(level.warehouseId);
              }}
            >
              {t('adjustStock')}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Movements Section ───────────────────────────────────────────────────────

function MovementsSection({
  movements,
  fetching,
}: {
  readonly movements: ReadonlyArray<InventoryMovement>;
  readonly fetching: boolean;
}) {
  const t = useTranslations('inventory');
  const tCommon = useTranslations('common');

  if (fetching) return <LoadingSkeleton variant="table" rows={3} />;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('movements')}</CardTitle>
      </CardHeader>
      <CardContent>
        {movements.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noMovements')}</p>
        ) : (
          <div className="rounded-md border">
            <div className="grid grid-cols-4 gap-4 border-b p-4 text-sm font-medium text-muted-foreground">
              <span>{t('adjustmentType')}</span>
              <span>{t('quantity')}</span>
              <span>{t('note')}</span>
              <span>{tCommon('created')}</span>
            </div>
            {movements.map((movement) => (
              <div
                key={movement.id}
                className="grid grid-cols-4 gap-4 border-b p-4 text-sm last:border-b-0"
              >
                <div>
                  <Badge variant="outline">{movement.type}</Badge>
                </div>
                <span>{movement.quantity}</span>
                <span className="text-muted-foreground">{movement.note ?? '-'}</span>
                <span className="text-muted-foreground">{formatDateTime(movement.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Adjust Stock Dialog ─────────────────────────────────────────────────────

function AdjustStockDialog({
  open,
  onOpenChange,
  adjustTarget,
  warehouses,
  onWarehouseChange,
  isLoading,
  onSubmit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly adjustTarget: AdjustTarget | null;
  readonly warehouses: ReadonlyArray<Warehouse>;
  readonly onWarehouseChange: (warehouseId: string) => void;
  readonly isLoading: boolean;
  readonly onSubmit: (values: AdjustStockFormValues) => Promise<void>;
}) {
  const t = useTranslations('inventory');
  const tCommon = useTranslations('common');

  const movementTypeLabels: Record<(typeof MOVEMENT_TYPES)[number], string> = useMemo(
    () => ({
      RECEIPT: t('receipt'),
      SALE: t('sale'),
      RETURN: t('return'),
      ADJUSTMENT: t('adjustment'),
      TRANSFER: t('transfer'),
    }),
    [t],
  );

  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.isActive),
    [warehouses],
  );

  const form = useForm<AdjustStockFormValues>({
    resolver: zodResolver(adjustStockSchema) as Resolver<AdjustStockFormValues>,
    defaultValues: {
      quantity: 0,
      type: 'ADJUSTMENT',
      note: '',
    },
  });

  const handleSubmit = useCallback(
    async (values: AdjustStockFormValues) => {
      await onSubmit(values);
      form.reset();
    },
    [onSubmit, form],
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('adjustStock')}</DialogTitle>
        </DialogHeader>

        {adjustTarget && (
          <div className="space-y-3">
            <div className="space-y-1 text-sm">
              <p className="font-medium">{t('warehouse')}</p>
              <Select value={adjustTarget.warehouseId} onValueChange={onWarehouseChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {activeWarehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name} ({w.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('quantity')}</FormLabel>
                  <FormControl>
                    <Input type="number" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('adjustmentType')}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {MOVEMENT_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {movementTypeLabels[type]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('note')}</FormLabel>
                  <FormControl>
                    <Textarea {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? '...' : tCommon('save')}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
