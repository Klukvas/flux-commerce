import { SetMetadata } from '@nestjs/common';

export const SKIP_CHANNEL_KEY = 'skipChannel';
export const SkipChannel = () => SetMetadata(SKIP_CHANNEL_KEY, true);
