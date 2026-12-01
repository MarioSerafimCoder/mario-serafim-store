import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { R2_LIMITS, R2BudgetError, withR2Budget } from '../worker/r2-budget.ts';

function fixture(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  for (const file of ['0001_commerce.sql','0002_admin.sql','0003_admin_insights.sql','0004_coupons.sql','0005_cart_checkout.sql','0006_commercial_identity.sql','0007_email_delivery.sql','0008_r2_budget.sql'])
    db.exec(readFileSync(new URL('../migrations/' + file, import.meta.url), 'utf8'));
  function statement(sql, args = []) {
    const stmt = db.prepare(sql);
    return {
      bind: (...bound) => statement(sql, bound),
      first: async () => stmt.get(...args) ?? null,
      all: async () => ({ results: stmt.all(...args) }),
      run: async () => stmt.run(...args),
    };
  }
  return {
    DB: { prepare: statement },
    raw: db,
  };
}

test('R2 usage fails closed when its budget cannot be verified', async () => {
  const calls = [];
  const env = withR2Budget({ FILES: {
    head: async () => calls.push('head'), get: async () => calls.push('get'), put: async () => calls.push('put'),
  } });
  await assert.rejects(env.FILES.head('private/file'), R2BudgetError);
  assert.deepEqual(calls, []);
});

test('R2 monthly reads and writes stop atomically at the app limits', async (t) => {
  const fixtureDb = fixture(t);
  const calls = [];
  const env = withR2Budget({ ...fixtureDb, FILES: {
    head: async (key) => { calls.push(['head', key]); return { size: 1 }; },
    get: async (key) => { calls.push(['get', key]); return null; },
    put: async (key, value) => { calls.push(['put', key, value.byteLength]); return {}; },
  } });
  const period = new Date().toISOString().slice(0, 7);
  fixtureDb.raw.prepare('UPDATE r2_budget SET period=?,class_a=?,class_b=?,upload_count=?,stored_bytes=? WHERE id=1')
    .run(period, R2_LIMITS.classA - 1, 0, R2_LIMITS.uploads - 1, R2_LIMITS.storedBytes - 3);
  await env.FILES.head('private/one');
  await env.FILES.put('private/two', new Uint8Array([1, 2, 3]).buffer);
  await assert.rejects(env.FILES.put('private/blocked', new Uint8Array([1]).buffer), R2BudgetError);
  fixtureDb.raw.prepare('UPDATE r2_budget SET class_b=? WHERE id=1').run(R2_LIMITS.classB);
  await assert.rejects(env.FILES.head('private/blocked'), R2BudgetError);
  assert.equal(calls.length, 2);
  const usage = fixtureDb.raw.prepare('SELECT class_a,class_b,upload_count,stored_bytes FROM r2_budget WHERE id=1').get();
  assert.equal(usage.class_a, R2_LIMITS.classA);
  assert.equal(usage.class_b, R2_LIMITS.classB);
  assert.equal(usage.upload_count, R2_LIMITS.uploads);
  assert.equal(usage.stored_bytes, R2_LIMITS.storedBytes);
});

test('R2 quota reservation is concurrency safe and failed provider calls remain counted', async (t) => {
  const fixtureDb = fixture(t);
  const period = new Date().toISOString().slice(0, 7);
  fixtureDb.raw.prepare('UPDATE r2_budget SET period=?,class_b=? WHERE id=1').run(period, R2_LIMITS.classB - 1);
  let providerCalls = 0;
  const env = withR2Budget({ ...fixtureDb, FILES: {
    head: async () => { providerCalls++; throw new Error('provider unavailable'); },
    get: async () => null,
    put: async () => ({}),
  } });
  const attempts = await Promise.allSettled([env.FILES.head('one'), env.FILES.head('two')]);
  assert.equal(attempts.filter((attempt) => attempt.status === 'rejected').length, 2);
  assert.equal(providerCalls, 1);
  assert.equal(fixtureDb.raw.prepare('SELECT class_b FROM r2_budget WHERE id=1').get().class_b, R2_LIMITS.classB);
});

test('R2 monthly quotas renew while the cumulative storage cap remains', async (t) => {
  const fixtureDb = fixture(t);
  const current = new Date();
  const previous = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  fixtureDb.raw.prepare('UPDATE r2_budget SET period=?,class_a=?,class_b=?,upload_count=?,stored_bytes=? WHERE id=1')
    .run(previous, R2_LIMITS.classA, R2_LIMITS.classB, R2_LIMITS.uploads, 1234);
  const env = withR2Budget({ ...fixtureDb, FILES: { head: async () => null, get: async () => null, put: async () => ({}) } });
  await env.FILES.head('private/renewed');
  const usage = fixtureDb.raw.prepare('SELECT period,class_a,class_b,upload_count,stored_bytes FROM r2_budget WHERE id=1').get();
  assert.equal(usage.period, current.toISOString().slice(0, 7));
  assert.equal(usage.class_a, 0);
  assert.equal(usage.class_b, 1);
  assert.equal(usage.upload_count, 0);
  assert.equal(usage.stored_bytes, 1234);
});
test('R2 starts with a conservative baseline for existing objects', (t) => {
  const fixtureDb = fixture(t);
  assert.equal(fixtureDb.raw.prepare('SELECT stored_bytes FROM r2_budget WHERE id=1').get().stored_bytes, 1024 * 1024);
});

