import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyHiveSsoToken } from '../api/sso/exchange.mjs';
import continueHandoff, { signMemberHandoff } from '../api/sso/continue.mjs';
import { studioReturnPath } from '../public/hoodie-studio/navigation.mjs';
import { resolveHiveStudioShell } from '../api/studio-shell.mjs';

const secret = 'hive-test-secret-0123456789abcdef0123456789abcdef';
const makeToken = (payload, s = secret) => {
  const enc = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', s).update(enc).digest('base64url');
  return `${enc}.${sig}`;
};

const now = 1_800_000_000;
const ok = verifyHiveSsoToken(
  makeToken({
    email: 'NatWalstead@gmail.com',
    world: 'hive',
    iat: now,
    exp: now + 30,
    jti: '11111111-2222-3333-4444-555555555555',
    returnTo: '/meetings',
  }),
  secret,
  now + 10,
);
assert.equal(ok.ok, true);
assert.equal(ok.payload.email, 'natwalstead@gmail.com');
assert.equal(ok.payload.returnTo, '/meetings');

assert.equal(
  verifyHiveSsoToken(
    makeToken({ email: 'natwalstead@gmail.com', world: 'wpc', iat: now, exp: now + 30, jti: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' }),
    secret,
    now + 5,
  ).reason,
  'wrong_world',
);
assert.equal(
  verifyHiveSsoToken(
    makeToken({ email: 'natwalstead@gmail.com', world: 'hive', iat: now, exp: now + 300, jti: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' }),
    secret,
    now + 5,
  ).reason,
  'ttl_too_long',
);

// Single-planet HIVE member must receive ZERO Studio planets
assert.deepEqual(resolveHiveStudioShell('kelly@123enterprises.com'), {
  planets: [],
  studioHomeHref: null,
  planningBoardHref: null,
});

// Multi-planet members receive strictly their authorized planets
assert.deepEqual(
  resolveHiveStudioShell('briettae@gmail.com').planets.map((p) => p.slug),
  ['sun', 'wpc', 'hive'],
);
assert.deepEqual(
  resolveHiveStudioShell('nicmunson@gmail.com').planets.map((p) => p.slug),
  ['sun', 'hive', 'burn'],
);
assert.equal(
  resolveHiveStudioShell('natwalstead@gmail.com').planningBoardHref,
  'https://savedyouaseatstudios.com/hive?board=1',
);

for (const link of resolveHiveStudioShell('natwalstead@gmail.com').planets) {
  const url = new URL(link.href);
  assert.equal(url.origin, 'https://savedyouaseatstudios.com');
  assert.equal(url.pathname, '/' + link.slug);
}

const member = { id: 'test-only', email: 'demo@example.invalid', email_confirmed_at: '2026-01-01' };
const moved = signMemberHandoff(member, '/meetings', secret, now);
const checked = verifyHiveSsoToken(moved, secret, now + 1);
assert.equal(checked.ok, true);
assert.equal(checked.payload.memberId, member.id);
assert.equal(checked.payload.returnTo, '/meetings');
assert.equal(checked.payload.email, member.email);
assert.equal(verifyHiveSsoToken(moved, secret, now + 30).reason, 'expired');
assert.notEqual(signMemberHandoff(member, '/meetings', secret, now), moved);
assert.equal(signMemberHandoff({ ...member, email_confirmed_at: null }, '/meetings', secret), null);
assert.equal(signMemberHandoff(member, '/meetings', ''), null);
for (const path of ['//elsewhere', '/sso', 'https://example.invalid', '/../other', '/branches?code=ignored']) {
  assert.equal(signMemberHandoff(member, path, secret), null);
}
const legacy = { origin: 'https://app.the-hive.app', 'content-type': 'application/json' };
for (const [method, headers, status] of [
  ['GET', legacy, 405],
  ['POST', { ...legacy, origin: 'https://example.invalid' }, 403],
  ['POST', legacy, 401],
]) {
  const res = { setHeader() {}, status(n) { this.statusCode = n; return this; }, json() {} };
  await continueHandoff({ method, headers }, res);
  assert.equal(res.statusCode, status);
}
const apparel = 'https://savedyouaseatstudios.com/hive/members/hoodie-studio';
assert.equal(studioReturnPath(apparel), '/hive/members/branches');
assert.equal(studioReturnPath(apparel + '?returnTo=%2Fmeeting-helper'), '/hive/members/meeting-helper');
assert.equal(studioReturnPath(apparel + '?returnTo=%2Fmeeting-helper%3Fball%3D2026'), '/hive/members/meeting-helper?ball=2026');
assert.equal(studioReturnPath(apparel + '?returnTo=%2Fendofmonth%3Fpart%3D2'), '/hive/members/endofmonth?part=2');
assert.equal(studioReturnPath(apparel + '?returnTo=%2F%2Fexample.invalid'), '/hive/members/branches');

console.log('PASS HIVE SYAS SSO verifier & zero-leak Studio shell scoping.');
