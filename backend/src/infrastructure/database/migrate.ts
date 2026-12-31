import "dotenv/config";
import fs from "fs";
import path from "path";

import { ConsoleLoggerService } from "../externalServices/ConsoleLoggerService";
import { PostgresDatabaseService } from "./PostgresDatabaseService";

const MIGRATIONS_DIR = path.resolve(__dirname, "../../../migrations");

async function ensureMigrationsTable(db: PostgresDatabaseService): Promise<void> {
  await db.execute(
    "ENSURE_SCHEMA_MIGRATIONS",
    `
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    `
  );
}

export async function runMigrations(
  db: PostgresDatabaseService,
  mode: "up" | "file" | "baseline",
  targetFile?: string
): Promise<void> {
  await ensureMigrationsTable(db);
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  if (mode === "baseline") {
    for (const file of files) {
      await db.execute(
        "BASELINE_MIGRATION",
        "INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING",
        [file]
      );
    }
    return;
  }

  if (mode === "file") {
    if (!targetFile) {
      throw new Error("Migration filename is required for migrate:file");
    }
    const fullPath = path.join(MIGRATIONS_DIR, targetFile);
    const sql = fs.readFileSync(fullPath, "utf-8");
    await db.execute(`MIGRATE_${targetFile}`, sql);
    await db.execute(
      "RECORD_MIGRATION",
      "INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING",
      [targetFile]
    );
    return;
  }

  const appliedRows = await db.select<{ filename: string }>(
    "FETCH_APPLIED_MIGRATIONS",
    "SELECT filename FROM schema_migrations"
  );
  const applied = new Set(appliedRows.map((r) => r.filename));

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf-8");
    await db.execute(`MIGRATE_${file}`, sql);
    await db.execute(
      "RECORD_MIGRATION",
      "INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING",
      [file]
    );
  }
}

async function main(): Promise<void> {
  const modeArg = (process.argv[2] ?? "up") as "up" | "file" | "baseline";
  const fileArg = process.argv[3];
  const logger = new ConsoleLoggerService();
  const dbUrl =
    process.env.DATABASE_URL ??
    "postgresql://tradedesk:tradedesk_pass@localhost:5435/tradedesk_paper";
  const db = new PostgresDatabaseService(dbUrl, logger);
  try {
    await runMigrations(db, modeArg, fileArg);
    logger.info("Migrations completed", { mode: modeArg });
  } finally {
    await db.close();
  }
}

if (require.main === module) {
  main().catch((err: unknown) => {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}

