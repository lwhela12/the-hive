import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { verifyHiveSsoToken } from '../api/sso/exchange.mjs';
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

console.log('PASS HIVE SYAS SSO verifier & zero-leak Studio shell scoping.');
