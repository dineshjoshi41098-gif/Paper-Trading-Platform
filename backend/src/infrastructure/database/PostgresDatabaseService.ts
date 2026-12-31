import { Pool, PoolClient } from "pg";

import {
  IDatabaseClient,
  IDatabaseService,
  ILoggerService,
} from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";

class PgClientAdapter implements IDatabaseClient {
  constructor(
    private readonly client: PoolClient,
    private readonly logger: ILoggerService
  ) {}

  async select<T>(operationName: string, sql: string, params: unknown[] = []): Promise<T[]> {
    try {
      const res = await this.client.query(sql, params);
      return res.rows as T[];
    } catch (err: unknown) {
      this.logger.error(`DB select failed [${operationName}]`, {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  async insert<T>(operationName: string, sql: string, params: unknown[] = []): Promise<T[]> {
    try {
      const res = await this.client.query(sql, params);
      return res.rows as T[];
    } catch (err: unknown) {
      this.logger.error(`DB insert failed [${operationName}]`, {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  async update<T>(operationName: string, sql: string, params: unknown[] = []): Promise<T[]> {
    try {
      const res = await this.client.query(sql, params);
      return res.rows as T[];
    } catch (err: unknown) {
      this.logger.error(`DB update failed [${operationName}]`, {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  async execute(operationName: string, sql: string, params: unknown[] = []): Promise<number> {
    try {
      const res = await this.client.query(sql, params);
      return res.rowCount ?? 0;
    } catch (err: unknown) {
      this.logger.error(`DB execute failed [${operationName}]`, {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }
}

export class PostgresDatabaseService implements IDatabaseService {
  private readonly pool: Pool;

  constructor(
    connectionString: string,
    private readonly logger: ILoggerService
  ) {
    if (!connectionString) {
      throw new Error("DATABASE_URL environment variable is required");
    }
    this.pool = new Pool({ connectionString });
  }

  async select<T>(operationName: string, sql: string, params: unknown[] = []): Promise<T[]> {
    try {
      const res = await this.pool.query(sql, params);
      return res.rows as T[];
    } catch (err: unknown) {
      this.logger.error(`DB select failed [${operationName}]`, {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  async insert<T>(operationName: string, sql: string, params: unknown[] = []): Promise<T[]> {
    try {
      const res = await this.pool.query(sql, params);
      return res.rows as T[];
    } catch (err: unknown) {
      this.logger.error(`DB insert failed [${operationName}]`, {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  async update<T>(operationName: string, sql: string, params: unknown[] = []): Promise<T[]> {
    try {
      const res = await this.pool.query(sql, params);
      return res.rows as T[];
    } catch (err: unknown) {
      this.logger.error(`DB update failed [${operationName}]`, {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  async execute(operationName: string, sql: string, params: unknown[] = []): Promise<number> {
    try {
      const res = await this.pool.query(sql, params);
      return res.rowCount ?? 0;
    } catch (err: unknown) {
      this.logger.error(`DB execute failed [${operationName}]`, {
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  }

  async withTransaction<T>(fn: (tx: IDatabaseClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    const adapter = new PgClientAdapter(client, this.logger);
    try {
      await client.query("BEGIN");
      const result = await fn(adapter);
      await client.query("COMMIT");
      return result;
    } catch (err: unknown) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

