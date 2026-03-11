// jest.mock is hoisted before ALL code in this file, including variable declarations.
// We initialize the storage object inside the mock factory so it is ready when
// return-payloads.model is imported and its createUnionType calls execute.
// After the import we read it back via globalThis to expose it to the test suites.
jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__returnResolveTypeFns) {
    (globalThis as Record<string, unknown>).__returnResolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__returnResolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__returnResolveTypeFns) {
    (globalThis as Record<string, unknown>).__returnResolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__returnResolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './return-payloads.model';
import {
  CreateReturnRequestSuccess,
  ApproveReturnSuccess,
  RejectReturnSuccess,
  RecordReturnShipmentSuccess,
  ReceiveReturnSuccess,
  CompleteInspectionSuccess,
  CancelReturnSuccess,
} from './return-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
  GqlReturnStateError,
  GqlPaymentError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new CreateReturnRequestSuccess()).toBeDefined();
    expect(new ApproveReturnSuccess()).toBeDefined();
    expect(new RejectReturnSuccess()).toBeDefined();
    expect(new RecordReturnShipmentSuccess()).toBeDefined();
    expect(new ReceiveReturnSuccess()).toBeDefined();
    expect(new CompleteInspectionSuccess()).toBeDefined();
    expect(new CancelReturnSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── CreateReturnRequestPayload ─────────────────────────────

  it('CreateReturnRequestPayload resolves to CreateReturnRequestSuccess when returnRequest present', () => {
    const resolveType = resolveTypeFns['CreateReturnRequestPayload'];
    expect(resolveType({ returnRequest: {} })).toBe(CreateReturnRequestSuccess);
  });

  it('CreateReturnRequestPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['CreateReturnRequestPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('CreateReturnRequestPayload resolves to GqlNotFoundError as fallback', () => {
    const resolveType = resolveTypeFns['CreateReturnRequestPayload'];
    expect(resolveType({ entity: 'Order' })).toBe(GqlNotFoundError);
  });

  // ── ApproveReturnPayload ───────────────────────────────────

  it('ApproveReturnPayload resolves to ApproveReturnSuccess when returnRequest present', () => {
    const resolveType = resolveTypeFns['ApproveReturnPayload'];
    expect(resolveType({ returnRequest: {} })).toBe(ApproveReturnSuccess);
  });

  it('ApproveReturnPayload resolves to GqlReturnStateError when currentStatus present', () => {
    const resolveType = resolveTypeFns['ApproveReturnPayload'];
    expect(resolveType({ currentStatus: 'CANCELLED' })).toBe(GqlReturnStateError);
  });

  it('ApproveReturnPayload resolves to GqlNotFoundError as fallback', () => {
    const resolveType = resolveTypeFns['ApproveReturnPayload'];
    expect(resolveType({ entity: 'ReturnRequest' })).toBe(GqlNotFoundError);
  });

  // ── RejectReturnPayload ────────────────────────────────────

  it('RejectReturnPayload resolves to RejectReturnSuccess when returnRequest present', () => {
    const resolveType = resolveTypeFns['RejectReturnPayload'];
    expect(resolveType({ returnRequest: {} })).toBe(RejectReturnSuccess);
  });

  it('RejectReturnPayload resolves to GqlReturnStateError when currentStatus present', () => {
    const resolveType = resolveTypeFns['RejectReturnPayload'];
    expect(resolveType({ currentStatus: 'APPROVED' })).toBe(GqlReturnStateError);
  });

  it('RejectReturnPayload resolves to GqlNotFoundError as fallback', () => {
    const resolveType = resolveTypeFns['RejectReturnPayload'];
    expect(resolveType({ entity: 'ReturnRequest' })).toBe(GqlNotFoundError);
  });

  // ── RecordReturnShipmentPayload ────────────────────────────

  it('RecordReturnShipmentPayload resolves to RecordReturnShipmentSuccess when returnRequest present', () => {
    const resolveType = resolveTypeFns['RecordReturnShipmentPayload'];
    expect(resolveType({ returnRequest: {} })).toBe(RecordReturnShipmentSuccess);
  });

  it('RecordReturnShipmentPayload resolves to GqlReturnStateError when currentStatus present', () => {
    const resolveType = resolveTypeFns['RecordReturnShipmentPayload'];
    expect(resolveType({ currentStatus: 'REQUESTED' })).toBe(GqlReturnStateError);
  });

  it('RecordReturnShipmentPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['RecordReturnShipmentPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('RecordReturnShipmentPayload resolves to GqlNotFoundError as fallback', () => {
    const resolveType = resolveTypeFns['RecordReturnShipmentPayload'];
    expect(resolveType({ entity: 'ReturnRequest' })).toBe(GqlNotFoundError);
  });

  // ── ReceiveReturnPayload ───────────────────────────────────

  it('ReceiveReturnPayload resolves to ReceiveReturnSuccess when returnRequest present', () => {
    const resolveType = resolveTypeFns['ReceiveReturnPayload'];
    expect(resolveType({ returnRequest: {} })).toBe(ReceiveReturnSuccess);
  });

  it('ReceiveReturnPayload resolves to GqlReturnStateError when currentStatus present', () => {
    const resolveType = resolveTypeFns['ReceiveReturnPayload'];
    expect(resolveType({ currentStatus: 'REQUESTED' })).toBe(GqlReturnStateError);
  });

  it('ReceiveReturnPayload resolves to GqlNotFoundError as fallback', () => {
    const resolveType = resolveTypeFns['ReceiveReturnPayload'];
    expect(resolveType({ entity: 'ReturnRequest' })).toBe(GqlNotFoundError);
  });

  // ── CompleteInspectionPayload ──────────────────────────────

  it('CompleteInspectionPayload resolves to CompleteInspectionSuccess when returnRequest present', () => {
    const resolveType = resolveTypeFns['CompleteInspectionPayload'];
    expect(resolveType({ returnRequest: {} })).toBe(CompleteInspectionSuccess);
  });

  it('CompleteInspectionPayload resolves to GqlReturnStateError when currentStatus present', () => {
    const resolveType = resolveTypeFns['CompleteInspectionPayload'];
    expect(resolveType({ currentStatus: 'APPROVED' })).toBe(GqlReturnStateError);
  });

  it('CompleteInspectionPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['CompleteInspectionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('CompleteInspectionPayload resolves to GqlNotFoundError when entity present', () => {
    const resolveType = resolveTypeFns['CompleteInspectionPayload'];
    expect(resolveType({ entity: 'ReturnRequest' })).toBe(GqlNotFoundError);
  });

  it('CompleteInspectionPayload resolves to GqlPaymentError as fallback', () => {
    const resolveType = resolveTypeFns['CompleteInspectionPayload'];
    expect(resolveType({ code: 'PAYMENT_ERROR' })).toBe(GqlPaymentError);
  });

  // ── CancelReturnPayload ────────────────────────────────────

  it('CancelReturnPayload resolves to CancelReturnSuccess when returnRequest present', () => {
    const resolveType = resolveTypeFns['CancelReturnPayload'];
    expect(resolveType({ returnRequest: {} })).toBe(CancelReturnSuccess);
  });

  it('CancelReturnPayload resolves to GqlReturnStateError when currentStatus present', () => {
    const resolveType = resolveTypeFns['CancelReturnPayload'];
    expect(resolveType({ currentStatus: 'REFUND_ISSUED' })).toBe(GqlReturnStateError);
  });

  it('CancelReturnPayload resolves to GqlNotFoundError as fallback', () => {
    const resolveType = resolveTypeFns['CancelReturnPayload'];
    expect(resolveType({ entity: 'ReturnRequest' })).toBe(GqlNotFoundError);
  });
});
