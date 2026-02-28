export interface CreateEventData {
  readonly eventType: string;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly payload: Record<string, unknown>;
  readonly eventVersion?: number;
}

export interface WebhookPayloadEnvelope {
  readonly id: string;
  readonly type: string;
  readonly version: number;
  readonly occurredAt: string;
  readonly aggregate: {
    readonly type: string;
    readonly id: string;
  };
  readonly data: Record<string, unknown>;
}
