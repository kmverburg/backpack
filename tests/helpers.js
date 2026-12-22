const { test: base, expect } = require('@playwright/test');

const H = { 'Cf-Access-Jwt-Assertion': 'local-test' };
let n = 0;
// JSON log lines the Worker has written so far (wrangler dev output).
const logs = () => require('fs').readFileSync(process.env.BACKPACK_TEST_LOG, 'utf8').split('\n')
  .map((l) => { const i = l.indexOf('{'); try { return JSON.parse(l.slice(i, l.lastIndexOf('}') + 1)); } catch { return null; } }).filter((o) => o && o.level);
const waitLog = async (pred, ms = 5000) => {
  for (const t = Date.now(); Date.now() - t < ms;) { const m = logs().filter(pred); if (m.length) return m; await new Promise((r) => setTimeout(r, 100)); }
  return [];
};
const item = (o) => ({ id: 'i' + ++n, name: 'Thing', cat: 'Misc', mode: 'fixed', qty: 1, every: 1, cap: 0, tags: [], ...o });

// Every test starts from an empty state: no items, no trip types, no trips.
const test = base.extend({
  api: async ({ request }, use) => {
    const put = async (data) => {
      const cur = await (await request.get('/api/state', { headers: H })).json();
      const r = await request.put('/api/state', { headers: H, data: { rev: cur.rev, data } });
      expect(r.ok()).toBeTruthy();
    };
    await put({ tags: [], items: [], trips: [] });
    await use({ put, get: async () => (await request.get('/api/state', { headers: H })).json() });
  },
  page: async ({ page }, use) => {
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await use(page);
  },
});

// Opens the app and waits for the initial load: a late load() render() would wipe typed input, and a save() before ready is dropped.
const open = async (page, url = '/') => { await page.goto(url); await page.waitForFunction(() => ready === true); };
// Waits until the app has finished saving (dirty is cleared when the PUT answers), not a fixed delay.
const settle = (page) => page.waitForFunction(() => ready === true && dirty === false);

module.exports = { open, settle, logs, waitLog, test, expect, item, H };
