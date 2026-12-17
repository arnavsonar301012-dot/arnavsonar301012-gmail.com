import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { isBootstrappedAdminEmail } from '../src/shared/validation.ts';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  name: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') {
      return null;
    }
    return parsed.projectId;
  } catch {
    return null;
  }
}

function getFirebaseAdminAuth() {
  const projectId = loadFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase project configuration is missing or not provisioned.');
  }
  const app = getApps().length > 0 ? getApp() : initializeApp({ projectId });
  return getAuth(app);
}

export function isAuthorizedAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  if (isBootstrappedAdminEmail(email)) return true;

  const extra = process.env.ADMIN_EMAILS;
  if (!extra) return false;
  const normalized = email.trim().toLowerCase();
  return extra
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
    .includes(normalized);
}

export async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Please sign in with Google.',
      code: 'AUTH_MISSING',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) {
    res.status(401).json({
      error: 'Invalid authentication token.',
      code: 'AUTH_INVALID',
    });
    return;
  }

  try {
    const auth = getFirebaseAdminAuth();
    const decoded = await auth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({
        error: 'A verified Google account email is required.',
        code: 'EMAIL_UNVERIFIED',
      });
      return;
    }

    const email = decoded.email || '';
    req.authUser = {
      uid: decoded.uid,
      email,
      name: decoded.name || email || 'User',
      emailVerified: Boolean(decoded.email_verified),
      isAdmin: isAuthorizedAdminEmail(email),
    };
    next();
  } catch {
    res.status(401).json({
      error: 'Session expired or invalid. Please sign in again.',
      code: 'AUTH_VERIFICATION_FAILED',
    });
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser || !req.authUser.emailVerified || !req.authUser.isAdmin) {
    res.status(403).json({
      error: 'Administrator access required.',
      code: 'ADMIN_FORBIDDEN',
    });
    return;
  }
  next();
}
