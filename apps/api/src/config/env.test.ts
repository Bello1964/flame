import { describe, expect, it } from 'vitest';
import { loadEnv, toAppConfig } from './env.js';

describe('loadEnv', () => {
  it('applies defaults when only DATABASE_URL is provided', () => {
    const env = loadEnv({ DATABASE_URL: 'postgresql://u:p@localhost:5433/db' });
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
  });

  it('rejects a missing DATABASE_URL', () => {
    expect(() => loadEnv({})).toThrow(/Invalid environment configuration/);
  });

  it('rejects a non-PostgreSQL DATABASE_URL', () => {
    expect(() => loadEnv({ DATABASE_URL: 'mysql://u:p@localhost/db' })).toThrow();
  });

  it('refuses to start in production without RESEND_API_KEY and EMAIL_FROM', () => {
    const base = { DATABASE_URL: 'postgresql://u:p@localhost:5433/db', NODE_ENV: 'production' };
    expect(() => loadEnv(base)).toThrow(/RESEND_API_KEY/);
    expect(() => loadEnv({ ...base, RESEND_API_KEY: 're_test' })).toThrow(/EMAIL_FROM/);
    expect(() => loadEnv({ ...base, RESEND_API_KEY: '', EMAIL_FROM: '' })).toThrow(
      /RESEND_API_KEY/,
    );
    const env = loadEnv({ ...base, RESEND_API_KEY: 're_test', EMAIL_FROM: 'Flame <a@b.example>' });
    expect(toAppConfig(env).email).toEqual({
      mode: 'resend',
      apiKey: 're_test',
      from: 'Flame <a@b.example>',
    });
  });

  it('takes an optional canonical public origin, which must match WEB_ORIGIN', () => {
    const db = { DATABASE_URL: 'postgresql://u:p@localhost:5433/db' };
    expect(toAppConfig(loadEnv({ ...db, PUBLIC_ORIGIN: '' })).publicOrigin).toBeNull();
    const env = loadEnv({
      ...db,
      PUBLIC_ORIGIN: 'https://flameops.app/',
      WEB_ORIGIN: 'https://flameops.app',
    });
    expect(toAppConfig(env).publicOrigin).toBe('https://flameops.app');
    expect(() =>
      loadEnv({ ...db, PUBLIC_ORIGIN: 'https://flameops.app', WEB_ORIGIN: 'https://x.example' }),
    ).toThrow(/WEB_ORIGIN/);
    expect(() =>
      loadEnv({ ...db, PUBLIC_ORIGIN: 'ftp://flameops.app', WEB_ORIGIN: 'ftp://flameops.app' }),
    ).toThrow(/PUBLIC_ORIGIN/);
  });

  it('refuses an https public origin in production without a trusted proxy (redirect loop)', () => {
    const prod = {
      DATABASE_URL: 'postgresql://u:p@localhost:5433/db',
      NODE_ENV: 'production',
      RESEND_API_KEY: 're_test',
      EMAIL_FROM: 'Flame <a@b.example>',
      PUBLIC_ORIGIN: 'https://flameops.app',
      WEB_ORIGIN: 'https://flameops.app',
    };
    expect(() => loadEnv(prod)).toThrow(/TRUST_PROXY/);
    expect(loadEnv({ ...prod, TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
  });

  it('uses the development mailbox without RESEND_API_KEY outside production', () => {
    const env = loadEnv({ DATABASE_URL: 'postgresql://u:p@localhost:5433/db', RESEND_API_KEY: '' });
    const config = toAppConfig(env);
    expect(config.email).toEqual({ mode: 'dev-mailbox' });
    expect(config.isDevelopment).toBe(true);
    expect(() =>
      loadEnv({ DATABASE_URL: 'postgresql://u:p@localhost:5433/db', RESEND_API_KEY: 're_x' }),
    ).toThrow(/EMAIL_FROM/);
  });

  it('takes an optional PostHog project key, and only one', () => {
    const db = { DATABASE_URL: 'postgresql://u:p@localhost:5433/db' };
    expect(toAppConfig(loadEnv(db)).posthogKey).toBeNull();
    expect(toAppConfig(loadEnv({ ...db, POSTHOG_KEY: ' ' })).posthogKey).toBeNull();
    const key = 'phc_abcdefghijklmnopqrstuvwxyz0123';
    expect(toAppConfig(loadEnv({ ...db, POSTHOG_KEY: ` ${key} ` })).posthogKey).toBe(key);
    // A personal API key (phx_) is secret and must never reach a browser; markup is refused.
    for (const bad of ['phx_abcdefghijklmnopqrstuvwxyz0123', 'phc_abc"><script>x</script>']) {
      expect(() => loadEnv({ ...db, POSTHOG_KEY: bad })).toThrow(/POSTHOG_KEY/);
    }
  });
});
