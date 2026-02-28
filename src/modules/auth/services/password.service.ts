import { Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { AppConfigService } from '../../../common/config/config.service.js';

@Injectable()
export class PasswordService {
  private readonly rounds: number;

  constructor(config: AppConfigService) {
    this.rounds = config.get('BCRYPT_ROUNDS');
  }

  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.rounds);
  }

  async verify(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}
