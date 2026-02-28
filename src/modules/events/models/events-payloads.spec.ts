jest.mock('@nestjs/graphql', () => {
  const actual = jest.requireActual('@nestjs/graphql');
  if (!(globalThis as Record<string, unknown>).__events_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__events_resolveTypeFns = {};
  }
  return {
    ...actual,
    createUnionType: (config: {
      name: string;
      resolveType: (value: Record<string, unknown>) => unknown;
      types: () => unknown[];
    }) => {
      const fns = (globalThis as Record<string, unknown>).__events_resolveTypeFns as Record<
        string,
        (value: Record<string, unknown>) => unknown
      >;
      fns[config.name] = config.resolveType;
      return Symbol(config.name);
    },
  };
});

const resolveTypeFns = (() => {
  if (!(globalThis as Record<string, unknown>).__events_resolveTypeFns) {
    (globalThis as Record<string, unknown>).__events_resolveTypeFns = {};
  }
  return (globalThis as Record<string, unknown>).__events_resolveTypeFns as Record<
    string,
    (value: Record<string, unknown>) => unknown
  >;
})();

import './events-payloads.model';
import {
  WebhookSubscriptionSuccess,
  RotateSecretSuccess,
  DeleteWebhookSuccess,
} from './events-payloads.model';
import {
  GqlValidationError,
  GqlNotFoundError,
} from '../../../common/graphql/shared-payloads.model';

describe('Success classes', () => {
  it('should instantiate all success types', () => {
    expect(new WebhookSubscriptionSuccess()).toBeDefined();
    expect(new RotateSecretSuccess()).toBeDefined();
    expect(new DeleteWebhookSuccess()).toBeDefined();
  });
});

describe('resolveType functions', () => {
  // ── CreateWebhookSubscriptionPayload ────────────────────────

  it('CreateWebhookSubscriptionPayload resolves to WebhookSubscriptionSuccess when subscription present', () => {
    const resolveType = resolveTypeFns['CreateWebhookSubscriptionPayload'];
    expect(resolveType({ subscription: {} })).toBe(WebhookSubscriptionSuccess);
  });

  it('CreateWebhookSubscriptionPayload resolves to GqlValidationError when no subscription', () => {
    const resolveType = resolveTypeFns['CreateWebhookSubscriptionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  // ── UpdateWebhookSubscriptionPayload ────────────────────────

  it('UpdateWebhookSubscriptionPayload resolves to WebhookSubscriptionSuccess when subscription present', () => {
    const resolveType = resolveTypeFns['UpdateWebhookSubscriptionPayload'];
    expect(resolveType({ subscription: {} })).toBe(WebhookSubscriptionSuccess);
  });

  it('UpdateWebhookSubscriptionPayload resolves to GqlValidationError when fields present', () => {
    const resolveType = resolveTypeFns['UpdateWebhookSubscriptionPayload'];
    expect(resolveType({ fields: [] })).toBe(GqlValidationError);
  });

  it('UpdateWebhookSubscriptionPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['UpdateWebhookSubscriptionPayload'];
    expect(resolveType({ entity: 'WebhookSubscription' })).toBe(GqlNotFoundError);
  });

  // ── DeleteWebhookSubscriptionPayload ────────────────────────

  it('DeleteWebhookSubscriptionPayload resolves to DeleteWebhookSuccess when deleted present', () => {
    const resolveType = resolveTypeFns['DeleteWebhookSubscriptionPayload'];
    expect(resolveType({ deleted: true })).toBe(DeleteWebhookSuccess);
  });

  it('DeleteWebhookSubscriptionPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['DeleteWebhookSubscriptionPayload'];
    expect(resolveType({ entity: 'WebhookSubscription' })).toBe(GqlNotFoundError);
  });

  // ── RotateWebhookSecretPayload ──────────────────────────────

  it('RotateWebhookSecretPayload resolves to RotateSecretSuccess when secret present', () => {
    const resolveType = resolveTypeFns['RotateWebhookSecretPayload'];
    expect(resolveType({ secret: 'abc' })).toBe(RotateSecretSuccess);
  });

  it('RotateWebhookSecretPayload resolves to GqlNotFoundError for other values', () => {
    const resolveType = resolveTypeFns['RotateWebhookSecretPayload'];
    expect(resolveType({ entity: 'WebhookSubscription' })).toBe(GqlNotFoundError);
  });
});
