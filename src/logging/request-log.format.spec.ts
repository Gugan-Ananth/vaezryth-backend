import { formatRequestLog, redact } from './request-log.format.js';

describe('formatRequestLog', () => {
  const at = new Date('2026-12-04T18:04:11.123Z');

  it('prints the URL, payload, status, and response with a gap after the entry', () => {
    const entry = formatRequestLog({
      at,
      method: 'post',
      url: '/tasks?day=2026-12-04',
      payload: { title: 'algorithms' },
      statusCode: 201,
      response: { id: 'task-1', focusedMinutes: 40 },
    });

    expect(entry).toBe(
      [
        '--------------------------------------------------------------------------------',
        'Time: 2026-12-04T18:04:11.123Z',
        'Method: POST',
        'URL: /tasks?day=2026-12-04',
        'Request payload: {',
        '  "title": "algorithms"',
        '}',
        'Status: 201',
        'Response: {',
        '  "id": "task-1",',
        '  "focusedMinutes": 40',
        '}',
        '',
        '',
      ].join('\n'),
    );
  });

  it('leaves a blank line between two entries', () => {
    const first = formatRequestLog({
      at,
      method: 'get',
      url: '/ok',
      payload: undefined,
      statusCode: 200,
      response: 'Hello World!',
    });
    const second = formatRequestLog({
      at,
      method: 'get',
      url: '/again',
      payload: undefined,
      statusCode: 200,
      response: 'Hello World!',
    });

    expect(`${first}${second}`).toContain('Hello World!\n\n--------------------------------------------------------------------------------');
    expect(first).toContain('Request payload:\n(none)');
  });

  it('hides secrets in the payload and the response', () => {
    const redacted = redact({
      email: 'guest@example.com',
      password: 'correct horse',
      nested: { refresh_token: 'abc', title: 'algorithms' },
    });

    expect(redacted).toEqual({
      email: 'guest@example.com',
      password: '[redacted]',
      nested: { refresh_token: '[redacted]', title: 'algorithms' },
    });
  });
});
