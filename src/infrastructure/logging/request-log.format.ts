export type RequestLogRecord = {
  at: Date;
  method: string;
  route: string;
  statusCode: number;
};

export function formatRequestLog(record: RequestLogRecord): string {
  return (
    JSON.stringify({
      time: record.at.toISOString(),
      method: record.method,
      route: record.route,
      status: record.statusCode,
    }) + '\n'
  );
}
