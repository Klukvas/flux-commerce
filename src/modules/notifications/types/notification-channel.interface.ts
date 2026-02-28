export interface NotificationChannelAdapter {
  readonly channelType: string;

  send(params: {
    readonly to: string;
    readonly subject: string;
    readonly html: string;
    readonly from?: string;
  }): Promise<{ messageId: string; accepted: boolean }>;
}

export const NOTIFICATION_CHANNEL_ADAPTER = Symbol('NOTIFICATION_CHANNEL_ADAPTER');
