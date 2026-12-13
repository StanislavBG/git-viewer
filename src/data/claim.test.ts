import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ALLOWLIST,
  buildClaimRequest,
  buildCheckoutRequest,
  parseClaimResponse,
  parseCheckoutResponse,
  checkoutReturnUrls,
  parseCheckoutFlag,
  buildPortalRequest,
  parsePortalResponse,
  upgradeStep,
  githubLinkState,
  githubSignInReturnUrl,
  shouldAutoClaim,
  upgradeSignInReturnUrl,
  shouldAutoUpgrade,
  autoUpgradeAction,
  type ClaimResult,
} from './claim.js';

test('githubSignInReturnUrl sets claim=1 and drops checkout', () => {
  assert.equal(
    githubSignInReturnUrl('https://bilko.run/projects/git-viewer/?u=StanislavBG&checkout=success'),
    'https://bilko.run/projects/git-viewer/?u=StanislavBG&claim=1',
  );
  assert.equal(githubSignInReturnUrl('https://bilko.run/p/?u=octo'), 'https://bilko.run/p/?u=octo&claim=1');
  assert.equal(githubSignInReturnUrl('https://bilko.run/p/?claim=0&u=octo'), 'https://bilko.run/p/?claim=1&u=octo');
});

test('shouldAutoClaim is true only when claim=1', () => {
  assert.equal(shouldAutoClaim('?u=octo&claim=1'), true);
  assert.equal(shouldAutoClaim('claim=1'), true);
  assert.equal(shouldAutoClaim('?claim=0'), false);
  assert.equal(shouldAutoClaim('?u=octo'), false);
  assert.equal(shouldAutoClaim(''), false);
});

test('upgradeStep gates checkout on a successful claim', () => {
  const claimed: ClaimResult = { status: 'claimed', login: 'octo', tier: 'free', allowlist: [] };
  assert.equal(upgradeStep(claimed, false), 'sign-in');
  assert.equal(upgradeStep(null, false), 'sign-in');
  assert.equal(upgradeStep(claimed, true), 'checkout');
  assert.equal(upgradeStep({ status: 'not_owner' }, true), 'not-owner');
  assert.equal(upgradeStep({ status: 'sign_in_required' }, true), 'sign-in');
  assert.equal(upgradeStep({ status: 'error', message: 'x' }, true), 'error');
  assert.equal(upgradeStep(null, true), 'error');
});

test('buildClaimRequest posts login with bearer token', () => {
  const r = buildClaimRequest({ origin: 'https://bilko.run', login: 'octo', token: 'tok' });
  assert.equal(r.url, 'https://bilko.run/api/git-viewer/claim');
  assert.equal(r.init.method, 'POST');
  const h = r.init.headers as Record<string, string>;
  assert.equal(h.Authorization, 'Bearer tok');
  assert.equal(h['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(r.init.body as string), { login: 'octo' });
});

test('buildClaimRequest caps the allowlist at 12 and dedupes', () => {
  const repos = Array.from({ length: 20 }, (_, i) => `r${i}`);
  const r = buildClaimRequest({ origin: '', login: 'octo', token: 't', allowlist: [...repos, 'r0'] });
  const body = JSON.parse(r.init.body as string);
  assert.equal(MAX_ALLOWLIST, 12);
  assert.deepEqual(body.allowlist, repos.slice(0, 12));
});

test('buildClaimRequest omits an empty allowlist', () => {
  const r = buildClaimRequest({ origin: '', login: 'octo', token: 't', allowlist: [] });
  assert.equal('allowlist' in JSON.parse(r.init.body as string), false);
});

test('parseClaimResponse maps 200 to claimed', () => {
  assert.deepEqual(
    parseClaimResponse(200, { ok: true, login: 'octo', tier: 'paid', allowlist: ['a'] }),
    { status: 'claimed', login: 'octo', tier: 'paid', allowlist: ['a'] },
  );
  assert.deepEqual(
    parseClaimResponse(200, { ok: true, login: 'octo', tier: 'free' }),
    { status: 'claimed', login: 'octo', tier: 'free', allowlist: [] },
  );
});

test('parseClaimResponse maps 401, 403 and everything else', () => {
  assert.equal(parseClaimResponse(401, {}).status, 'sign_in_required');
  assert.equal(parseClaimResponse(403, {}).status, 'not_owner');
  assert.equal(parseClaimResponse(500, {}).status, 'error');
  assert.equal(parseClaimResponse(200, { ok: false }).status, 'error');
  assert.equal(parseClaimResponse(200, null).status, 'error');
});

test('buildCheckoutRequest uses the primary email and git_viewer price', () => {
  const r = buildCheckoutRequest({ origin: 'https://bilko.run', email: 'me@x.io' });
  assert.equal(r.url, 'https://bilko.run/api/stripe/create-checkout-session');
  assert.equal(r.init.method, 'POST');
  assert.deepEqual(JSON.parse(r.init.body as string), { email: 'me@x.io', priceType: 'git_viewer' });
});

test('parseCheckoutResponse returns the redirect url', () => {
  assert.deepEqual(parseCheckoutResponse(200, { url: 'https://checkout.stripe.com/x' }), {
    status: 'redirect',
    url: 'https://checkout.stripe.com/x',
  });
  assert.equal(parseCheckoutResponse(200, {}).status, 'error');
  assert.equal(parseCheckoutResponse(500, { url: 'https://a' }).status, 'error');
});

test('checkoutReturnUrls keeps the path and u param and adds the flag', () => {
  const r = checkoutReturnUrls('https://bilko.run/projects/git-viewer/?u=octocat');
  assert.equal(r.successUrl, 'https://bilko.run/projects/git-viewer/?u=octocat&checkout=success');
  assert.equal(r.cancelUrl, 'https://bilko.run/projects/git-viewer/?u=octocat&checkout=cancel');
});

test('checkoutReturnUrls replaces an existing checkout param and strips the hash', () => {
  const r = checkoutReturnUrls('https://bilko.run/p/?checkout=cancel&u=octocat#/projects');
  assert.equal(r.successUrl, 'https://bilko.run/p/?u=octocat&checkout=success');
  assert.equal(r.cancelUrl, 'https://bilko.run/p/?u=octocat&checkout=cancel');
});

test('buildCheckoutRequest includes return urls only when given', () => {
  const r = buildCheckoutRequest({
    origin: 'https://bilko.run',
    email: 'me@x.io',
    successUrl: 'https://bilko.run/a?checkout=success',
    cancelUrl: 'https://bilko.run/a?checkout=cancel',
  });
  assert.deepEqual(JSON.parse(r.init.body as string), {
    email: 'me@x.io',
    priceType: 'git_viewer',
    successUrl: 'https://bilko.run/a?checkout=success',
    cancelUrl: 'https://bilko.run/a?checkout=cancel',
  });
  const only = buildCheckoutRequest({ origin: '', email: 'e', successUrl: 'https://a/b' });
  const body = JSON.parse(only.init.body as string);
  assert.equal(body.successUrl, 'https://a/b');
  assert.equal('cancelUrl' in body, false);
});

test('parseCheckoutFlag accepts only success and cancel', () => {
  assert.equal(parseCheckoutFlag('?u=octo&checkout=success'), 'success');
  assert.equal(parseCheckoutFlag('checkout=cancel'), 'cancel');
  assert.equal(parseCheckoutFlag('?checkout=nope'), null);
  assert.equal(parseCheckoutFlag('?u=octo'), null);
  assert.equal(parseCheckoutFlag(''), null);
});

test('buildPortalRequest posts email and returnUrl', () => {
  const r = buildPortalRequest({ origin: 'https://bilko.run', email: 'me@x.io', returnUrl: 'https://bilko.run/p/' });
  assert.equal(r.url, 'https://bilko.run/api/stripe/billing-portal');
  assert.equal(r.init.method, 'POST');
  assert.deepEqual(JSON.parse(r.init.body as string), { email: 'me@x.io', returnUrl: 'https://bilko.run/p/' });
});

test('parsePortalResponse maps 200, 404 and everything else', () => {
  assert.deepEqual(parsePortalResponse(200, { url: 'https://billing.stripe.com/x' }), {
    status: 'redirect',
    url: 'https://billing.stripe.com/x',
  });
  assert.deepEqual(parsePortalResponse(404, {}), { status: 'no_customer' });
  assert.deepEqual(parsePortalResponse(500, {}), { status: 'error', message: 'Billing portal failed (HTTP 500)' });
  assert.equal(parsePortalResponse(200, { url: '' }).status, 'error');
  assert.equal(parsePortalResponse(200, null).status, 'error');
});

test('githubLinkState distinguishes linked, other-account and none', () => {
  assert.equal(githubLinkState([{ provider: 'oauth_github', username: 'Octo' }], 'octo'), 'linked');
  assert.equal(githubLinkState([{ provider: 'github', username: 'octo' }], 'OCTO'), 'linked');
  assert.equal(
    githubLinkState([{ provider: 'oauth_google', username: 'octo' }, { provider: 'oauth_github', username: 'other' }], 'octo'),
    'other-account',
  );
  assert.equal(githubLinkState([{ provider: 'oauth_google', username: 'octo' }], 'octo'), 'none');
  assert.equal(githubLinkState([], 'octo'), 'none');
  assert.equal(githubLinkState(undefined, 'octo'), 'none');
  assert.equal(githubLinkState(null, 'octo'), 'none');
});

test('upgradeSignInReturnUrl keeps u, drops checkout, sets upgrade=1', () => {
  const out = new URL(upgradeSignInReturnUrl('https://bilko.run/p/?u=octocat&checkout=cancel'));
  assert.equal(out.searchParams.get('u'), 'octocat');
  assert.equal(out.searchParams.get('checkout'), null);
  assert.equal(out.searchParams.get('upgrade'), '1');
});

test('shouldAutoUpgrade is true only when upgrade=1', () => {
  assert.equal(shouldAutoUpgrade('?upgrade=1'), true);
  assert.equal(shouldAutoUpgrade('?upgrade=0'), false);
  assert.equal(shouldAutoUpgrade(''), false);
  assert.equal(shouldAutoUpgrade('?claim=1'), false);
});

test('autoUpgradeAction upgrades only signed-in free tenants with the flag, once', () => {
  const base = { signedIn: true, tier: 'free', search: '?u=octocat&upgrade=1', started: false };
  assert.equal(autoUpgradeAction(base), 'upgrade');
  assert.equal(autoUpgradeAction({ ...base, signedIn: false }), 'none');
  assert.equal(autoUpgradeAction({ ...base, tier: 'paid' }), 'none');
  assert.equal(autoUpgradeAction({ ...base, search: '?u=octocat' }), 'none');
  assert.equal(autoUpgradeAction({ ...base, started: true }), 'none');
});
