export interface QueryResultRow {
  [column: string]: unknown;
}

export interface IDatabaseClient {
  select<T>(operationName: string, sql: string, params?: unknown[]): Promise<T[]>;
  insert<T>(operationName: string, sql: string, params?: unknown[]): Promise<T[]>;
  update<T>(operationName: string, sql: string, params?: unknown[]): Promise<T[]>;
  execute(operationName: string, sql: string, params?: unknown[]): Promise<number>;
}

export interface IDatabaseService extends IDatabaseClient {
  withTransaction<T>(fn: (tx: IDatabaseClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface ILoggerService {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
}

