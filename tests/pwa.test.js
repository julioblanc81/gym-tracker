import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile, access } from 'node:fs/promises';
import { ILLUSTRATIONS } from '../js/catalog.js';
const source = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
function worker(versionSource = source, storage = new Map()) {
  const listeners = {}, scope = 'https://example.test/gym-tracker/';
  const counters = { network: 0, claimed: 0, skipped: 0 };
  const cacheApi = {
    async open(name) {
      if (!storage.has(name)) storage.set(name, new Map());
      const cache = storage.get(name);
      return {
        async addAll(requests) { requests.forEach(r => cache.set(r.url, { ok: true, url: r.url })); },
        async match(request, { ignoreSearch } = {}) {
          const url = new URL(typeof request === 'string' ? request : request.url ?? request.href);
          if (ignoreSearch) url.search = '';
          return cache.get(url.href);
        }
      };
    },
    async keys() { return [...storage.keys()]; },
    async delete(name) { return storage.delete(name); }
  };
  const self = { registration: { scope }, location: { origin: 'https://example.test' }, clients: { claim: async () => { counters.claimed++; } }, skipWaiting: () => { counters.skipped++; }, addEventListener: (name, callback) => { listeners[name] = callback; } };
  vm.runInNewContext(versionSource, { self, caches: cacheApi, Request, URL, fetch: async () => { counters.network++; throw new Error('Offline'); } });
  const lifecycle = async name => { let result; listeners[name]({ waitUntil: promise => { result = promise; } }); await result; };
  const request = async (path, mode = 'navigate') => {
    let result;
    listeners.fetch({ request: { method: 'GET', mode, url: `${scope}${path}` }, respondWith: promise => { result = promise; } });
    return await result;
  };
  return { listeners, scope, counters, lifecycle, request, storage };
}
test('all precached assets exist, including every JavaScript module and icon', async () => {
  const paths = source.match(/const ASSETS = \[([\s\S]*?)\];/)[1].match(/'[^']+'/g).map(s => s.slice(1,-1));
  for (const path of paths) await access(new URL(`../${path === './' ? 'index.html' : path}`, import.meta.url));
  for (const module of ['app','defaults','model','storage','backup','cardio','media','catalog']) assert.ok(paths.includes(`./js/${module}.js`));
  assert.ok(paths.includes('./css/features.css'));
  for (const id of Object.keys(ILLUSTRATIONS)) assert.ok(paths.includes(`./illustrations/${id}.svg`));
  const manifest = JSON.parse(await readFile(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifest.display, 'standalone'); assert.equal(manifest.scope, './'); assert.equal(manifest.start_url, './');
});
test('cached shell serves navigation and modules offline under a repository subpath', async () => {
  const w = worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  assert.equal((await w.request('')).url, `${w.scope}`);
  assert.equal((await w.request('index.html?from=home')).url, `${w.scope}index.html`);
  assert.equal((await w.request('js/model.js', 'cors')).url, `${w.scope}js/model.js`);
  assert.equal((await w.request('js/cardio.js', 'cors')).url, `${w.scope}js/cardio.js`);
  assert.equal((await w.request('illustrations/db-chest.svg', 'cors')).url, `${w.scope}illustrations/db-chest.svg`);
  assert.equal(w.counters.network, 0);
});
test('version update removes only old Gym Tracker shell caches', async () => {
  const storage = new Map([['other-app-data', new Map([['important', true]])]]);
  const current = source.match(/gym-tracker-shell-v[0-9.]+/)[0];
  const old = worker(source, storage); await old.lifecycle('install');
  const newer = worker(source.replace(current, 'gym-tracker-shell-v-next'), storage);
  await newer.lifecycle('install'); await newer.lifecycle('activate');
  assert.ok(storage.has('other-app-data'));
  assert.ok(!storage.has(current));
  assert.ok(storage.has('gym-tracker-shell-v-next'));
  assert.equal((await newer.request('')).ok, true);
  assert.equal(newer.counters.skipped, 0);
  newer.listeners.message({ data: { type: 'SKIP_WAITING' } });
  assert.equal(newer.counters.skipped, 1);
});
test('service worker never intercepts other origins or project paths', () => {
  const w = worker(); let intercepted = false;
  for (const url of ['https://example.test/other-project/', 'https://external.test/gym-tracker/']) {
    w.listeners.fetch({ request: { method: 'GET', mode: 'navigate', url }, respondWith: () => { intercepted = true; } });
  }
  assert.equal(intercepted, false);
});
