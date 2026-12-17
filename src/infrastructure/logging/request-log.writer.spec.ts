import { Logger } from '@nestjs/common';
import { appendFile } from 'node:fs/promises';
import { RequestLogWriter } from './request-log.writer.js';

vi.mock('node:fs/promises', () => ({
  mkdir: vi.fn().mockResolvedValue(undefined),
  appendFile: vi.fn().mockResolvedValue(undefined),
}));

const record = { at: new Date(), method: 'GET', route: '/', statusCode: 200 };

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('drains queued records at shutdown even after an earlier write fails', async () => {
  const error = vi
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => {});
  vi.mocked(appendFile).mockRejectedValueOnce(new Error('disk unavailable'));
  const writer = new RequestLogWriter('logs');
  writer.write(record);
  writer.write({ ...record, statusCode: 404 });
  await writer.onApplicationShutdown();
  expect(error).toHaveBeenCalledOnce();
  expect(appendFile).toHaveBeenCalledTimes(3);
  expect(vi.mocked(appendFile).mock.calls[2][0]).toMatch(/errors.log$/);
});

it('bounds pending work, warns once, and accepts requests after draining', async () => {
  const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  const writer = new RequestLogWriter('logs');
  for (let i = 0; i < 1030; i++) writer.write(record);
  await writer.flush();
  expect(warn).toHaveBeenCalledOnce();
  expect(appendFile).toHaveBeenCalledTimes(1024);
  writer.write(record);
  await writer.flush();
  expect(appendFile).toHaveBeenCalledTimes(1025);
});
