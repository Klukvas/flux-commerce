import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { CreateReturnRequestInput, createReturnRequestSchema } from './create-return-request.input';
import { ApproveReturnInput, approveReturnSchema } from './approve-return.input';
import { RejectReturnInput, rejectReturnSchema } from './reject-return.input';
import { RecordShipmentInput, recordShipmentSchema } from './record-shipment.input';
import { CompleteInspectionInput, completeInspectionSchema } from './complete-inspection.input';
import { ListReturnsInput } from './list-returns.input';

const INPUT_TYPES: Function[] = [
  CreateReturnRequestInput,
  ApproveReturnInput,
  RejectReturnInput,
  RecordShipmentInput,
  CompleteInspectionInput,
  ListReturnsInput,
];

const validUuid = '550e8400-e29b-41d4-a716-446655440000';

describe('Returns DTO classes', () => {
  it('should instantiate all input types', () => {
    for (const InputClass of INPUT_TYPES) {
      expect(new InputClass()).toBeDefined();
    }
  });

  it('should resolve all @Field type factory functions', () => {
    LazyMetadataStorage.load(INPUT_TYPES);

    const storage = TypeMetadataStorage as unknown as {
      metadataByTargetCollection: {
        get(target: Function): {
          fields: { getAll(): Array<{ typeFn?: () => unknown }> };
        };
      };
    };

    for (const type of INPUT_TYPES) {
      const targetMeta = storage.metadataByTargetCollection.get(type);
      const fields = targetMeta.fields.getAll();
      for (const field of fields) {
        if (field.typeFn) {
          expect(() => field.typeFn!()).not.toThrow();
        }
      }
    }
  });
});

// ── createReturnRequestSchema ────────────────────────────────

describe('createReturnRequestSchema', () => {
  const validInput = {
    orderId: validUuid,
    reason: 'Defective product',
    items: [
      {
        orderItemId: validUuid,
        quantity: 1,
        reason: 'DEFECTIVE',
      },
    ],
  };

  it('accepts valid input', () => {
    const result = createReturnRequestSchema.safeParse(validInput);

    expect(result.success).toBe(true);
  });

  it('accepts input with optional note', () => {
    const input = {
      ...validInput,
      items: [
        {
          ...validInput.items[0],
          note: 'Arrived broken',
        },
      ],
    };

    const result = createReturnRequestSchema.safeParse(input);

    expect(result.success).toBe(true);
  });

  it('rejects missing orderId', () => {
    const { orderId, ...rest } = validInput;
    const result = createReturnRequestSchema.safeParse(rest);

    expect(result.success).toBe(false);
  });

  it('rejects invalid orderId (non-UUID)', () => {
    const result = createReturnRequestSchema.safeParse({
      ...validInput,
      orderId: 'not-a-uuid',
    });

    expect(result.success).toBe(false);
  });

  it('rejects empty items array', () => {
    const result = createReturnRequestSchema.safeParse({
      ...validInput,
      items: [],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('At least one item');
    }
  });

  it('rejects zero quantity', () => {
    const result = createReturnRequestSchema.safeParse({
      ...validInput,
      items: [
        { ...validInput.items[0], quantity: 0 },
      ],
    });

    expect(result.success).toBe(false);
  });

  it('rejects negative quantity', () => {
    const result = createReturnRequestSchema.safeParse({
      ...validInput,
      items: [
        { ...validInput.items[0], quantity: -1 },
      ],
    });

    expect(result.success).toBe(false);
  });

  it('rejects invalid reason enum', () => {
    const result = createReturnRequestSchema.safeParse({
      ...validInput,
      items: [
        { ...validInput.items[0], reason: 'INVALID_REASON' },
      ],
    });

    expect(result.success).toBe(false);
  });

  it('accepts all valid reason enums', () => {
    const validReasons = [
      'DEFECTIVE',
      'WRONG_ITEM',
      'NOT_AS_DESCRIBED',
      'CHANGED_MIND',
      'SIZE_FIT',
      'DAMAGED_IN_TRANSIT',
      'OTHER',
    ];

    for (const reason of validReasons) {
      const result = createReturnRequestSchema.safeParse({
        ...validInput,
        items: [
          { ...validInput.items[0], reason },
        ],
      });
      expect(result.success).toBe(true);
    }
  });

  it('rejects empty reason string', () => {
    const result = createReturnRequestSchema.safeParse({
      ...validInput,
      reason: '',
    });

    expect(result.success).toBe(false);
  });

  it('rejects reason exceeding max length', () => {
    const result = createReturnRequestSchema.safeParse({
      ...validInput,
      reason: 'a'.repeat(1001),
    });

    expect(result.success).toBe(false);
  });
});

// ── approveReturnSchema ──────────────────────────────────────

describe('approveReturnSchema', () => {
  it('accepts valid input', () => {
    const result = approveReturnSchema.safeParse({
      returnRequestId: validUuid,
      adminNotes: 'Approved',
    });

    expect(result.success).toBe(true);
  });

  it('accepts input without optional adminNotes', () => {
    const result = approveReturnSchema.safeParse({
      returnRequestId: validUuid,
    });

    expect(result.success).toBe(true);
  });

  it('rejects invalid UUID', () => {
    const result = approveReturnSchema.safeParse({
      returnRequestId: 'not-a-uuid',
    });

    expect(result.success).toBe(false);
  });

  it('rejects adminNotes exceeding max length', () => {
    const result = approveReturnSchema.safeParse({
      returnRequestId: validUuid,
      adminNotes: 'a'.repeat(1001),
    });

    expect(result.success).toBe(false);
  });
});

// ── rejectReturnSchema ───────────────────────────────────────

describe('rejectReturnSchema', () => {
  it('accepts valid input', () => {
    const result = rejectReturnSchema.safeParse({
      returnRequestId: validUuid,
      adminNotes: 'Not eligible for return',
    });

    expect(result.success).toBe(true);
  });

  it('rejects missing adminNotes', () => {
    const result = rejectReturnSchema.safeParse({
      returnRequestId: validUuid,
    });

    expect(result.success).toBe(false);
  });

  it('rejects empty adminNotes', () => {
    const result = rejectReturnSchema.safeParse({
      returnRequestId: validUuid,
      adminNotes: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('Rejection reason is required');
    }
  });

  it('rejects invalid UUID', () => {
    const result = rejectReturnSchema.safeParse({
      returnRequestId: 'not-a-uuid',
      adminNotes: 'reason',
    });

    expect(result.success).toBe(false);
  });

  it('rejects adminNotes exceeding max length', () => {
    const result = rejectReturnSchema.safeParse({
      returnRequestId: validUuid,
      adminNotes: 'a'.repeat(1001),
    });

    expect(result.success).toBe(false);
  });
});

// ── recordShipmentSchema ─────────────────────────────────────

describe('recordShipmentSchema', () => {
  it('accepts valid input', () => {
    const result = recordShipmentSchema.safeParse({
      returnRequestId: validUuid,
      carrier: 'FedEx',
      trackingNumber: 'TRACK123',
    });

    expect(result.success).toBe(true);
  });

  it('rejects empty carrier', () => {
    const result = recordShipmentSchema.safeParse({
      returnRequestId: validUuid,
      carrier: '',
      trackingNumber: 'TRACK123',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('Carrier is required');
    }
  });

  it('rejects empty trackingNumber', () => {
    const result = recordShipmentSchema.safeParse({
      returnRequestId: validUuid,
      carrier: 'FedEx',
      trackingNumber: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('Tracking number is required');
    }
  });

  it('rejects invalid UUID', () => {
    const result = recordShipmentSchema.safeParse({
      returnRequestId: 'not-a-uuid',
      carrier: 'FedEx',
      trackingNumber: 'TRACK123',
    });

    expect(result.success).toBe(false);
  });

  it('rejects carrier exceeding max length', () => {
    const result = recordShipmentSchema.safeParse({
      returnRequestId: validUuid,
      carrier: 'a'.repeat(101),
      trackingNumber: 'TRACK123',
    });

    expect(result.success).toBe(false);
  });

  it('rejects trackingNumber exceeding max length', () => {
    const result = recordShipmentSchema.safeParse({
      returnRequestId: validUuid,
      carrier: 'FedEx',
      trackingNumber: 'a'.repeat(201),
    });

    expect(result.success).toBe(false);
  });
});

// ── completeInspectionSchema ─────────────────────────────────

describe('completeInspectionSchema', () => {
  const validInput = {
    returnRequestId: validUuid,
    itemConditions: [
      { returnItemId: validUuid, condition: 'DAMAGED' },
    ],
    refundAmount: 5000,
  };

  it('accepts valid input', () => {
    const result = completeInspectionSchema.safeParse(validInput);

    expect(result.success).toBe(true);
  });

  it('accepts input with optional fields', () => {
    const result = completeInspectionSchema.safeParse({
      ...validInput,
      adminNotes: 'Inspection notes',
      restockItems: [
        { returnItemId: validUuid, warehouseId: validUuid },
      ],
    });

    expect(result.success).toBe(true);
  });

  it('rejects zero refundAmount', () => {
    const result = completeInspectionSchema.safeParse({
      ...validInput,
      refundAmount: 0,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('Refund amount must be positive');
    }
  });

  it('rejects negative refundAmount', () => {
    const result = completeInspectionSchema.safeParse({
      ...validInput,
      refundAmount: -100,
    });

    expect(result.success).toBe(false);
  });

  it('rejects missing itemConditions', () => {
    const { itemConditions, ...rest } = validInput;
    const result = completeInspectionSchema.safeParse(rest);

    expect(result.success).toBe(false);
  });

  it('rejects empty itemConditions array', () => {
    const result = completeInspectionSchema.safeParse({
      ...validInput,
      itemConditions: [],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('At least one item condition');
    }
  });

  it('rejects invalid condition enum', () => {
    const result = completeInspectionSchema.safeParse({
      ...validInput,
      itemConditions: [
        { returnItemId: validUuid, condition: 'INVALID_CONDITION' },
      ],
    });

    expect(result.success).toBe(false);
  });

  it('accepts all valid condition enums', () => {
    const validConditions = ['UNOPENED', 'LIKE_NEW', 'USED', 'DAMAGED', 'MISSING_PARTS'];

    for (const condition of validConditions) {
      const result = completeInspectionSchema.safeParse({
        ...validInput,
        itemConditions: [
          { returnItemId: validUuid, condition },
        ],
      });
      expect(result.success).toBe(true);
    }
  });

  it('rejects invalid UUID in returnRequestId', () => {
    const result = completeInspectionSchema.safeParse({
      ...validInput,
      returnRequestId: 'not-a-uuid',
    });

    expect(result.success).toBe(false);
  });

  it('rejects invalid UUID in itemConditions returnItemId', () => {
    const result = completeInspectionSchema.safeParse({
      ...validInput,
      itemConditions: [
        { returnItemId: 'not-a-uuid', condition: 'DAMAGED' },
      ],
    });

    expect(result.success).toBe(false);
  });

  it('rejects invalid UUID in restockItems warehouseId', () => {
    const result = completeInspectionSchema.safeParse({
      ...validInput,
      restockItems: [
        { returnItemId: validUuid, warehouseId: 'not-a-uuid' },
      ],
    });

    expect(result.success).toBe(false);
  });
});

// ── ListReturnsInput ─────────────────────────────────────────

describe('ListReturnsInput', () => {
  it('should be instantiable', () => {
    const input = new ListReturnsInput();

    expect(input).toBeDefined();
  });
});
