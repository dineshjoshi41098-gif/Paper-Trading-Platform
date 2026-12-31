import { Express } from "express";

import { buildExpressApp } from "../../src/app";
import { runMigrations } from "../../src/infrastructure/database/migrate";
import { PostgresDatabaseService } from "../../src/infrastructure/database/PostgresDatabaseService";
import { ConsoleLoggerService } from "../../src/infrastructure/externalServices/ConsoleLoggerService";

export const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ||
  "postgresql://tradedesk:tradedesk_pass@localhost:5435/tradedesk_paper_test";

export interface TestAppHarness {
  app: Express;
  db: PostgresDatabaseService;
  seedDefaults: () => Promise<void>;
  cleanupTables: () => Promise<void>;
  teardown: () => Promise<void>;
}

export async function createTestAppHarness(): Promise<TestAppHarness> {
  const logger = new ConsoleLoggerService();
  const db = new PostgresDatabaseService(TEST_DB_URL, logger);
  await runMigrations(db, "up");

  const { app, composition } = buildExpressApp(db, logger);

  const cleanupTables = async (): Promise<void> => {
    // Foreign-key safe cleanup order: child/audit tables before parent tables
    await db.execute("CLEAN_ANALYTICS_EVENTS", "DELETE FROM analytics_events");
    await db.execute("CLEAN_DESK_MESSAGES", "DELETE FROM desk_messages");
    await db.execute("CLEAN_CLOSED_TRADES", "DELETE FROM closed_trades");
    await db.execute("CLEAN_POSITIONS", "DELETE FROM positions");
    await db.execute("CLEAN_ORDERS", "DELETE FROM orders");
    await db.execute("CLEAN_STRATEGIES", "DELETE FROM strategies");
    await db.execute("CLEAN_SESSIONS", "DELETE FROM sessions");
    await db.execute("CLEAN_USERS", "DELETE FROM users");
    await db.execute("CLEAN_SCHEDULED_JOBS", "DELETE FROM scheduled_jobs");
    await db.execute(
      "RESET_PRACTICE_MODE",
      "INSERT INTO app_settings (key, value) VALUES ('practice_mode', 'on') ON CONFLICT (key) DO UPDATE SET value = 'on'"
    );
  };

  const seedDefaults = async (): Promise<void> => {
    await composition.seeder.seed();
  };

  const teardown = async (): Promise<void> => {
    composition.jobRunner.stop();
    await db.close();
  };

  return { app, db, seedDefaults, cleanupTables, teardown };
}

