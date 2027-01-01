import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_DURATION_SECONDS = 7 * 24 * 60 * 60;

export interface SessionTokenData {
  id: string;
  email: string;
  role: string;
  exp: number;
}

export class SessionConfigurationError extends Error {
  constructor() {
    super('Configure SESSION_SECRET ou DATA_ENCRYPTION_KEY com pelo menos 32 bytes');
    this.name = 'SessionConfigurationError';
  }
}

function getSessionKey() {
  const secret = process.env.SESSION_SECRET ?? process.env.DATA_ENCRYPTION_KEY;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    return null;
  }
  return createHmac('sha256', secret)
    .update('clube-das-leitoras:session-signing:v1')
    .digest();
}

export function createSessionToken(user: Pick<SessionTokenData, 'id' | 'email' | 'role'>) {
  const sessionKey = getSessionKey();
  if (!sessionKey) throw new SessionConfigurationError();

  const payload: SessionTokenData = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', sessionKey)
    .update(encodedPayload)
    .digest('base64url');

  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): SessionTokenData | null {
  const sessionKey = getSessionKey();
  if (!sessionKey) return null;
  if (token.length > 4096) return null;

  const [encodedPayload, encodedSignature, extraPart] = token.split('.');
  if (!encodedPayload || !encodedSignature || extraPart !== undefined) return null;

  try {
    const expectedSignature = createHmac('sha256', sessionKey)
      .update(encodedPayload)
      .digest();
    const providedSignature = Buffer.from(encodedSignature, 'base64url');
    if (
      providedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(providedSignature, expectedSignature)
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Partial<SessionTokenData>;
    if (
      typeof payload.id !== 'string' ||
      payload.id.length === 0 ||
      typeof payload.email !== 'string' ||
      payload.email.length === 0 ||
      typeof payload.role !== 'string' ||
      payload.role.length === 0 ||
      typeof payload.exp !== 'number' ||
      !Number.isFinite(payload.exp) ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return payload as SessionTokenData;
  } catch {
    return null;
  }
}
