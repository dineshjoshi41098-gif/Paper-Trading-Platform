import { ScheduledJobStatus, ScheduledJobType } from "../../domain/enum/ScheduledJob";
import { ILoggerService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IScheduledJobRepository } from "../../domain/interfaces/infrastructure/repositories/scheduledJobRepository";
import {
  JOB_POLL_BATCH_SIZE,
  JOB_POLL_INTERVAL_MS,
} from "../../shared/constants/platformRates";

export interface IScheduledJobProcessor {
  execute(): Promise<void>;
}

export class ScheduledJobRunner {
  private timer: NodeJS.Timeout | null = null;
  private isTicking = false;

  constructor(
    private readonly jobRepo: IScheduledJobRepository,
    private readonly marketTickProcessor: IScheduledJobProcessor,
    private readonly logger: ILoggerService
  ) {}

  async start(): Promise<void> {
    await this.jobRepo.enqueueIfNonePending(ScheduledJobType.PROCESS_MARKET_TICK, {});
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.pollAndProcess();
    }, JOB_POLL_INTERVAL_MS);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async pollAndProcess(): Promise<void> {
    if (this.isTicking) return;
    this.isTicking = true;
    try {
      const jobs = await this.jobRepo.claimNextBatch(JOB_POLL_BATCH_SIZE);
      for (const job of jobs) {
        if (job.job_type === ScheduledJobType.PROCESS_MARKET_TICK) {
          try {
            await this.marketTickProcessor.execute();
            await this.jobRepo.rescheduleRecurring(
              job.id,
              new Date(Date.now() + JOB_POLL_INTERVAL_MS)
            );
          } catch (err: unknown) {
            await this.jobRepo.markStatus(
              job.id,
              ScheduledJobStatus.FAILED,
              err instanceof Error ? err.message : String(err)
            );
          }
        } else {
          await this.jobRepo.markStatus(job.id, ScheduledJobStatus.COMPLETED);
        }
      }
    } catch (err: unknown) {
      this.logger.error("ScheduledJobRunner poll failed", {
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      this.isTicking = false;
    }
  }
}

