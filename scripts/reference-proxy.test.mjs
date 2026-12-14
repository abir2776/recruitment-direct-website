import { afterEach, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { openReference, proxyReference } from '../src/lib/referenceProxy.ts';

const token = 'A'.repeat(32);
const request = (path, init) => new Request(`https://rd1.co.uk${path}`, init);
afterEach(() => { mock.restoreAll(); delete process.env.CALLPILOT_REFERENCE_BASE_URL; });

test('candidate and referee buttons resolve distinct opaque tokens on the backend', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => new Response('<form>Prefilled</form>', {
    headers: { 'Content-Type': 'text/html', 'Set-Cookie': 'private=secret' },
  }));
  for (const [page, kind] of [['references', 'r'], ['reference-check', 'q']]) {
    const response = await openReference(request(`/${page}?d=${token}&candidateId=999`), kind);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Prefilled/);
    const [url, options] = fetch.mock.calls.at(-1).arguments;
    assert.equal(url, `https://api.callpilot.pro/reference/${kind}/${token}`);
    assert.equal(options.cache, 'no-store');
    assert.equal(options.redirect, 'manual');
    assert.equal(response.headers.get('Set-Cookie'), null);
    assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
    assert.match(response.headers.get('Cache-Control'), /no-store/);
  }
});

test('missing, malformed, unsigned JSON and duplicate tokens never reach CallPilot', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => { throw new Error('Must not fetch'); });
  const json = Buffer.from(JSON.stringify({ id: '99', n: 'Some Candidate' })).toString('base64url');
  for (const query of ['', '?d=bad', `?d=${json}`, `?d=${token}&d=${token}`, '?d=../api/run']) {
    assert.equal((await openReference(request(`/references${query}`), 'r')).status, 404);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('form posts preserve form bytes but never forward cookies, auth or arbitrary query data', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => new Response('Thank you'));
  const body = 'consent=yes&r1_name=Jane+Smith';
  const response = await proxyReference(request(`/reference/r/${token}?extra=private`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: 'sessionid=secret', Authorization: 'Bearer secret' }, body,
  }), ['r', token]);
  assert.equal(response.status, 200);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, `https://api.callpilot.pro/reference/r/${token}`);
  assert.equal(new TextDecoder().decode(options.body), body);
  assert.deepEqual(options.headers, { 'Content-Type': 'application/x-www-form-urlencoded' });
});

test('only the form, requirements and static paths are exposed', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => new Response('OK'));
  for (const parts of [['api', 'dashboard'], ['api', 'run'], ['static', '..', 'private'],
    ['static', 'x..y'], ['r', token, 'requirements'], ['q', token, 'other']]) {
    assert.equal((await proxyReference(request('/reference/anything'), parts)).status, 404);
  }
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal((await proxyReference(request('/asset'), ['static', 'businesses', 'recruitment-direct.png'])).status, 200);
  assert.equal((await proxyReference(request('/requirements'), ['q', token, 'requirements'])).status, 200);
  assert.equal((await proxyReference(request('/asset', { method: 'POST' }), ['static', 'logo.png'])).status, 405);
});

test('bad content types and oversized form bodies are rejected before forwarding', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => new Response('Must not be used'));
  assert.equal((await proxyReference(request('/form', { method: 'POST', body: '{}' }), ['q', token])).status, 415);
  const large = request('/form', { method: 'POST', headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
  }, body: 'a='.padEnd(65537, 'x') });
  assert.equal((await proxyReference(large, ['q', token])).status, 413);
  assert.equal(fetch.mock.callCount(), 0);
});

test('backend expiry responses are preserved and redirects never send the user elsewhere', async () => {
  mock.method(globalThis, 'fetch', async () => new Response('Expired', { status: 404 }));
  assert.equal((await openReference(request(`/references?d=${token}`), 'r')).status, 404);
  mock.restoreAll();
  mock.method(globalThis, 'fetch', async () => new Response(null, { status: 302, headers: { Location: 'https://untrusted.test/' } }));
  const response = await openReference(request(`/references?d=${token}`), 'r');
  assert.equal(response.status, 502);
  assert.equal(response.headers.get('Location'), null);
});

test('timeouts do not replay a possibly received form submission', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => { throw new Error('Timeout'); });
  const response = await proxyReference(request('/form', { method: 'POST', headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
  }, body: 'consent=yes' }), ['r', token]);
  assert.equal(response.status, 503);
  assert.equal(fetch.mock.callCount(), 1);
  assert.match(await response.text(), /check before submitting again/);
});

test('a misconfigured non-HTTPS backend is rejected without a fetch', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => new Response('Must not be used'));
  process.env.CALLPILOT_REFERENCE_BASE_URL = 'http://untrusted.test';
  assert.equal((await openReference(request(`/references?d=${token}`), 'r')).status, 503);
  assert.equal(fetch.mock.callCount(), 0);
});
