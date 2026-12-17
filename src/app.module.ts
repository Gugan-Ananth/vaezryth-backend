import { StudyHallModule } from './study-hall/study-hall.module.js';
import { Module } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { requestValidationPipe } from './http/request-validation.pipe.js';
import { DatabaseModule } from './infrastructure/database/database.module.js';
import { LoggingModule } from './infrastructure/logging/logging.module.js';
import { observe } from './infrastructure/observe.js';
import { RootModule } from './root/root.module.js';

@Module({
  imports: [
    DatabaseModule,
    LoggingModule,
    observe,
    RootModule,
    StudyHallModule,
  ],
  providers: [{ provide: APP_PIPE, useValue: requestValidationPipe }],
})
export class AppModule {}
