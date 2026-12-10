import { z } from 'zod';
import { POSTHOG_KEY_PATTERN } from '@flame/shared';

/** An optional setting; an empty value (as in .env.example) counts as not set. */
const optionalSetting = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z.string().trim().optional(),
);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    WEB_ORIGIN: z.url().default('http://localhost:5173'),
    /**
     * The site's one public address, e.g. https://flameops.app. When set, requests for any
     * other host (www, *.herokuapp.com) or over plain HTTP are redirected to it, and
     * robots.txt and sitemap.xml advertise it. Leave unset locally: nothing is redirected and
     * robots.txt asks crawlers to stay away.
     */
    PUBLIC_ORIGIN: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
      z.url({ protocol: /^https?$/ }).optional(),
    ),
    /** Number of reverse-proxy hops to trust for client IPs (Heroku: 1). */
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    SESSION_IDLE_MINUTES: z.coerce.number().int().positive().default(60),
    SESSION_ABSOLUTE_HOURS: z.coerce.number().int().positive().default(12),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    LOGIN_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
    /** Failed sign-ins per account from one IP. */
    LOGIN_ACCOUNT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
    /** Failed sign-ins per account from all IPs combined. */
    LOGIN_ACCOUNT_GLOBAL_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
    /** Resend API key. Required in production; without it, development uses the dev mailbox. */
    RESEND_API_KEY: optionalSetting,
    /** Sender address, e.g. "Flame <invitations@your-verified-domain>". Required with Resend. */
    EMAIL_FROM: optionalSetting,
    /**
     * Where new contact-form enquiries are announced (the product owner's address). Kept
     * in configuration, never in code. Without it enquiries are stored but nobody is told.
     */
    ENQUIRY_NOTIFY_EMAIL: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
      z.string().trim().toLowerCase().pipe(z.email()).optional(),
    ),
    /**
     * PostHog project API key (phc_…). Product analytics on the public pages is off until
     * it is set (§7.5). Public by design: it is sent to every browser.
     */
    POSTHOG_KEY: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
      z
        .string()
        .trim()
        .regex(POSTHOG_KEY_PATTERN, 'must be a PostHog project API key (phc_…)')
        .optional(),
    ),
  })
  .superRefine((env, ctx) => {
    // With redirects on, every browser is on PUBLIC_ORIGIN, so the CSRF check and email links
    // must use the same origin or every form submission would be rejected.
    if (env.PUBLIC_ORIGIN && new URL(env.PUBLIC_ORIGIN).origin !== new URL(env.WEB_ORIGIN).origin) {
      ctx.addIssue({
        code: 'custom',
        path: ['WEB_ORIGIN'],
        message: 'must be the same origin as PUBLIC_ORIGIN when PUBLIC_ORIGIN is set',
      });
    }
    // Behind a TLS-terminating proxy (Heroku) without TRUST_PROXY, every request looks like
    // plain HTTP, so the HTTPS redirect would send each page to itself forever.
    if (
      env.NODE_ENV === 'production' &&
      env.PUBLIC_ORIGIN?.startsWith('https:') &&
      env.TRUST_PROXY === 0
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['TRUST_PROXY'],
        message: 'must be at least 1 in production when PUBLIC_ORIGIN is https (Heroku: 1)',
      });
    }
    if (env.NODE_ENV === 'production' && !env.RESEND_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'is required in production',
      });
    }
    if ((env.NODE_ENV === 'production' || env.RESEND_API_KEY) && !env.EMAIL_FROM) {
      ctx.addIssue({
        code: 'custom',
        path: ['EMAIL_FROM'],
        message: 'is required in production and whenever RESEND_API_KEY is set',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Parses and validates environment variables. Throws with a readable message on failure. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

/** Runtime settings the Express app needs, derived from the environment. */
/**
 * How emails leave the outbox (ARCHITECTURAL_WORKFLOW.md §7.2):
 * - resend: delivered through Resend (required in production).
 * - dev-mailbox: development without RESEND_API_KEY; emails stay in the outbox, links
 *   included, and are shown at GET /api/v1/dev/mailbox.
 */
export type EmailConfig =
  { mode: 'resend'; apiKey: string; from: string } | { mode: 'dev-mailbox' };

export interface AppConfig {
  isProduction: boolean;
  /** NODE_ENV=development: enables development-only routes such as GET /dev/mailbox. */
  isDevelopment: boolean;
  webOrigin: string;
  /** The canonical public origin (no trailing slash), or null when not set. */
  publicOrigin: string | null;
  trustProxy: number;
  session: {
    cookieName: string;
    secureCookie: boolean;
    idleTimeoutMs: number;
    absoluteTimeoutMs: number;
  };
  loginRateLimit: {
    windowMs: number;
    /** Failed sign-ins allowed per client IP per window. */
    maxPerIp: number;
    /** Failed sign-ins allowed per account (email) from one IP per window. */
    maxPerAccountIp: number;
    /** Failed sign-ins allowed per account (email) from all IPs combined per window. */
    maxPerAccount: number;
  };
  email: EmailConfig;
  enquiries: {
    /** Address told about each new enquiry; null when not configured. */
    notifyEmail: string | null;
    /** Contact-form limits: per client IP, and per sender address (receipts sent). */
    rateLimit: { windowMs: number; maxPerIp: number; maxPerEmail: number };
    /** Receipts to senders per rolling hour, all addresses together. */
    maxReceiptsPerHour: number;
  };
  /** PostHog project key, or null: analytics off. */
  posthogKey: string | null;
}

export function toAppConfig(env: Env): AppConfig {
  const isProduction = env.NODE_ENV === 'production';
  return {
    isProduction,
    isDevelopment: env.NODE_ENV === 'development',
    webOrigin: new URL(env.WEB_ORIGIN).origin,
    publicOrigin: env.PUBLIC_ORIGIN ? new URL(env.PUBLIC_ORIGIN).origin : null,
    trustProxy: env.TRUST_PROXY,
    session: {
      // __Host- prefix requires Secure, Path=/ and no Domain — only usable over HTTPS.
      cookieName: isProduction ? '__Host-flame_sid' : 'flame_sid',
      secureCookie: isProduction,
      idleTimeoutMs: env.SESSION_IDLE_MINUTES * 60_000,
      absoluteTimeoutMs: env.SESSION_ABSOLUTE_HOURS * 3_600_000,
    },
    loginRateLimit: {
      windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MINUTES * 60_000,
      maxPerIp: env.LOGIN_RATE_LIMIT_MAX,
      maxPerAccountIp: env.LOGIN_ACCOUNT_RATE_LIMIT_MAX,
      maxPerAccount: env.LOGIN_ACCOUNT_GLOBAL_RATE_LIMIT_MAX,
    },
    email:
      env.RESEND_API_KEY && env.EMAIL_FROM
        ? { mode: 'resend', apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM }
        : { mode: 'dev-mailbox' },
    enquiries: {
      notifyEmail: env.ENQUIRY_NOTIFY_EMAIL ?? null,
      rateLimit: { windowMs: 3_600_000, maxPerIp: 5, maxPerEmail: 3 },
      maxReceiptsPerHour: 50,
    },
    posthogKey: env.POSTHOG_KEY ?? null,
  };
}
