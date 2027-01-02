// Minimum app version for online play. Pure helpers, no storage.
//
// The numbers come from the function's environment so they can be changed without a code change:
//   supabase secrets set HEAPSTORM_MIN_APP_VERSION=1.1.0 HEAPSTORM_LATEST_APP_VERSION=1.1.0
// The browser game is always current: it is served fresh from the site, so only the apps are checked.

export const DEFAULT_MIN_APP_VERSION = '1.0.0';
export const UPDATE_REQUIRED = 'UPDATE_REQUIRED';
export const UPDATE_REQUIRED_MESSAGE = 'Update Heapstorm to keep playing online.';

export type Platform = 'web' | 'android' | 'ios';
export interface AppVersions { min: string; latest: string }
export interface ClientInfo { platform: Platform; version: string | null }

type Triple = [number, number, number];

/** "1.2.3", "v1.2", "1.2.3-beta+7" -> [1, 2, 3]. Anything else -> null. */
export function parseVersion(v: unknown): Triple | null {
  const m = /^\s*v?(\d{1,6})(?:\.(\d{1,6}))?(?:\.(\d{1,6}))?(?:[-+][0-9A-Za-z.+-]*)?\s*$/.exec(String(v ?? ''));
  if (!m) return null;
  return [Number(m[1]), Number(m[2] ?? 0), Number(m[3] ?? 0)];
}

/** Negative when a < b, 0 when equal, positive when a > b. Unreadable versions sort below every real one. */
export function compareVersions(a: unknown, b: unknown): number {
  const x = parseVersion(a), y = parseVersion(b);
  if (!x || !y) return (x ? 1 : 0) - (y ? 1 : 0);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

const clean = (v: unknown) => { const p = parseVersion(v); return p ? p.join('.') : null; };

/** Reads HEAPSTORM_MIN_APP_VERSION and HEAPSTORM_LATEST_APP_VERSION. Bad or missing values fall back safely. */
export function readAppVersions(env: (name: string) => string | undefined): AppVersions {
  const min = clean(env('HEAPSTORM_MIN_APP_VERSION')) ?? DEFAULT_MIN_APP_VERSION;
  const latest = clean(env('HEAPSTORM_LATEST_APP_VERSION')) ?? min;
  // latest can never be older than min, or no app could ever be current
  return { min, latest: compareVersions(latest, min) < 0 ? min : latest };
}

export function cleanPlatform(v: unknown): Platform | null {
  const s = String(v ?? '').trim().toLowerCase();
  if (s === 'web' || s === 'browser') return 'web';
  if (s === 'android') return 'android';
  if (s === 'ios' || s === 'iphone' || s === 'ipad') return 'ios';
  return null;
}

/**
 * Who is calling. Apps send app_version + platform in the body or query, or the x-heapstorm-version /
 * x-heapstorm-platform headers. A caller that names no platform and no version is the browser game.
 * A caller that sends a version but no platform is treated as an app.
 */
export function clientInfo(
  body: Record<string, unknown> | undefined,
  query: Record<string, string> | undefined,
  headers: Record<string, string> | undefined,
): ClientInfo {
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const v = body?.[k] ?? query?.[k] ?? headers?.[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
    }
    return undefined;
  };
  const rawVersion = pick('app_version', 'appVersion', 'x-heapstorm-version');
  const rawPlatform = pick('platform', 'x-heapstorm-platform');
  const platform = cleanPlatform(rawPlatform) ?? (rawVersion === undefined && rawPlatform === undefined ? 'web' : 'android');
  return { platform, version: rawVersion === undefined ? null : String(rawVersion).trim().slice(0, 40) };
}

/** True when this client has to update before it can play online. */
export function needsUpdate(client: ClientInfo, versions: AppVersions): boolean {
  if (client.platform === 'web') return false;
  if (!parseVersion(client.version)) return true;
  return compareVersions(client.version, versions.min) < 0;
}

/** The public config/health payload. */
export function configPayload(versions: AppVersions, client?: ClientInfo) {
  return {
    ok: true,
    service: 'heapstorm-api',
    min_app_version: versions.min,
    latest_app_version: versions.latest,
    ...(client ? {
      client: {
        platform: client.platform,
        app_version: client.version,
        update_required: needsUpdate(client, versions),
        update_available: client.platform !== 'web' && compareVersions(client.version, versions.latest) < 0,
      },
    } : {}),
  };
}
