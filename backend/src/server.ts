import "dotenv/config";

import { buildExpressApp } from "./app";
import { runMigrations } from "./infrastructure/database/migrate";
import { PostgresDatabaseService } from "./infrastructure/database/PostgresDatabaseService";
import { ConsoleLoggerService } from "./infrastructure/externalServices/ConsoleLoggerService";

async function bootstrap(): Promise<void> {
  const logger = new ConsoleLoggerService();
  const dbUrl =
    process.env.DATABASE_URL ??
    "postgresql://tradedesk:tradedesk_pass@localhost:5435/tradedesk_paper";
  const port = Number(process.env.PORT ?? 8000);

  const db = new PostgresDatabaseService(dbUrl, logger);
  await runMigrations(db, "up");

  const { app, composition } = buildExpressApp(db, logger);
  await composition.seeder.seed();
  await composition.jobRunner.start();

  const server = app.listen(port, () => {
    logger.info("TradeDesk Paper backend listening", { port });
  });

  const shutdown = async (): Promise<void> => {
    composition.jobRunner.stop();
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => {
    void shutdown();
  });
  process.on("SIGTERM", () => {
    void shutdown();
  });
}

bootstrap().catch((err: unknown) => {
  process.stderr.write(`Fatal startup error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});

