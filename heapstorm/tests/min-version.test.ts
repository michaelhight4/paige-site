// Run: deno test -A heapstorm/tests/min-version.test.ts
import { assert, assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { handle, HttpError, type Room, type Store } from '../../supabase/functions/heapstorm-api/rooms.ts';
import {
  clientInfo, compareVersions, configPayload, DEFAULT_MIN_APP_VERSION, needsUpdate, parseVersion, readAppVersions, UPDATE_REQUIRED,
  type AppVersions,
} from '../../supabase/functions/heapstorm-api/version.ts';

function memoryStore(versions?: AppVersions): Store {
  const rooms = new Map<string, Room>();
  return {
    async load(code) { const r = rooms.get(code); return r ? structuredClone(r) : null; },
    async exists(code) { return rooms.has(code); },
    async save(room) { rooms.set(room.code, structuredClone(room)); return true; },
    async leaderboard() { return null; },
    async saveLeaderboard() {},
    async listLobbyCodes() { return [...rooms.keys()]; },
    ...(versions ? { appVersions: () => versions } : {}),
  };
}

async function updateRequired(p: Promise<unknown>): Promise<HttpError> {
  const e = await assertRejects(() => p, HttpError) as HttpError;
  assertEquals(e.status, 426);
  assertEquals(e.code, UPDATE_REQUIRED);
  return e;
}

Deno.test('versions compare by number, not as text', () => {
  assertEquals(parseVersion('1.1.0'), [1, 1, 0]);
  assertEquals(parseVersion('v2'), [2, 0, 0]);
  assertEquals(parseVersion('1.10.3-beta+4'), [1, 10, 3]);
  assertEquals(parseVersion('banana'), null);
  assertEquals(parseVersion(''), null);
  assert(compareVersions('1.10.0', '1.9.9') > 0);
  assert(compareVersions('1.0.2', '1.1.0') < 0);
  assertEquals(compareVersions('1.1', '1.1.0'), 0);
  assert(compareVersions('junk', '0.0.1') < 0);
});

Deno.test('settings come from the environment with safe fallbacks', () => {
  assertEquals(readAppVersions(() => undefined), { min: DEFAULT_MIN_APP_VERSION, latest: DEFAULT_MIN_APP_VERSION });
  const env: Record<string, string> = { HEAPSTORM_MIN_APP_VERSION: '1.2.0', HEAPSTORM_LATEST_APP_VERSION: '1.3.1' };
  assertEquals(readAppVersions(n => env[n]), { min: '1.2.0', latest: '1.3.1' });
  // a typo falls back to the default instead of locking everyone out
  assertEquals(readAppVersions(n => ({ HEAPSTORM_MIN_APP_VERSION: 'one point two' } as Record<string, string>)[n]).min, DEFAULT_MIN_APP_VERSION);
  // latest never drops below min
  assertEquals(readAppVersions(n => ({ HEAPSTORM_MIN_APP_VERSION: '1.4.0', HEAPSTORM_LATEST_APP_VERSION: '1.2.0' } as Record<string, string>)[n]), { min: '1.4.0', latest: '1.4.0' });
});

Deno.test('who is calling: browser by default, apps by version or platform', () => {
  assertEquals(clientInfo({}, {}, {}), { platform: 'web', version: null });
  assertEquals(clientInfo({ platform: 'web', app_version: '0.0.1' }, {}, {}).platform, 'web');
  assertEquals(clientInfo({ app_version: '1.1.0' }, {}, {}), { platform: 'android', version: '1.1.0' });
  assertEquals(clientInfo({}, { platform: 'iOS', app_version: '1.2.0' }, {}), { platform: 'ios', version: '1.2.0' });
  assertEquals(clientInfo({}, {}, { 'x-heapstorm-platform': 'android', 'x-heapstorm-version': '1.0.2' }), { platform: 'android', version: '1.0.2' });
  const v = { min: '1.1.0', latest: '1.2.0' };
  assert(!needsUpdate({ platform: 'web', version: null }, v));
  assert(!needsUpdate({ platform: 'web', version: '0.1' }, v));
  assert(needsUpdate({ platform: 'android', version: null }, v));
  assert(needsUpdate({ platform: 'android', version: '1.0.9' }, v));
  assert(!needsUpdate({ platform: 'android', version: '1.1.0' }, v));
  assert(!needsUpdate({ platform: 'ios', version: '1.3.0' }, v));
});

Deno.test('config endpoint reports min and latest and what this client should do', async () => {
  const store = memoryStore({ min: '1.1.0', latest: '1.2.0' });
  const plain = await handle(store, { method: 'GET', path: '/config', query: {}, body: {} }) as ReturnType<typeof configPayload>;
  assertEquals(plain.min_app_version, '1.1.0');
  assertEquals(plain.latest_app_version, '1.2.0');
  assertEquals(plain.client?.platform, 'web');
  assertEquals(plain.client?.update_required, false);

  const old = await handle(store, { method: 'GET', path: '/config', query: { platform: 'android', app_version: '1.0.2' }, body: {} }) as ReturnType<typeof configPayload>;
  assertEquals(old.client?.update_required, true);
  const behind = await handle(store, { method: 'GET', path: '/health', query: {}, body: {}, headers: { 'x-heapstorm-platform': 'android', 'x-heapstorm-version': '1.1.0' } }) as ReturnType<typeof configPayload>;
  assertEquals(behind.client?.update_required, false);
  assertEquals(behind.client?.update_available, true);

  const fallback = await handle(memoryStore(), { method: 'GET', path: '/config', query: {}, body: {} }) as ReturnType<typeof configPayload>;
  assertEquals(fallback.min_app_version, DEFAULT_MIN_APP_VERSION);
});

Deno.test('an old app cannot create, browse or join rooms; a current app and the browser can', async () => {
  const store = memoryStore({ min: '1.1.0', latest: '1.1.0' });
  const oldApp = { platform: 'android', app_version: '1.0.2' };

  const e = await updateRequired(handle(store, { method: 'POST', path: '/rooms', query: {}, body: { name: 'Old', clientId: 'client-old-0001', ...oldApp } }));
  assertEquals(e.detail?.min_app_version, '1.1.0');
  await updateRequired(handle(store, { method: 'POST', path: '/rooms', query: {}, body: { name: 'NoVersion', clientId: 'client-old-0002', platform: 'android' } }));

  // browser host: no version needed
  const web = await handle(store, { method: 'POST', path: '/rooms', query: {}, body: { name: 'Web', clientId: 'client-web-0001' } }) as { code: string };
  assertEquals(web.code.length, 5);

  await updateRequired(handle(store, { method: 'POST', path: '/rooms/' + web.code + '/join', query: {}, body: { name: 'Old', clientId: 'client-old-0003', ...oldApp } }));
  await updateRequired(handle(store, { method: 'GET', path: '/rooms/public', query: oldApp, body: {} }));
  await updateRequired(handle(store, { method: 'GET', path: '/rooms/public', query: {}, body: {}, headers: { 'x-heapstorm-platform': 'ios', 'x-heapstorm-version': '1.0.0' } }));

  const joined = await handle(store, { method: 'POST', path: '/rooms/' + web.code + '/join', query: {}, body: { name: 'New', clientId: 'client-new-0001', platform: 'android', app_version: '1.1.0' } }) as { token: string };
  assert(joined.token);
  const lobbies = await handle(store, { method: 'GET', path: '/rooms/public', query: { platform: 'android', app_version: '1.1.3' }, body: {} }) as { lobbies?: unknown[] } | unknown[];
  assert(lobbies);
  await handle(store, { method: 'GET', path: '/rooms/public', query: {}, body: {} });
});

Deno.test('raising the minimum locks out the version that was fine a moment ago', async () => {
  let versions: AppVersions = { min: '1.1.0', latest: '1.1.0' };
  const store: Store = { ...memoryStore(), appVersions: () => versions };
  const body = { name: 'A', clientId: 'client-app-0001', platform: 'android', app_version: '1.1.0' };
  await handle(store, { method: 'POST', path: '/rooms', query: {}, body });
  versions = { min: '1.2.0', latest: '1.2.0' };
  const e = await updateRequired(handle(store, { method: 'POST', path: '/rooms', query: {}, body }));
  assertEquals(e.detail?.min_app_version, '1.2.0');
});

Deno.test('playing inside a room you already joined is not interrupted by the check', async () => {
  const store = memoryStore({ min: '1.1.0', latest: '1.1.0' });
  const created = await handle(store, { method: 'POST', path: '/rooms', query: {}, body: { name: 'Host', clientId: 'client-host-9001' } }) as { code: string; token: string };
  // a later request without any version (e.g. the heartbeat) still works
  const me = await handle(store, { method: 'GET', path: '/rooms/' + created.code + '/me', query: { token: created.token }, body: {} });
  assert(me);
});
