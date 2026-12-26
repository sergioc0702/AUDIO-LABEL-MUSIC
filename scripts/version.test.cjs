const test = require('node:test');
const assert = require('node:assert/strict');
const { validate, nextVersion, releaseContext, assertNewer } = require('./version.cjs');

const current = { name: '1.0.0', code: 1 };
test('accepts well-formed version and increases Android code exactly once', () => {
  assert.deepEqual(validate(current), current);
  assert.deepEqual(nextVersion(current, '1.0.1'), { name: '1.0.1', code: 2 });
  assert.deepEqual(nextVersion({ name: '1.9.9', code: 12 }, '1.10.0'), { name: '1.10.0', code: 13 });
});
test('rejects invalid versions, decreases, repeats and overflow', () => {
  for (const name of ['1.0', '01.0.0', '1.0.0-alpha', '0.9.9', '1.0.0']) {
    assert.throws(() => nextVersion(current, name));
  }
  for (const code of [0, -1, 1.5, 2100000001, '1']) {
    assert.throws(() => validate({ name: '1.0.0', code }));
  }
  assert.throws(() => nextVersion({ name: '1.0.0', code: 2100000000 }, '1.0.1'));
});
test('only matching tags or exact explicit main release messages can publish', () => {
  assert.equal(releaseContext(current, { GITHUB_REF_TYPE: 'tag', GITHUB_REF_NAME: 'v1.0.0' }).mode, 'tag');
  const env = { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main', REQUEST_MESSAGE: 'Release v1.0.0' };
  assert.equal(releaseContext(current, env).mode, 'commit');
  assert.throws(() => releaseContext(current, { ...env, REQUEST_MESSAGE: 'Release v1.0.0 extra' }));
  assert.throws(() => releaseContext(current, { ...env, GITHUB_REF: 'refs/heads/feature' }));
  assert.throws(() => releaseContext(current, { GITHUB_REF_TYPE: 'tag', GITHUB_REF_NAME: 'v1.0.1' }));
  assert.throws(() => releaseContext(current, { GITHUB_EVENT_NAME: 'pull_request' }));
});
test('an Android update must increase both fields', () => {
  assert.doesNotThrow(() => assertNewer(current, { name: '1.1.0', code: 2 }));
  assert.throws(() => assertNewer(current, { name: '1.1.0', code: 1 }));
  assert.throws(() => assertNewer(current, { name: '1.0.0', code: 2 }));
});
