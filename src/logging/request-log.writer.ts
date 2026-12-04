import { Logger } from '@nestjs/common';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const logger = new Logger('RequestLog');

export const REQUEST_LOG_FILE = 'requests.log';
export const ERROR_LOG_FILE = 'errors.log';

let chain: Promise<void> = Promise.resolve();

export function requestLogPaths(directory: string): {
  requests: string;
  errors: string;
} {
  return {
    requests: join(directory, REQUEST_LOG_FILE),
    errors: join(directory, ERROR_LOG_FILE),
  };
}

export function enqueueLogWrite(filePath: string, contents: string): void {
  chain = chain
    .then(async () => {
      await mkdir(dirname(filePath), { recursive: true });
      await appendFile(filePath, contents, 'utf8');
    })
    .catch((error: unknown) => {
      const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
      logger.error(`Could not write ${filePath}`, detail);
    });
}

export function flushRequestLogs(): Promise<void> {
  return chain;
}
