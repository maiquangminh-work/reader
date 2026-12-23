import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  aal: 'aal1' | 'aal2';
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

interface JwkKey {
  kid?: string;
  kty: string;
  n?: string;
  e?: string;
  alg?: string;
  use?: string;
}

interface CachedJwks {
  keys: JwkKey[];
  expiresAt: number;
}

const cfJwksCache = new Map<string, CachedJwks>();

export function isProductionCloud(): boolean {
  return Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');
}

function isAuthEnforced(): boolean {
  return (
    isProductionCloud() ||
    process.env.REQUIRE_AUTH === 'true' ||
    Boolean(
      (process.env.SUPABASE_URL ?? '').trim() &&
        (process.env.SUPABASE_ANON_KEY ?? '').trim()
    )
  );
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const raw = Buffer.from(segment, 'base64url').toString('utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function getAllowedUserIds(): Set<string> {
  const raw = (process.env.ALLOWED_USER_IDS ?? '').trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

function extractJwtAal(token: string): 'aal1' | 'aal2' {
  const parts = token.split('.');
  if (parts.length !== 3) return 'aal1';
  const payload = decodeBase64UrlJson<{ aal?: unknown }>(parts[1]);
  return payload?.aal === 'aal2' ? 'aal2' : 'aal1';
}

async function fetchCloudflareJwks(teamDomain: string): Promise<JwkKey[]> {
  const now = Date.now();
  const cached = cfJwksCache.get(teamDomain);
  if (cached && cached.expiresAt > now) {
    return cached.keys;
  }

  const certsUrl = `https://${teamDomain}/cdn-cgi/access/certs`;
  const res = await fetch(certsUrl);
  if (!res.ok) {
    throw new Error('Không thể tải chứng chỉ Cloudflare Access.');
  }
  const data = (await res.json()) as { keys?: JwkKey[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  cfJwksCache.set(teamDomain, {
    keys,
    expiresAt: now + 60 * 60 * 1000, // 1 hour cache
  });
  return keys;
}

async function verifyCloudflareAccessJwt(
  token: string,
  teamDomain: string,
  expectedAud: string
): Promise<boolean> {
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string | string[];
    iss?: string;
    exp?: number;
    nbf?: number;
  }>(payloadB64);

  if (!header || !payload || header.alg !== 'RS256' || !header.kid) {
    return false;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return false;
  }
  if (typeof payload.nbf === 'number' && payload.nbf > nowSec + 30) {
    return false;
  }

  const expectedIssuer = `https://${teamDomain}`;
  if (payload.iss !== expectedIssuer) {
    return false;
  }

  const audList = Array.isArray(payload.aud)
    ? payload.aud
    : typeof payload.aud === 'string'
      ? [payload.aud]
      : [];
  if (!audList.includes(expectedAud)) {
    return false;
  }

  const keys = await fetchCloudflareJwks(teamDomain);
  const jwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA');
  if (!jwk) return false;

  const publicKey = crypto.createPublicKey({
    key: jwk as unknown as crypto.JsonWebKey,
    format: 'jwk',
  });

  const signedData = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = Buffer.from(signatureB64, 'base64url');
  return crypto.verify('RSA-SHA256', signedData, publicKey, signature);
}

export async function requireAllowedUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // Optional outer Cloudflare Access Zero Trust verification
  const cfTeamDomain = (process.env.CF_ACCESS_TEAM_DOMAIN ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  const cfAud = (process.env.CF_ACCESS_AUD ?? '').trim();

  if (cfTeamDomain && cfAud) {
    const cfToken = (req.header('Cf-Access-Jwt-Assertion') ?? '').trim();
    if (!cfToken) {
      res.status(401).json({
        error: 'Thiếu xác thực lớp bảo vệ Cloudflare Access.',
      });
      return;
    }
    try {
      const ok = await verifyCloudflareAccessJwt(cfToken, cfTeamDomain, cfAud);
      if (!ok) {
        res.status(403).json({
          error: 'Chứng thực Cloudflare Access không hợp lệ hoặc đã hết hạn.',
        });
        return;
      }
    } catch {
      res.status(503).json({
        error: 'Không thể xác minh chứng thực lớp bảo vệ biên.',
      });
      return;
    }
  }

  // Local dev convenience ONLY when Supabase is not configured and not production
  if (!isAuthEnforced()) {
    req.authUser = {
      id: 'local-dev',
      email: 'local@dev',
      aal: 'aal1',
    };
    next();
    return;
  }

  const supabaseUrl = (process.env.SUPABASE_URL ?? '').trim();
  const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY ?? '').trim();
  const allowedIds = getAllowedUserIds();

  // Fail-closed: never bypass auth on production/enforced environments
  if (!supabaseUrl || !supabaseAnonKey || allowedIds.size === 0) {
    res.status(503).json({
      error: 'Hệ thống xác thực chưa được cấu hình đầy đủ trên máy chủ.',
    });
    return;
  }

  const authHeader = (req.header('Authorization') ?? '').trim();
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim() ?? '';

  if (!token) {
    res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
    return;
  }

  try {
    const client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({
        error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
      });
      return;
    }

    if (!allowedIds.has(data.user.id)) {
      res.status(403).json({
        error: 'Tài khoản này không nằm trong danh sách được phép truy cập.',
      });
      return;
    }

    const aal = extractJwtAal(token);
    if (process.env.REQUIRE_MFA === 'true' && aal !== 'aal2') {
      res.status(403).json({
        error: 'Yêu cầu xác thực 2 lớp (MFA).',
        code: 'MFA_REQUIRED',
      });
      return;
    }

    req.authUser = {
      id: data.user.id,
      email: data.user.email ?? '',
      aal,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Không thể xác minh phiên đăng nhập.' });
  }
}
