import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { type ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { SalesChannelGuard, SALES_CHANNEL_SERVICE } from './sales-channel.guard.js';
import type { CachedChannelData } from '../graphql/gql-context.type.js';

describe('SalesChannelGuard', () => {
  let guard: SalesChannelGuard;
  let reflector: Reflector;
  let channelService: { resolveByApiKey: jest.Mock; resolveById: jest.Mock };

  const mockChannel: CachedChannelData = {
    id: 'ch-1',
    name: 'Web Store',
    slug: 'web-store',
    defaultCurrencyCode: 'USD',
    defaultLocale: 'en-US',
    isActive: true,
    metadata: null,
  };

  function createMockContext(req: Record<string, unknown>): ExecutionContext {
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      getType: jest.fn().mockReturnValue('graphql'),
    } as unknown as ExecutionContext;

    jest.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => ({ req }),
    } as unknown as GqlExecutionContext);

    return context;
  }

  beforeEach(async () => {
    channelService = {
      resolveByApiKey: jest.fn(),
      resolveById: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        SalesChannelGuard,
        Reflector,
        { provide: SALES_CHANNEL_SERVICE, useValue: channelService },
      ],
    }).compile();

    guard = module.get(SalesChannelGuard);
    reflector = module.get(Reflector);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('passes when @SkipChannel() is set', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
    const context = createMockContext({ headers: {} });

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
  });

  it('passes for superadmin without header', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const req = {
      user: { type: 'admin' },
      headers: {},
    };
    const context = createMockContext(req);

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(req).not.toHaveProperty('salesChannel');
  });

  it('resolves channel for superadmin with header', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    channelService.resolveByApiKey.mockResolvedValue(mockChannel);
    const req: Record<string, unknown> = {
      user: { type: 'admin' },
      headers: { 'x-sales-channel-api-key': 'sc_pk_abc123' },
    };
    const context = createMockContext(req);

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(req['salesChannel']).toEqual(mockChannel);
  });

  it('auto-injects channel for seller admin (ignoring header)', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    channelService.resolveById.mockResolvedValue(mockChannel);
    const req: Record<string, unknown> = {
      user: { type: 'admin', salesChannelId: 'ch-1' },
      headers: { 'x-sales-channel-api-key': 'sc_pk_different' },
    };
    const context = createMockContext(req);

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(req['salesChannel']).toEqual(mockChannel);
    expect(channelService.resolveById).toHaveBeenCalledWith('ch-1');
    expect(channelService.resolveByApiKey).not.toHaveBeenCalled();
  });

  it('rejects seller admin when channel resolution fails', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    channelService.resolveById.mockResolvedValue(null);
    const req: Record<string, unknown> = {
      user: { type: 'admin', salesChannelId: 'ch-missing' },
      headers: {},
    };
    const context = createMockContext(req);

    const result = await guard.canActivate(context);

    expect(result).toBe(false);
    expect(req['salesChannel']).toBeUndefined();
    expect(channelService.resolveById).toHaveBeenCalledWith('ch-missing');
  });

  it('passes for public endpoint without header', async () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValueOnce(false) // skipChannel
      .mockReturnValueOnce(true); // isPublic
    const context = createMockContext({
      headers: {},
    });

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
  });

  it('rejects authenticated customer without header', async () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValueOnce(false) // skipChannel
      .mockReturnValueOnce(false); // isPublic
    const context = createMockContext({
      user: { type: 'customer' },
      headers: {},
    });

    const result = await guard.canActivate(context);

    expect(result).toBe(false);
  });

  it('resolves channel with valid key', async () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValueOnce(false) // skipChannel
      .mockReturnValueOnce(false); // isPublic
    channelService.resolveByApiKey.mockResolvedValue(mockChannel);
    const req: Record<string, unknown> = {
      user: { type: 'customer' },
      headers: { 'x-sales-channel-api-key': 'sc_pk_valid' },
    };
    const context = createMockContext(req);

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(req['salesChannel']).toEqual(mockChannel);
  });

  it('rejects with invalid key', async () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValueOnce(false) // skipChannel
      .mockReturnValueOnce(false); // isPublic
    channelService.resolveByApiKey.mockResolvedValue(null);
    const context = createMockContext({
      user: { type: 'customer' },
      headers: { 'x-sales-channel-api-key': 'sc_pk_invalid' },
    });

    const result = await guard.canActivate(context);

    expect(result).toBe(false);
  });

  it('passes when channel service is not injected', async () => {
    const moduleWithoutService = await Test.createTestingModule({
      providers: [SalesChannelGuard, Reflector],
    }).compile();

    const guardWithoutService = moduleWithoutService.get(SalesChannelGuard);
    const context = createMockContext({ headers: {} });

    const result = await guardWithoutService.canActivate(context);

    expect(result).toBe(true);
  });
});
