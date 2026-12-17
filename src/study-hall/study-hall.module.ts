import { Module } from '@nestjs/common';
import { StudyStore } from './application/study.store.js';
import { PostgresStudyStore } from './persistence/postgres-study.store.js';
import { SessionGuard } from './http/session.js';
import { WorkController } from './http/work.controller.js';
import { WorkService } from './application/work.service.js';
import { AccountController } from './http/account.controller.js';
import { AccountService } from './application/account.service.js';
import { SyncController } from './http/sync.controller.js';
import { SyncService } from './application/sync.service.js';
@Module({
  controllers: [WorkController, AccountController, SyncController],
  providers: [
    { provide: StudyStore, useClass: PostgresStudyStore },
    SessionGuard,
    WorkService,
    AccountService,
    SyncService,
  ],
})
export class StudyHallModule {}
