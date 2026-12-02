import assert from 'node:assert/strict';
import { createPrivateKey, createSign, randomUUID } from 'node:crypto';

const HUMANIS = process.env.HUMANIS_URL || 'http://localhost:3000';
const SENTRA = process.env.SENTRA_URL || 'http://localhost:3100';
const KEY_PEM = process.env.SERVICE_PRIVATE_KEY_PEM || '';
const DEMO_PW = 'DemoHumanis2026!';

function mergeCookies(jar, response) {
  const headers = response.headers.getSetCookie ? response.headers.getSetCookie() : [];
  for (const h of headers) {
    const [pair] = h.split(';');
    if (!pair) continue;
    const eq = pair.indexOf('=');
    if (eq > 0) {
      const name = pair.slice(0, eq).trim();
      const val = pair.slice(eq + 1).trim();
      if (val === '' || /max-age=0/i.test(h)) jar.delete(name);
      else jar.set(name, val);
    }
  }
}

function cookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function loginHumanis(identifier) {
  const jar = new Map();
  const res = await fetch(`${HUMANIS}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: HUMANIS },
    body: JSON.stringify({ identifier, password: DEMO_PW }),
  });
  assert.equal(res.status, 200, `Humanis login failed for ${identifier}: ${await res.clone().text()}`);
  mergeCookies(jar, res);
  return jar;
}

async function completeSsoIntoSentra(humanisJar, returnTo = '/dashboard') {
  const sentraJar = new Map();
  const loginInit = await fetch(`${SENTRA}/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`, {
    redirect: 'manual',
  });
  assert.equal(loginInit.status, 307, `Expected 307 from SENTRA /api/auth/login, got ${loginInit.status}`);
  mergeCookies(sentraJar, loginInit);
  const authorizeUrl = loginInit.headers.get('location');
  assert.ok(
    authorizeUrl && authorizeUrl.startsWith(`${HUMANIS}/api/oidc/authorize`),
    `Unexpected authorize URL: ${authorizeUrl}`,
  );

  const authRes = await fetch(authorizeUrl, {
    redirect: 'manual',
    headers: { cookie: cookieHeader(humanisJar) },
  });
  assert.equal(authRes.status, 302, `Expected 302 from Humanis /api/oidc/authorize, got ${authRes.status}`);
  const callbackUrl = authRes.headers.get('location');
  assert.ok(
    callbackUrl && callbackUrl.startsWith(`${SENTRA}/api/auth/callback?code=`),
    `Expected silent SSO callback without password prompt, got: ${callbackUrl}`,
  );

  const cbRes = await fetch(callbackUrl, {
    redirect: 'manual',
    headers: { cookie: cookieHeader(sentraJar) },
  });
  mergeCookies(sentraJar, cbRes);
  return { cbRes, sentraJar };
}

async function signTestServiceJwt(subject, scope) {
  assert.ok(KEY_PEM, 'SERVICE_PRIVATE_KEY_PEM must be set for E2E script');
  const key = createPrivateKey(KEY_PEM.replace(/\\n/g, '\n'));
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'service+jwt' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({
      iss: HUMANIS,
      sub: subject,
      aud: 'smk-tiara-nusa-services',
      scope,
      jti: randomUUID(),
      iat: now,
      exp: now + 120,
    }),
  ).toString('base64url');
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${body}`);
  signer.end();
  return `${header}.${body}.${signer.sign(key).toString('base64url')}`;
}

async function main() {
  console.log('1. Health & OIDC discovery on both live servers...');
  const healthRes = await fetch(`${HUMANIS}/api/v1/health`);
  assert.equal(healthRes.status, 200);
  const discRes = await fetch(`${HUMANIS}/.well-known/openid-configuration`);
  assert.equal(discRes.status, 200);
  const disc = await discRes.json();
  assert.equal(disc.issuer, HUMANIS);

  console.log('2. Direct protected SENTRA URL (/keuangan) enforces login redirect to /masuk?returnTo=%2Fkeuangan...');
  const directProtected = await fetch(`${SENTRA}/keuangan`, { redirect: 'manual' });
  if (directProtected.status === 307 || directProtected.status === 308) {
    assert.equal(directProtected.headers.get('location'), '/masuk?returnTo=%2Fkeuangan');
  } else {
    // Next.js App Router with loading.tsx streams 200 containing NEXT_REDIRECT to /masuk?returnTo=%2Fkeuangan
    assert.equal(directProtected.status, 200);
    const body = await directProtected.text();
    assert.ok(
      body.includes('/masuk?returnTo=%2Fkeuangan'),
      'Expected protected /keuangan response to redirect to /masuk?returnTo=%2Fkeuangan',
    );
  }

  console.log('3. Silent OIDC SSO from Humanis into SENTRA & role denial...');
  const tuStaffHumanis = await loginHumanis('9000000000000005');
  const { cbRes: staffCb, sentraJar: tuStaffSentra } = await completeSsoIntoSentra(
    tuStaffHumanis,
    '/keuangan',
  );
  assert.equal(staffCb.status, 307);
  assert.ok((staffCb.headers.get('location') || '').endsWith('/keuangan'));
  const keuanganPage = await fetch(`${SENTRA}/keuangan`, {
    headers: { cookie: cookieHeader(tuStaffSentra) },
    redirect: 'manual',
  });
  assert.equal(keuanganPage.status, 200);

  const guruHumanis = await loginHumanis('9000000000000004');
  const { cbRes: guruCb } = await completeSsoIntoSentra(guruHumanis, '/surat');
  assert.equal(guruCb.status, 403);

  console.log('4. Service auth negative checks (401 without token on both apps)...');
  const unauthHumanisIngest = await fetch(`${HUMANIS}/api/v1/integrations/reports`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(unauthHumanisIngest.status, 401);

  const unauthSentraDecide = await fetch(`${SENTRA}/api/integration/decisions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert.equal(unauthSentraDecide.status, 401);

  console.log('5. Letter -> Report v1 -> Outbox Flush -> Duplicate/Conflict -> Revision -> Report v2 -> Approve...');
  const createLetter = await fetch(`${SENTRA}/api/letters`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: SENTRA,
      cookie: cookieHeader(tuStaffSentra),
    },
    body: JSON.stringify({ subject: 'Surat Uji E2E Integrasi', recipient: 'Dinas Pendidikan' }),
  });
  assert.ok(createLetter.status === 200 || createLetter.status === 201);
  const letter = await createLetter.json();

  const submitLetter = await fetch(`${SENTRA}/api/letters/${letter.id}/submit`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuStaffSentra) },
  });
  assert.equal(submitLetter.status, 200);

  const tuVerifierHumanis = await loginHumanis('9000000000000006');
  const { cbRes: verifierCb, sentraJar: tuVerifierSentra } = await completeSsoIntoSentra(
    tuVerifierHumanis,
    '/surat',
  );
  assert.equal(verifierCb.status, 307);

  const verifyLetter = await fetch(`${SENTRA}/api/letters/${letter.id}/verify`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuVerifierSentra) },
  });
  assert.equal(verifyLetter.status, 200);

  // Create Report 1 v1 & submit
  const createReport = await fetch(`${SENTRA}/api/reports`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuStaffSentra) },
  });
  assert.ok(createReport.status === 200 || createReport.status === 201);
  const report = await createReport.json();

  const submitReportV1 = await fetch(`${SENTRA}/api/reports/${report.id}/submit`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuStaffSentra) },
  });
  assert.equal(submitReportV1.status, 200);

  const flushV1 = await fetch(`${SENTRA}/api/integration/outbox`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuStaffSentra) },
  });
  assert.equal(flushV1.status, 200);

  // Duplicate & conflict check against live Humanis PostgreSQL inbox
  const svcSubmitToken = await signTestServiceJwt('sentra-tu', 'reports:submit');
  const kepsekHumanis = await loginHumanis('9000000000000001');
  const inboxRes1 = await fetch(`${HUMANIS}/api/v1/integrations/reports`, {
    headers: { cookie: cookieHeader(kepsekHumanis) },
  });
  assert.equal(inboxRes1.status, 200);
  const inboxBody1 = await inboxRes1.json();
  const snapV1 = inboxBody1.data.snapshots.find(
    (s) => s.sourceReportId === report.id && s.version === 1,
  );
  assert.ok(snapV1, 'Expected SENTRA v1 snapshot in Humanis PostgreSQL inbox');
  assert.equal(snapV1.status, 'DIAJUKAN');

  const dupV1 = await fetch(`${HUMANIS}/api/v1/integrations/reports`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${svcSubmitToken}`,
      'idempotency-key': randomUUID(),
    },
    body: JSON.stringify({
      sourceSystem: 'SENTRA',
      reportId: report.id,
      period: snapV1.period,
      version: 1,
      summary: snapV1.summary,
    }),
  });
  assert.equal(dupV1.status, 200);

  const conflictV1 = await fetch(`${HUMANIS}/api/v1/integrations/reports`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${svcSubmitToken}`,
      'idempotency-key': randomUUID(),
    },
    body: JSON.stringify({
      sourceSystem: 'SENTRA',
      reportId: report.id,
      period: snapV1.period,
      version: 1,
      summary: { verifiedLetters: 9999, submittedLetters: 0 },
    }),
  });
  assert.equal(conflictV1.status, 409);

  // Non-Headmaster (Admin) denied 403 on Humanis decision endpoint
  const adminHumanis = await loginHumanis('9000000000000002');
  const adminDenied = await fetch(`${HUMANIS}/api/v1/integrations/reports/decisions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: HUMANIS,
      cookie: cookieHeader(adminHumanis),
    },
    body: JSON.stringify({
      decisionId: randomUUID(),
      sourceSystem: 'SENTRA',
      reportId: report.id,
      expectedVersion: 1,
      action: 'DISETUJUI',
      feedback: 'Admin tidak boleh memutus',
    }),
  });
  assert.equal(adminDenied.status, 403);

  // Headmaster requests revision on v1 -> SENTRA confirms REVISION v2 -> Humanis CONFIRMED
  const revDecisionId = randomUUID();
  const revRes = await fetch(`${HUMANIS}/api/v1/integrations/reports/decisions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: HUMANIS,
      cookie: cookieHeader(kepsekHumanis),
    },
    body: JSON.stringify({
      decisionId: revDecisionId,
      sourceSystem: 'SENTRA',
      reportId: report.id,
      expectedVersion: 1,
      action: 'PERLU_REVISI',
      feedback: 'Lengkapi rincian surat keluar',
    }),
  });
  assert.equal(revRes.status, 200);
  const revBody = await revRes.json();
  assert.equal(revBody.data.decision.syncState, 'CONFIRMED');
  assert.equal(revBody.data.snapshot.status, 'PERLU_REVISI');

  // Replay identical decisionId -> 200 CONFIRMED; different payload with same decisionId -> 409
  const revReplay = await fetch(`${HUMANIS}/api/v1/integrations/reports/decisions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: HUMANIS,
      cookie: cookieHeader(kepsekHumanis),
    },
    body: JSON.stringify({
      decisionId: revDecisionId,
      sourceSystem: 'SENTRA',
      reportId: report.id,
      expectedVersion: 1,
      action: 'PERLU_REVISI',
      feedback: 'Lengkapi rincian surat keluar',
    }),
  });
  assert.equal(revReplay.status, 200);

  const revConflict = await fetch(`${HUMANIS}/api/v1/integrations/reports/decisions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: HUMANIS,
      cookie: cookieHeader(kepsekHumanis),
    },
    body: JSON.stringify({
      decisionId: revDecisionId,
      sourceSystem: 'SENTRA',
      reportId: report.id,
      expectedVersion: 1,
      action: 'DISETUJUI',
      feedback: 'Konflik payload',
    }),
  });
  assert.equal(revConflict.status, 409);

  // Outdated version 1 decision with new decisionId -> 409
  const staleRes = await fetch(`${HUMANIS}/api/v1/integrations/reports/decisions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: HUMANIS,
      cookie: cookieHeader(kepsekHumanis),
    },
    body: JSON.stringify({
      decisionId: randomUUID(),
      sourceSystem: 'SENTRA',
      reportId: report.id,
      expectedVersion: 1,
      action: 'DISETUJUI',
      feedback: 'Versi usang',
    }),
  });
  assert.equal(staleRes.status, 409);

  // Resubmit Report v2 -> Outbox flush -> Approve v2 -> Confirmed
  const submitReportV2 = await fetch(`${SENTRA}/api/reports/${report.id}/submit`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuStaffSentra) },
  });
  assert.equal(submitReportV2.status, 200);
  const flushV2 = await fetch(`${SENTRA}/api/integration/outbox`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuStaffSentra) },
  });
  assert.equal(flushV2.status, 200);

  const approveV2 = await fetch(`${HUMANIS}/api/v1/integrations/reports/decisions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: HUMANIS,
      cookie: cookieHeader(kepsekHumanis),
    },
    body: JSON.stringify({
      decisionId: randomUUID(),
      sourceSystem: 'SENTRA',
      reportId: report.id,
      expectedVersion: 2,
      action: 'DISETUJUI',
      feedback: 'Revisi diterima dan disetujui',
    }),
  });
  assert.equal(approveV2.status, 200);
  const approveBody = await approveV2.json();
  assert.equal(approveBody.data.decision.syncState, 'CONFIRMED');
  assert.equal(approveBody.data.snapshot.status, 'DISETUJUI');

  const sentraReportRes = await fetch(`${SENTRA}/api/reports/${report.id}`, {
    headers: { cookie: cookieHeader(tuStaffSentra) },
  });
  assert.equal(sentraReportRes.status, 200);
  const sentraReportBody = await sentraReportRes.json();
  assert.equal(sentraReportBody.report.status, 'APPROVED');
  assert.equal(sentraReportBody.report.version, 2);

  console.log('6. Live timeout-after-save recovery check (SENTRA saved before Humanis received response)...');
  const r2Res = await fetch(`${SENTRA}/api/reports`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuStaffSentra) },
  });
  const report2 = await r2Res.json();
  await fetch(`${SENTRA}/api/reports/${report2.id}/submit`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuStaffSentra) },
  });
  await fetch(`${SENTRA}/api/integration/outbox`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuStaffSentra) },
  });

  // Simulate SENTRA already saved decision `recoverDecisionId` while Humanis timed out
  const kepsekSessionRes = await fetch(`${HUMANIS}/api/v1/session`, {
    headers: { cookie: cookieHeader(kepsekHumanis) },
  });
  const kepsekSession = await kepsekSessionRes.json();
  const kepsekId = kepsekSession.data.user.id;
  const recoverDecisionId = randomUUID();
  const reviewSvcToken = await signTestServiceJwt(kepsekId, 'tu:review:write');
  const preSavedSentra = await fetch(`${SENTRA}/api/integration/decisions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${reviewSvcToken}`,
    },
    body: JSON.stringify({
      id: recoverDecisionId,
      reportId: report2.id,
      version: 1,
      action: 'approve',
      feedback: 'Pemulihan timeout live',
      actor: kepsekId,
    }),
  });
  assert.equal(preSavedSentra.status, 200);

  // Now Humanis submits the same decisionId -> SENTRA replays idempotently -> Humanis confirms
  const recoverHumanis = await fetch(`${HUMANIS}/api/v1/integrations/reports/decisions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: HUMANIS,
      cookie: cookieHeader(kepsekHumanis),
    },
    body: JSON.stringify({
      decisionId: recoverDecisionId,
      sourceSystem: 'SENTRA',
      reportId: report2.id,
      expectedVersion: 1,
      action: 'DISETUJUI',
      feedback: 'Pemulihan timeout live',
    }),
  });
  assert.equal(recoverHumanis.status, 200);
  const recoverBody = await recoverHumanis.json();
  assert.equal(recoverBody.data.decision.syncState, 'CONFIRMED');
  assert.equal(recoverBody.data.snapshot.status, 'DISETUJUI');

  console.log('7. SSR page smoke checks (Humanis /laporan & SENTRA / and /laporan)...');
  const humanisLaporan = await fetch(`${HUMANIS}/laporan`, {
    headers: { cookie: cookieHeader(kepsekHumanis) },
  });
  assert.equal(humanisLaporan.status, 200);
  const humanisHtml = await humanisLaporan.text();
  assert.ok(humanisHtml.includes('Kotak masuk laporan bidang'));

  const sentraHome = await fetch(`${SENTRA}/`);
  assert.equal(sentraHome.status, 200);
  const sentraLaporan = await fetch(`${SENTRA}/laporan`, {
    headers: { cookie: cookieHeader(tuStaffSentra) },
  });
  assert.equal(sentraLaporan.status, 200);
  const sentraHtml = await sentraLaporan.text();
  assert.ok(sentraHtml.includes('Kirim ke Kepala Sekolah') || sentraHtml.includes('Kirim ke Humanis'));

  console.log('8. Logout CSRF guard + coordinated SENTRA -> Humanis OIDC logout...');
  const badLogout = await fetch(`${SENTRA}/api/auth/logout`, {
    method: 'POST',
    headers: { origin: 'https://evil.example', cookie: cookieHeader(tuStaffSentra) },
    redirect: 'manual',
  });
  assert.equal(badLogout.status, 403);

  const logoutSentra = await fetch(`${SENTRA}/api/auth/logout`, {
    method: 'POST',
    headers: { origin: SENTRA, cookie: cookieHeader(tuStaffSentra) },
    redirect: 'manual',
  });
  assert.equal(logoutSentra.status, 303);
  const idpLogoutUrl = logoutSentra.headers.get('location');
  assert.ok(idpLogoutUrl && idpLogoutUrl.startsWith(`${HUMANIS}/api/oidc/logout`));
  const idpLogoutRes = await fetch(idpLogoutUrl, {
    redirect: 'manual',
    headers: { cookie: cookieHeader(tuStaffHumanis) },
  });
  assert.equal(idpLogoutRes.status, 302);
  assert.equal(idpLogoutRes.headers.get('location'), `${SENTRA}/`);

  const postLogoutSession = await fetch(`${HUMANIS}/api/v1/session`, {
    headers: { cookie: cookieHeader(tuStaffHumanis) },
  });
  const postLogoutJson = await postLogoutSession.json();
  assert.equal(postLogoutJson.data.authenticated, false);

  console.log('ALL LIVE CROSS-APP OIDC SSO + RELIABLE REPORTING CHECKS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
