import { ScheduledJobStatus, ScheduledJobType } from "../../domain/enum/ScheduledJob";
import { IDatabaseService } from "../../domain/interfaces/infrastructure/externalServices/IDatabaseService";
import { IScheduledJobRepository } from "../../domain/interfaces/infrastructure/repositories/scheduledJobRepository";
import { ScheduledJobRecord } from "../../domain/types/infrastructure/repositories/analyticsRepository";

export class ScheduledJobRepository implements IScheduledJobRepository {
  constructor(private readonly db: IDatabaseService) {}

  async enqueueIfNonePending(
    jobType: ScheduledJobType,
    payload: Record<string, unknown>
  ): Promise<void> {
    await this.db.execute(
      "ENQUEUE_SCHEDULED_JOB_IF_MISSING",
      `
      INSERT INTO scheduled_jobs (job_type, payload, status, run_at)
      SELECT $1, $2::jsonb, $3, NOW()
      WHERE NOT EXISTS (
        SELECT 1 FROM scheduled_jobs
        WHERE job_type = $1 AND status IN ($3, $4)
      )
      `,
      [
        jobType,
        JSON.stringify(payload),
        ScheduledJobStatus.PENDING,
        ScheduledJobStatus.PROCESSING,
      ]
    );
  }

  async claimNextBatch(batchSize: number): Promise<ScheduledJobRecord[]> {
    return this.db.update<ScheduledJobRecord>(
      "CLAIM_SCHEDULED_JOBS_BATCH",
      `
      UPDATE scheduled_jobs
      SET status = $1,
          attempts = attempts + 1,
          updated_at = NOW()
      WHERE id IN (
        SELECT id
        FROM scheduled_jobs
        WHERE status = $2
          AND run_at <= NOW()
        ORDER BY run_at ASC
        LIMIT $3
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *
      `,
      [ScheduledJobStatus.PROCESSING, ScheduledJobStatus.PENDING, batchSize]
    );
  }

  async markStatus(
    id: number,
    status: ScheduledJobStatus,
    errorMessage?: string
  ): Promise<void> {
    await this.db.execute(
      "MARK_SCHEDULED_JOB_STATUS",
      `
      UPDATE scheduled_jobs
      SET status = $1,
          last_error = $2,
          updated_at = NOW()
      WHERE id = $3
      `,
      [status, errorMessage ?? null, id]
    );
  }

  async rescheduleRecurring(id: number, nextRunAt: Date): Promise<void> {
    await this.db.execute(
      "RESCHEDULE_RECURRING_JOB",
      `
      UPDATE scheduled_jobs
      SET status = $1,
          run_at = $2,
          last_error = NULL,
          updated_at = NOW()
      WHERE id = $3
      `,
      [ScheduledJobStatus.PENDING, nextRunAt, id]
    );
  }
}

