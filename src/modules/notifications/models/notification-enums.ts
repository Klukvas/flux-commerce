import { registerEnumType } from '@nestjs/graphql';
import {
  NotificationChannel,
  NotificationMessageStatus,
  NotificationLogEvent,
} from '@prisma/client';

registerEnumType(NotificationChannel, { name: 'NotificationChannel' });
registerEnumType(NotificationMessageStatus, { name: 'NotificationMessageStatus' });
registerEnumType(NotificationLogEvent, { name: 'NotificationLogEvent' });

export { NotificationChannel, NotificationMessageStatus, NotificationLogEvent };
