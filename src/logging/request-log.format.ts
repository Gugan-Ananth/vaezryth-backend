const DIVIDER = '--------------------------------------------------------------------------------';
const MAX_VALUE_LENGTH = 20_000;

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'newpassword',
  'currentpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'authorization',
  'secret',
  'apikey',
  'recoverycode',
  'cookie',
  'setcookie',
]);

export type RequestLogRecord = {
  at: Date;
  method: string;
  url: string;
  payload: unknown;
  statusCode: number;
  response: unknown;
};

export function formatRequestLog(record: RequestLogRecord): string {
  const lines = [
    DIVIDER,
    `Time: ${record.at.toISOString()}`,
    `Method: ${record.method.toUpperCase()}`,
    `URL: ${record.url}`,
    `Request payload: ${formatValue(redact(record.payload))}`,
    `Status: ${record.statusCode}`,
    `Response: ${formatValue(redact(record.response))}`,
    '',
  ];
  return `${lines.join('\n')}\n`;
}

export function redact(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value !== 'object' || value === null) return value;
  if (Buffer.isBuffer(value) || value instanceof Date) return value;
  if (seen.has(value)) return '[circular]';
  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => redact(item, seen));
  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    output[key] = isSensitiveKey(key) ? '[redacted]' : redact(nested, seen);
  }
  return output;
}

function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEYS.has(key.toLowerCase().replace(/[_-]/g, ''));
}

function formatValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return '(none)';
  if (Buffer.isBuffer(value)) return `(binary ${value.length} bytes)`;
  if (typeof value === 'string') return truncate(prettyJsonString(value));
  try {
    return truncate(JSON.stringify(value, null, 2));
  } catch {
    return '[unserializable]';
  }
}

function prettyJsonString(value: string): string {
  const trimmed = value.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return value;
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

function truncate(text: string): string {
  if (text.length <= MAX_VALUE_LENGTH) return text;
  return `${text.slice(0, MAX_VALUE_LENGTH)}\n...[truncated]`;
}
