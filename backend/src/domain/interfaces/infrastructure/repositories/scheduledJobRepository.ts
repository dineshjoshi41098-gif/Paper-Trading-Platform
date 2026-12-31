import { ScheduledJobStatus, ScheduledJobType } from "../../../enum/ScheduledJob";
import { ScheduledJobRecord } from "../../../types/infrastructure/repositories/analyticsRepository";

export interface IScheduledJobRepository {
  enqueueIfNonePending(jobType: ScheduledJobType, payload: Record<string, unknown>): Promise<void>;
  claimNextBatch(batchSize: number): Promise<ScheduledJobRecord[]>;
  markStatus(id: number, status: ScheduledJobStatus, errorMessage?: string): Promise<void>;
  rescheduleRecurring(id: number, nextRunAt: Date): Promise<void>;
}

