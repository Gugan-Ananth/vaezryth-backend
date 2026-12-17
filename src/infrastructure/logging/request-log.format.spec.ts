import { formatRequestLog } from './request-log.format.js';

it('writes one JSON line containing only request metadata', () => {
  const at = new Date('2026-12-04T18:04:11.123Z');
  const record = {
    at,
    method: 'POST',
    route: '/tasks/:id',
    statusCode: 201,
    body: 'private',
  };
  const line = formatRequestLog(record);
  expect(line.split('\n')).toHaveLength(2);
  expect(JSON.parse(line)).toEqual({
    time: at.toISOString(),
    method: 'POST',
    route: '/tasks/:id',
    status: 201,
  });
});
