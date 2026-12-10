import type { Logger } from 'pino';
import { withSystemScope } from '../../lib/db-scope.js';
import type { EnquiriesService } from './enquiries.service.js';

const DAY_MS = 24 * 3_600_000;
/** The first run waits a little after start-up, so it never slows a deploy. */
const FIRST_RUN_DELAY_MS = 60_000;

/**
 * Deletes enquiries past their retention period (ARCHITECTURAL_WORKFLOW.md §7.4), once
 * shortly after start-up and then daily, inside the API process. Safe with several API
 * instances: each deletes only rows that are due, so running twice deletes nothing twice.
 * A failed run is logged and tried again the next day.
 */
export class EnquiryRetentionJob {
  private timer: NodeJS.Timeout | null = null;
  private current: Promise<unknown> | null = null;
  private stopped = true;

  constructor(
    private readonly enquiries: EnquiriesService,
    private readonly logger: Logger,
    private readonly intervalMs = DAY_MS,
  ) {}

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.schedule(FIRST_RUN_DELAY_MS);
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    await this.current;
  }

  /** One run; returns how many enquiries were deleted. */
  runOnce(now: Date = new Date()): Promise<number> {
    return withSystemScope('enquiry-retention', () => this.enquiries.purgeExpired(now));
  }

  private schedule(delayMs: number): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.current = this.runOnce()
        .then((deleted) => {
          if (deleted > 0) this.logger.info({ deleted }, 'Deleted enquiries past retention');
        })
        .catch((err: unknown) => {
          this.logger.error({ err }, 'Enquiry retention run failed');
        })
        .finally(() => {
          this.current = null;
          this.schedule(this.intervalMs);
        });
    }, delayMs);
    this.timer.unref();
  }
}
