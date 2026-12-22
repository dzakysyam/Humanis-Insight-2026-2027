import { afterEach, describe, expect, it } from 'vitest';
import {
  resolveAppEnvironment,
  resolveLauncherRegistry,
} from '../src/lib/server/app-launcher';

const ENV_KEYS = [
  'APP_ENV',
  'SENTRA_APP_URL',
  'TRACER_APP_URL',
  'TRACER_STUDY_PUBLIC_URL',
  'EPOINT_APP_URL',
  'RIASEC_APP_URL',
  'PRESTA_APP_URL',
  'PRESTA_PUBLIC_URL',
  'ERAPORT_APP_URL',
] as const;

const originalEnv = new Map<string, string | undefined>(
  ENV_KEYS.map((key) => [key, process.env[key]]),
);

afterEach(() => {
  for (const key of ENV_KEYS) {
    const previous = originalEnv.get(key);
    if (previous === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = previous;
    }
  }
});

describe('resolveLauncherRegistry', () => {
  it('mengarahkan SENTRA dan Tracer Study ke localhost serta memblokir domain produksi di development', () => {
    process.env.APP_ENV = 'development';
    delete process.env.SENTRA_APP_URL;
    delete process.env.TRACER_APP_URL;
    delete process.env.TRACER_STUDY_PUBLIC_URL;
    process.env.EPOINT_APP_URL = 'https://epoint.smktiaranusa.sch.id';
    process.env.RIASEC_APP_URL = 'https://riasec.smktiaranusa.sch.id';
    process.env.PRESTA_APP_URL = 'https://presta.smktiaranusa.sch.id';
    delete process.env.ERAPORT_APP_URL;

    expect(resolveAppEnvironment()).toBe('development');
    const registry = resolveLauncherRegistry();

    expect(registry.TATA_USAHA.targetUrl).toBe('http://localhost:3100/api/auth/login?returnTo=%2Fdashboard');
    expect(registry.TATA_USAHA.isActive).toBe(true);
    expect(registry.ALUMNI.targetUrl).toBe('http://localhost:3200/api/v1/auth/login?returnTo=%2F');
    expect(registry.ALUMNI.isActive).toBe(true);

    // Domain produksi yang diisi eksplisit tetap diblokir di development.
    expect(registry.EPOINT.targetUrl).toBeNull();
    expect(registry.EPOINT.isActive).toBe(false);
    expect(registry.RIASEC.targetUrl).toBeNull();
    expect(registry.PRESTA.targetUrl).toBeNull();
    expect(registry.ERAPORT.targetUrl).toBeNull();
  });

  it('mengizinkan URL localhost kustom untuk aplikasi pilot pada development', () => {
    process.env.APP_ENV = 'development';
    process.env.EPOINT_APP_URL = 'http://localhost:3202';

    const registry = resolveLauncherRegistry();
    expect(registry.EPOINT.targetUrl).toBe('http://localhost:3202/api/auth/login?returnTo=%2F');
    expect(registry.EPOINT.isActive).toBe(true);
  });

  it('mengizinkan domain resmi sekolah saat APP_ENV=production tanpa fallback localhost', () => {
    process.env.APP_ENV = 'production';
    delete process.env.SENTRA_APP_URL;
    process.env.EPOINT_APP_URL = 'https://epoint.smktiaranusa.sch.id';

    const registry = resolveLauncherRegistry();
    expect(registry.TATA_USAHA.targetUrl).toBe(
      'https://sentra-tu-smktn.vercel.app/api/auth/login?returnTo=%2Fdashboard',
    );
    expect(registry.TATA_USAHA.targetUrl).not.toContain('localhost');
    expect(registry.TATA_USAHA.targetUrl?.startsWith('https://')).toBe(true);
    expect(registry.EPOINT.targetUrl).toBe('https://epoint.smktiaranusa.sch.id/api/auth/login?returnTo=%2F');
    expect(registry.EPOINT.isActive).toBe(true);
  });
});
