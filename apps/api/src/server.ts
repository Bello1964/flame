import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { loadEnv, toAppConfig } from './config/env.js';
import { assertRestrictedAppRole } from './lib/db-roles.js';
import { createLogger } from './lib/logger.js';
import { createPrismaClient } from './lib/prisma.js';
import { EmailWorker } from './modules/email/email-worker.js';
import { createEmailSender } from './modules/email/senders.js';
import { EnquiriesService } from './modules/enquiries/enquiries.service.js';
import { EnquiryRetentionJob } from './modules/enquiries/retention-job.js';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);
const prisma = createPrismaClient(env.DATABASE_URL);

const config = toAppConfig(env);

// The API must connect as a restricted flame_app login, never as the schema owner.
try {
  await assertRestrictedAppRole(prisma, logger, config.isProduction);
} catch (err) {
  logger.fatal({ err }, 'Database role check failed');
  if (config.isProduction) process.exit(1);
}

// Production serves the built web app from this origin (apps/api/dist → apps/web/dist).
const webAppDir = fileURLToPath(new URL('../../web/dist', import.meta.url));
const serveWebApp = config.isProduction && existsSync(`${webAppDir}/index.html`);
if (config.isProduction && !serveWebApp) {
  logger.warn({ webAppDir }, 'Web app build not found: serving the API only');
}

const enquiries = new EnquiriesService(prisma, {
  notifyEmail: config.enquiries.notifyEmail,
  webOrigin: config.webOrigin,
  maxReceiptsPerHour: config.enquiries.maxReceiptsPerHour,
});
if (!config.enquiries.notifyEmail) {
  logger.warn(
    'ENQUIRY_NOTIFY_EMAIL is not set: contact-form enquiries are stored, nobody is emailed',
  );
}

const app = createApp({
  logger,
  prisma,
  config,
  enquiries,
  ...(serveWebApp ? { webAppDir } : {}),
});

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'API listening');
});

// Delivers the email outbox (Resend, or the development mailbox without RESEND_API_KEY).
if (config.email.mode === 'dev-mailbox') {
  logger.warn('RESEND_API_KEY is not set: emails stay in the outbox; see GET /api/v1/dev/mailbox');
}
const emailWorker = new EmailWorker(prisma, createEmailSender(config.email), logger);
emailWorker.start();

// Deletes contact-form enquiries 24 months after they were received.
const enquiryRetention = new EnquiryRetentionJob(enquiries, logger);
enquiryRetention.start();

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down');
  server.close();
  await emailWorker.stop();
  await enquiryRetention.stop();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
