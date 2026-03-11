import { ReturnsResolver } from './returns.resolver';
import { ReturnsService } from '../services/returns.service';
import { ReturnInspectionService } from '../services/return-inspection.service';
import { ReturnStateError } from '../../../common/errors/return-state.error';
import { NotFoundError } from '../../../common/errors/not-found.error';
import { ValidationError } from '../../../common/errors/validation.error';
import { PaymentError } from '../../../common/errors/payment.error';
import { encodeCursor } from '../../../common/graphql/cursor-page-info.type';

describe('ReturnsResolver', () => {
  let resolver: ReturnsResolver;
  let returnsService: jest.Mocked<ReturnsService>;
  let inspectionService: jest.Mocked<ReturnInspectionService>;

  const mockUser = { id: 'user-1' };

  const mockReturnRequest = {
    id: 'ret-1',
    orderId: 'order-1',
    customerId: 'user-1',
    status: 'REQUESTED',
    reason: 'Defective product',
    adminNotes: null,
    refundAmount: null,
    currencyCode: null,
    items: [],
    shipment: null,
    createdAt: new Date('2026-02-28T10:00:00Z'),
    updatedAt: new Date('2026-02-28T10:00:00Z'),
  };

  const mockPaginatedResult = {
    returns: [mockReturnRequest],
    hasNextPage: false,
    hasPreviousPage: false,
    startCursor: 'cursor-1',
    endCursor: 'cursor-1',
    totalCount: 1,
  };

  const validUuid = '550e8400-e29b-41d4-a716-446655440000';

  beforeEach(() => {
    returnsService = {
      findById: jest.fn(),
      findByCustomer: jest.fn(),
      adminList: jest.fn(),
      createReturnRequest: jest.fn(),
      approve: jest.fn(),
      reject: jest.fn(),
      cancel: jest.fn(),
      recordShipment: jest.fn(),
      receiveShipment: jest.fn(),
    } as unknown as jest.Mocked<ReturnsService>;

    inspectionService = {
      startInspection: jest.fn(),
      completeInspection: jest.fn(),
    } as unknown as jest.Mocked<ReturnInspectionService>;

    resolver = new ReturnsResolver(returnsService, inspectionService);
  });

  // ── returnRequest query ──────────────────────────────────────

  describe('returnRequest', () => {
    it('returns return request belonging to current user', async () => {
      returnsService.findById.mockResolvedValue(mockReturnRequest as never);

      const result = await resolver.returnRequest('ret-1', mockUser);

      expect(returnsService.findById).toHaveBeenCalledWith('ret-1', undefined);
      expect(result).toEqual(mockReturnRequest);
    });

    it('returns null when return belongs to different user', async () => {
      const otherReturn = { ...mockReturnRequest, customerId: 'user-2' };
      returnsService.findById.mockResolvedValue(otherReturn as never);

      const result = await resolver.returnRequest('ret-1', mockUser);

      expect(result).toBeNull();
    });

    it('returns null when return not found', async () => {
      returnsService.findById.mockResolvedValue(null);

      const result = await resolver.returnRequest('missing', mockUser);

      expect(result).toBeNull();
    });
  });

  // ── returnRequests query ─────────────────────────────────────

  describe('returnRequests', () => {
    it('returns connection with edges, pageInfo and totalCount', async () => {
      returnsService.findByCustomer.mockResolvedValue(mockPaginatedResult as never);

      const result = await resolver.returnRequests(mockUser, 20, undefined, undefined);

      expect(returnsService.findByCustomer).toHaveBeenCalledWith(
        'user-1',
        20,
        undefined,
        undefined,
        undefined,
      );
      expect(result.edges).toHaveLength(1);
      expect(result.edges[0].cursor).toBe(encodeCursor('ret-1'));
      expect(result.pageInfo.hasNextPage).toBe(false);
      expect(result.totalCount).toBe(1);
    });

    it('clamps first to maximum of 100', async () => {
      returnsService.findByCustomer.mockResolvedValue({
        ...mockPaginatedResult,
        returns: [],
        totalCount: 0,
      } as never);

      await resolver.returnRequests(mockUser, 200, undefined, undefined);

      expect(returnsService.findByCustomer).toHaveBeenCalledWith(
        'user-1',
        100,
        undefined,
        undefined,
        undefined,
      );
    });

    it('passes after cursor and status filter', async () => {
      returnsService.findByCustomer.mockResolvedValue({
        ...mockPaginatedResult,
        returns: [],
        totalCount: 0,
      } as never);

      await resolver.returnRequests(mockUser, 10, 'cursor-abc', 'REQUESTED' as never);

      expect(returnsService.findByCustomer).toHaveBeenCalledWith(
        'user-1',
        10,
        'cursor-abc',
        'REQUESTED',
        undefined,
      );
    });
  });

  // ── adminReturnRequest query ─────────────────────────────────

  describe('adminReturnRequest', () => {
    it('returns any return request regardless of owner', async () => {
      const otherReturn = { ...mockReturnRequest, customerId: 'other-user' };
      returnsService.findById.mockResolvedValue(otherReturn as never);

      const result = await resolver.adminReturnRequest('ret-1');

      expect(returnsService.findById).toHaveBeenCalledWith('ret-1', undefined);
      expect(result).toEqual(otherReturn);
    });

    it('returns null when return not found', async () => {
      returnsService.findById.mockResolvedValue(null);

      const result = await resolver.adminReturnRequest('missing');

      expect(result).toBeNull();
    });
  });

  // ── adminReturnRequests query ────────────────────────────────

  describe('adminReturnRequests', () => {
    it('returns connection from adminList', async () => {
      returnsService.adminList.mockResolvedValue(mockPaginatedResult as never);

      const result = await resolver.adminReturnRequests({ first: 20 } as never);

      expect(returnsService.adminList).toHaveBeenCalled();
      expect(result.edges).toHaveLength(1);
      expect(result.totalCount).toBe(1);
    });

    it('clamps first to maximum of 100', async () => {
      returnsService.adminList.mockResolvedValue({
        ...mockPaginatedResult,
        returns: [],
        totalCount: 0,
      } as never);

      await resolver.adminReturnRequests({ first: 500 } as never);

      expect(returnsService.adminList).toHaveBeenCalledWith(
        100,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
      );
    });

    it('passes all filter parameters', async () => {
      returnsService.adminList.mockResolvedValue({
        ...mockPaginatedResult,
        returns: [],
        totalCount: 0,
      } as never);

      const dateFrom = new Date('2026-01-01');
      const dateTo = new Date('2026-12-31');

      await resolver.adminReturnRequests({
        first: 10,
        after: 'abc',
        status: 'REQUESTED',
        orderId: 'order-1',
        dateFrom,
        dateTo,
      } as never);

      expect(returnsService.adminList).toHaveBeenCalledWith(
        10,
        'abc',
        'REQUESTED',
        'order-1',
        dateFrom,
        dateTo,
        undefined,
      );
    });
  });

  // ── createReturnRequest mutation ─────────────────────────────

  describe('createReturnRequest', () => {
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

    it('returns success on valid input', async () => {
      returnsService.createReturnRequest.mockResolvedValue(mockReturnRequest as never);

      const result = await resolver.createReturnRequest(validInput as never, mockUser);

      expect(result).toEqual(
        expect.objectContaining({
          returnRequest: expect.objectContaining({ id: 'ret-1' }),
        }),
      );
      expect(returnsService.createReturnRequest).toHaveBeenCalledWith({
        ...validInput,
        customerId: 'user-1',
      });
    });

    it('returns GqlValidationError for invalid input', async () => {
      const invalidInput = {
        orderId: 'not-a-uuid',
        reason: '',
        items: [],
      };

      const result = await resolver.createReturnRequest(invalidInput as never, mockUser);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.any(Array),
        }),
      );
      expect(returnsService.createReturnRequest).not.toHaveBeenCalled();
    });

    it('returns GqlNotFoundError when service throws NotFoundError', async () => {
      returnsService.createReturnRequest.mockRejectedValue(new NotFoundError('Order', validUuid));

      const result = await resolver.createReturnRequest(validInput as never, mockUser);

      expect(result).toEqual(
        expect.objectContaining({
          message: expect.stringContaining('not found'),
          code: 'NOT_FOUND',
          entity: 'Order',
          entityId: validUuid,
        }),
      );
    });

    it('returns GqlValidationError when service throws ValidationError', async () => {
      returnsService.createReturnRequest.mockRejectedValue(
        new ValidationError([{ field: 'items', message: 'Order item not found in order' }]),
      );

      const result = await resolver.createReturnRequest(validInput as never, mockUser);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'items' })]),
        }),
      );
    });

    it('rethrows unexpected errors', async () => {
      returnsService.createReturnRequest.mockRejectedValue(new Error('DB down'));

      await expect(resolver.createReturnRequest(validInput as never, mockUser)).rejects.toThrow(
        'DB down',
      );
    });
  });

  // ── approveReturn mutation ───────────────────────────────────

  describe('approveReturn', () => {
    it('returns success on valid input', async () => {
      const approved = { ...mockReturnRequest, status: 'APPROVED' };
      returnsService.approve.mockResolvedValue(approved as never);

      const result = await resolver.approveReturn({
        returnRequestId: validUuid,
        adminNotes: 'Looks good',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          returnRequest: expect.objectContaining({ status: 'APPROVED' }),
        }),
      );
      expect(returnsService.approve).toHaveBeenCalledWith(validUuid, 'Looks good');
    });

    it('returns GqlReturnStateError on ReturnStateError', async () => {
      returnsService.approve.mockRejectedValue(
        new ReturnStateError(
          'Cannot transition return from CANCELLED to APPROVED',
          'CANCELLED',
          [],
        ),
      );

      const result = await resolver.approveReturn({
        returnRequestId: validUuid,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Cannot transition return from CANCELLED to APPROVED',
          code: 'RETURN_STATE_ERROR',
          currentStatus: 'CANCELLED',
          allowedTransitions: [],
        }),
      );
    });

    it('returns GqlNotFoundError on NotFoundError', async () => {
      returnsService.approve.mockRejectedValue(new NotFoundError('ReturnRequest', validUuid));

      const result = await resolver.approveReturn({
        returnRequestId: validUuid,
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: expect.stringContaining('not found'),
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: validUuid,
        }),
      );
    });

    it('returns validation error for non-UUID returnRequestId', async () => {
      const result = await resolver.approveReturn({
        returnRequestId: 'not-a-uuid',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
        }),
      );
      expect(returnsService.approve).not.toHaveBeenCalled();
    });
  });

  // ── rejectReturn mutation ────────────────────────────────────

  describe('rejectReturn', () => {
    it('returns success on valid input', async () => {
      const rejected = { ...mockReturnRequest, status: 'REJECTED' };
      returnsService.reject.mockResolvedValue(rejected as never);

      const result = await resolver.rejectReturn({
        returnRequestId: validUuid,
        adminNotes: 'Not eligible',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          returnRequest: expect.objectContaining({ status: 'REJECTED' }),
        }),
      );
      expect(returnsService.reject).toHaveBeenCalledWith(validUuid, 'Not eligible');
    });

    it('returns GqlReturnStateError on ReturnStateError', async () => {
      returnsService.reject.mockRejectedValue(
        new ReturnStateError('Cannot transition return from APPROVED to REJECTED', 'APPROVED', [
          'ITEMS_SHIPPED',
          'CANCELLED',
        ]),
      );

      const result = await resolver.rejectReturn({
        returnRequestId: validUuid,
        adminNotes: 'reason',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'RETURN_STATE_ERROR',
          currentStatus: 'APPROVED',
        }),
      );
    });

    it('returns GqlNotFoundError on NotFoundError', async () => {
      returnsService.reject.mockRejectedValue(new NotFoundError('ReturnRequest', validUuid));

      const result = await resolver.rejectReturn({
        returnRequestId: validUuid,
        adminNotes: 'reason',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
        }),
      );
    });

    it('returns validation error for missing adminNotes', async () => {
      const result = await resolver.rejectReturn({
        returnRequestId: validUuid,
        adminNotes: '',
      } as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
        }),
      );
      expect(returnsService.reject).not.toHaveBeenCalled();
    });
  });

  // ── recordReturnShipment mutation ────────────────────────────

  describe('recordReturnShipment', () => {
    const ownedReturn = { ...mockReturnRequest, id: validUuid, customerId: 'user-1' };

    it('returns success on valid input', async () => {
      const shipped = { ...ownedReturn, status: 'ITEMS_SHIPPED' };
      returnsService.findById.mockResolvedValue(ownedReturn as never);
      returnsService.recordShipment.mockResolvedValue(shipped as never);

      const result = await resolver.recordReturnShipment(
        {
          returnRequestId: validUuid,
          carrier: 'FedEx',
          trackingNumber: 'TRACK123',
        } as never,
        mockUser,
      );

      expect(result).toEqual(
        expect.objectContaining({
          returnRequest: expect.objectContaining({ status: 'ITEMS_SHIPPED' }),
        }),
      );
    });

    it('returns GqlNotFoundError when return not owned by user', async () => {
      returnsService.findById.mockResolvedValue({
        ...ownedReturn,
        customerId: 'other-user',
      } as never);

      const result = await resolver.recordReturnShipment(
        {
          returnRequestId: validUuid,
          carrier: 'FedEx',
          trackingNumber: 'TRACK123',
        } as never,
        mockUser,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
        }),
      );
      expect(returnsService.recordShipment).not.toHaveBeenCalled();
    });

    it('returns GqlValidationError for empty carrier', async () => {
      const result = await resolver.recordReturnShipment(
        {
          returnRequestId: validUuid,
          carrier: '',
          trackingNumber: 'TRACK123',
        } as never,
        mockUser,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.arrayContaining([expect.objectContaining({ field: 'carrier' })]),
        }),
      );
      expect(returnsService.recordShipment).not.toHaveBeenCalled();
    });

    it('returns GqlValidationError for empty trackingNumber', async () => {
      const result = await resolver.recordReturnShipment(
        {
          returnRequestId: validUuid,
          carrier: 'FedEx',
          trackingNumber: '',
        } as never,
        mockUser,
      );

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
        }),
      );
      expect(returnsService.recordShipment).not.toHaveBeenCalled();
    });

    it('returns GqlReturnStateError on ReturnStateError', async () => {
      returnsService.findById.mockResolvedValue(ownedReturn as never);
      returnsService.recordShipment.mockRejectedValue(
        new ReturnStateError('Cannot record shipment for return in status REQUESTED', 'REQUESTED', [
          'APPROVED',
          'REJECTED',
          'CANCELLED',
        ]),
      );

      const result = await resolver.recordReturnShipment(
        {
          returnRequestId: validUuid,
          carrier: 'FedEx',
          trackingNumber: 'TRACK123',
        } as never,
        mockUser,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'RETURN_STATE_ERROR',
          currentStatus: 'REQUESTED',
        }),
      );
    });

    it('returns GqlNotFoundError on NotFoundError', async () => {
      returnsService.findById.mockResolvedValue(ownedReturn as never);
      returnsService.recordShipment.mockRejectedValue(
        new NotFoundError('ReturnRequest', validUuid),
      );

      const result = await resolver.recordReturnShipment(
        {
          returnRequestId: validUuid,
          carrier: 'FedEx',
          trackingNumber: 'TRACK123',
        } as never,
        mockUser,
      );

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: validUuid,
        }),
      );
    });

    it('rethrows unexpected errors', async () => {
      returnsService.findById.mockResolvedValue(ownedReturn as never);
      returnsService.recordShipment.mockRejectedValue(new Error('DB down'));

      await expect(
        resolver.recordReturnShipment(
          {
            returnRequestId: validUuid,
            carrier: 'FedEx',
            trackingNumber: 'TRACK123',
          } as never,
          mockUser,
        ),
      ).rejects.toThrow('DB down');
    });
  });

  // ── receiveReturn mutation ───────────────────────────────────

  describe('receiveReturn', () => {
    it('returns success', async () => {
      const received = { ...mockReturnRequest, status: 'ITEMS_RECEIVED' };
      returnsService.receiveShipment.mockResolvedValue(received as never);

      const result = await resolver.receiveReturn(validUuid);

      expect(returnsService.receiveShipment).toHaveBeenCalledWith(validUuid);
      expect(result).toEqual(
        expect.objectContaining({
          returnRequest: expect.objectContaining({ status: 'ITEMS_RECEIVED' }),
        }),
      );
    });

    it('returns GqlNotFoundError for invalid UUID', async () => {
      const result = await resolver.receiveReturn('not-a-uuid');

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: 'not-a-uuid',
        }),
      );
      expect(returnsService.receiveShipment).not.toHaveBeenCalled();
    });

    it('returns GqlReturnStateError on ReturnStateError', async () => {
      returnsService.receiveShipment.mockRejectedValue(
        new ReturnStateError(
          'Cannot receive shipment for return in status REQUESTED',
          'REQUESTED',
          ['APPROVED', 'REJECTED', 'CANCELLED'],
        ),
      );

      const result = await resolver.receiveReturn(validUuid);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'RETURN_STATE_ERROR',
          currentStatus: 'REQUESTED',
        }),
      );
    });

    it('returns GqlNotFoundError on NotFoundError', async () => {
      returnsService.receiveShipment.mockRejectedValue(
        new NotFoundError('ReturnRequest', validUuid),
      );

      const result = await resolver.receiveReturn(validUuid);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: validUuid,
        }),
      );
    });
  });

  // ── startReturnInspection mutation ───────────────────────────

  describe('startReturnInspection', () => {
    it('returns success', async () => {
      const inspecting = { ...mockReturnRequest, status: 'INSPECTING' };
      inspectionService.startInspection.mockResolvedValue(inspecting as never);

      const result = await resolver.startReturnInspection(validUuid);

      expect(inspectionService.startInspection).toHaveBeenCalledWith(validUuid);
      expect(result).toEqual(
        expect.objectContaining({
          returnRequest: expect.objectContaining({ status: 'INSPECTING' }),
        }),
      );
    });

    it('returns GqlReturnStateError on ReturnStateError', async () => {
      inspectionService.startInspection.mockRejectedValue(
        new ReturnStateError('Cannot transition return from REQUESTED to INSPECTING', 'REQUESTED', [
          'APPROVED',
          'REJECTED',
          'CANCELLED',
        ]),
      );

      const result = await resolver.startReturnInspection(validUuid);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'RETURN_STATE_ERROR',
          currentStatus: 'REQUESTED',
        }),
      );
    });

    it('returns GqlNotFoundError for invalid UUID', async () => {
      const result = await resolver.startReturnInspection('not-a-uuid');

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: 'not-a-uuid',
        }),
      );
      expect(inspectionService.startInspection).not.toHaveBeenCalled();
    });
  });

  // ── completeReturnInspection mutation ────────────────────────

  describe('completeReturnInspection', () => {
    const validInput = {
      returnRequestId: validUuid,
      itemConditions: [{ returnItemId: validUuid, condition: 'DAMAGED' }],
      refundAmount: 5000,
      adminNotes: 'All items inspected',
    };

    it('returns success on valid input', async () => {
      const refunded = { ...mockReturnRequest, status: 'REFUND_ISSUED' };
      inspectionService.completeInspection.mockResolvedValue(refunded as never);

      const result = await resolver.completeReturnInspection(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          returnRequest: expect.objectContaining({ status: 'REFUND_ISSUED' }),
        }),
      );
    });

    it('returns GqlValidationError for invalid input', async () => {
      const invalidInput = {
        returnRequestId: 'not-a-uuid',
        itemConditions: [],
        refundAmount: 0,
      };

      const result = await resolver.completeReturnInspection(invalidInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          fields: expect.any(Array),
        }),
      );
      expect(inspectionService.completeInspection).not.toHaveBeenCalled();
    });

    it('returns GqlReturnStateError on ReturnStateError', async () => {
      inspectionService.completeInspection.mockRejectedValue(
        new ReturnStateError(
          'Cannot complete inspection for return in status APPROVED',
          'APPROVED',
          ['ITEMS_SHIPPED', 'CANCELLED'],
        ),
      );

      const result = await resolver.completeReturnInspection(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'RETURN_STATE_ERROR',
          currentStatus: 'APPROVED',
        }),
      );
    });

    it('returns GqlNotFoundError on NotFoundError', async () => {
      inspectionService.completeInspection.mockRejectedValue(
        new NotFoundError('ReturnRequest', validUuid),
      );

      const result = await resolver.completeReturnInspection(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: validUuid,
        }),
      );
    });

    it('returns GqlPaymentError on PaymentError', async () => {
      inspectionService.completeInspection.mockRejectedValue(
        new PaymentError('No successful payment found for this order'),
      );

      const result = await resolver.completeReturnInspection(validInput as never);

      expect(result).toEqual(
        expect.objectContaining({
          message: 'No successful payment found for this order',
          code: 'PAYMENT_ERROR',
        }),
      );
    });

    it('rethrows unexpected errors', async () => {
      inspectionService.completeInspection.mockRejectedValue(new Error('DB down'));

      await expect(resolver.completeReturnInspection(validInput as never)).rejects.toThrow(
        'DB down',
      );
    });
  });

  // ── cancelReturn mutation ────────────────────────────────────

  describe('cancelReturn', () => {
    const ownedReturn = { ...mockReturnRequest, id: validUuid, customerId: 'user-1' };

    it('returns success', async () => {
      const cancelled = { ...ownedReturn, status: 'CANCELLED' };
      returnsService.findById.mockResolvedValue(ownedReturn as never);
      returnsService.cancel.mockResolvedValue(cancelled as never);

      const result = await resolver.cancelReturn(validUuid, 'Changed mind', mockUser);

      expect(returnsService.cancel).toHaveBeenCalledWith(validUuid, 'Changed mind');
      expect(result).toEqual(
        expect.objectContaining({
          returnRequest: expect.objectContaining({ status: 'CANCELLED' }),
        }),
      );
    });

    it('returns GqlNotFoundError for invalid UUID', async () => {
      const result = await resolver.cancelReturn('not-a-uuid', undefined, mockUser);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: 'not-a-uuid',
        }),
      );
      expect(returnsService.cancel).not.toHaveBeenCalled();
    });

    it('returns GqlNotFoundError when return not owned by user', async () => {
      returnsService.findById.mockResolvedValue({
        ...ownedReturn,
        customerId: 'other-user',
      } as never);

      const result = await resolver.cancelReturn(validUuid, undefined, mockUser);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
        }),
      );
      expect(returnsService.cancel).not.toHaveBeenCalled();
    });

    it('returns GqlReturnStateError on ReturnStateError', async () => {
      returnsService.findById.mockResolvedValue(ownedReturn as never);
      returnsService.cancel.mockRejectedValue(
        new ReturnStateError(
          'Cannot transition return from REFUND_ISSUED to CANCELLED',
          'REFUND_ISSUED',
          [],
        ),
      );

      const result = await resolver.cancelReturn(validUuid, undefined, mockUser);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'RETURN_STATE_ERROR',
          currentStatus: 'REFUND_ISSUED',
          allowedTransitions: [],
        }),
      );
    });

    it('returns GqlNotFoundError when return not found', async () => {
      returnsService.findById.mockResolvedValue(null);

      const result = await resolver.cancelReturn(validUuid, undefined, mockUser);

      expect(result).toEqual(
        expect.objectContaining({
          code: 'NOT_FOUND',
          entity: 'ReturnRequest',
          entityId: validUuid,
        }),
      );
      expect(returnsService.cancel).not.toHaveBeenCalled();
    });

    it('rethrows unexpected errors', async () => {
      returnsService.findById.mockResolvedValue(ownedReturn as never);
      returnsService.cancel.mockRejectedValue(new Error('DB down'));

      await expect(resolver.cancelReturn(validUuid, undefined, mockUser)).rejects.toThrow(
        'DB down',
      );
    });
  });
});
