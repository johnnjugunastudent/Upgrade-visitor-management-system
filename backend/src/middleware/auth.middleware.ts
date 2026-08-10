import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

/**
 * Staff JWT authentication + RBAC middleware.
 *
 * The dashboard and kiosk staff endpoints authenticate with a Bearer access
 * token (see README §6 / INSTRUCTIONS §2). The kiosk's write endpoints use a
 * separate device-token mechanism (`X-Kiosk-Token`) and are not handled here.
 */
export interface AuthUser {
  userId: string;
  email: string;
  role: string; // "ADMIN" | "HOST" | "DEPARTMENT_MANAGER" | "FRONT_DESK" | "SECURITY"
  organizationId: string;
  locationId?: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: 'Missing bearer token.' });
    return;
  }
  try {
    // NOTE: 'dev-secret' fallback is for local development only — production
    // must set JWT_SECRET (see INSTRUCTIONS §2).
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET ?? 'dev-secret') as AuthUser;
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Invalid or expired token.' });
  }
};

/**
 * Restricts a route to specific staff roles.
 * Used e.g. on the emergency evacuation list, which is granted to both
 * SECURITY and FRONT_DESK (orgs without a Security Officer on shift rely on
 * front desk staff to answer "who is in the building right now").
 */
export const requireRole =
  (...roles: string[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Unauthenticated.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: `Requires role: ${roles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
