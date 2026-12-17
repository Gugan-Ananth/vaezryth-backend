import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  formatRequestLog,
  type RequestLogRecord,
} from './request-log.format.js';

export const LOG_DIRECTORY = Symbol('LOG_DIRECTORY');

@Injectable()
export class RequestLogWriter implements OnApplicationShutdown {
  private readonly logger = new Logger(RequestLogWriter.name);
  private pending = Promise.resolve();
  private queued = 0;
  private saturated = false;

  constructor(@Inject(LOG_DIRECTORY) private readonly directory: string) {}

  write(record: RequestLogRecord): void {
    // Bound memory use if the disk stalls. Warn once per saturation period.
    if (this.queued >= 1024) {
      if (!this.saturated) {
        this.logger.warn('Request log queue full. Dropping entries.');
        this.saturated = true;
      }
      return;
    }
    this.queued++;
    const line = formatRequestLog(record);
    this.pending = this.pending.then(async () => {
      try {
        await mkdir(this.directory, { recursive: true });
        await appendFile(join(this.directory, 'requests.log'), line);
        if (record.statusCode >= 400) {
          await appendFile(join(this.directory, 'errors.log'), line);
        }
      } catch (error) {
        this.logger.error('Could not write request log', error);
      } finally {
        this.queued--;
        this.saturated = false;
      }
    });
  }

  flush(): Promise<void> {
    return this.pending;
  }

  onApplicationShutdown(): Promise<void> {
    return this.flush();
  }
}
