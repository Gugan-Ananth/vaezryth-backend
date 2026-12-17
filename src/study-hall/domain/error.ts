export class StudyError extends Error {
  constructor(
    readonly code: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
export function fail(code: string, details?: Record<string, unknown>): never {
  throw new StudyError(code, details);
}
export function checkVersion(current: number, expected: number) {
  if (current !== expected)
    fail('VERSION_CONFLICT', { currentVersion: current });
}
