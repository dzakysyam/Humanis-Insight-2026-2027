import {
  createHash,
  createPrivateKey,
  createPublicKey,
  createSign,
  createVerify,
  generateKeyPairSync,
  type JsonWebKey,
  type KeyObject,
} from 'node:crypto';

export type RsaSigningMaterial = {
  readonly kid: string;
  readonly privateKey: KeyObject;
  readonly publicKey: KeyObject;
  readonly publicJwk: JsonWebKey & { readonly kid: string; readonly alg: 'RS256'; readonly use: 'sig' };
};

const globalKeyCache = globalThis as typeof globalThis & {
  __humanisOidcKey?: RsaSigningMaterial;
};

/**
 * Muat pasangan kunci RSA-2048 untuk penandatanganan RS256 OIDC & Service JWT.
 * Produksi wajib menyetel OIDC_PRIVATE_KEY_PEM; non-produksi boleh membuat kunci
 * sementara dalam memori proses agar pengembangan lokal tetap standar RS256.
 */
export function loadRsaSigningMaterial(
  privateKeyPem?: string,
  nodeEnv = 'development',
): RsaSigningMaterial | null {
  if (privateKeyPem && privateKeyPem.trim().length > 0) {
    const normalized = privateKeyPem.replace(/\\n/g, '\n');
    const privateKey = createPrivateKey(normalized);
    const publicKey = createPublicKey(privateKey);
    return buildMaterial(privateKey, publicKey);
  }

  if (nodeEnv === 'production') {
    return null;
  }

  if (!globalKeyCache.__humanisOidcKey) {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    globalKeyCache.__humanisOidcKey = buildMaterial(privateKey, publicKey);
  }
  return globalKeyCache.__humanisOidcKey;
}

function buildMaterial(privateKey: KeyObject, publicKey: KeyObject): RsaSigningMaterial {
  const jwk = publicKey.export({ format: 'jwk' });
  const thumbprint = createHash('sha256')
    .update(JSON.stringify({ e: jwk.e, kty: jwk.kty, n: jwk.n }))
    .digest('base64url')
    .slice(0, 16);
  return {
    kid: `humanis-${thumbprint}`,
    privateKey,
    publicKey,
    publicJwk: { ...jwk, kid: `humanis-${thumbprint}`, alg: 'RS256', use: 'sig' },
  };
}

export function signRs256Jwt(
  payload: Record<string, unknown>,
  material: RsaSigningMaterial,
  typ: 'JWT' | 'at+jwt' | 'service+jwt' = 'JWT',
): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ, kid: material.kid })).toString(
    'base64url',
  );
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signingInput = `${header}.${body}`;
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(material.privateKey).toString('base64url');
  return `${signingInput}.${signature}`;
}

export type VerifiedJwt = {
  readonly header: Record<string, unknown>;
  readonly payload: Record<string, unknown>;
};

export function verifyRs256Jwt(
  token: string,
  publicKey: KeyObject,
  expected: {
    readonly issuer?: string;
    readonly audience?: string;
    readonly typ?: string;
    readonly nowEpochSeconds?: number;
  } = {},
): VerifiedJwt | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    if (header.alg !== 'RS256') return null;
    if (expected.typ && header.typ !== expected.typ) return null;

    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const valid = verifier.verify(publicKey, Buffer.from(sigB64, 'base64url'));
    if (!valid) return null;

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    const now = expected.nowEpochSeconds ?? Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= now) return null;
    if (typeof payload.nbf === 'number' && payload.nbf > now + 5) return null;
    if (expected.issuer && payload.iss !== expected.issuer) return null;
    if (expected.audience) {
      const aud = payload.aud;
      const matches = Array.isArray(aud)
        ? aud.includes(expected.audience)
        : aud === expected.audience;
      if (!matches) return null;
    }

    return { header, payload };
  } catch {
    return null;
  }
}
