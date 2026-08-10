import { logger } from '../config/logger';

/**
 * Role that performed a visitor write. Every check-in / check-out audit entry
 * must record this so a future security review can filter specifically for
 * "Admin override" actions — a meaningfully different signal than a normal
 * Front Desk or kiosk (DEVICE) check-in.
 */
export type PerformedByRole = 'ADMIN' | 'FRONT_DESK' | 'DEVICE' | 'HOST' | 'SYSTEM';

export interface AuditEntry {
  organizationId: string;
  action: string;
  performedByUserId?: string | null;
  performedByRole: PerformedByRole;
  visitId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

/**
 * Records an immutable audit entry (retention: 7 years, hard-delete only).
 *
 * TODO: persist via Prisma once the full schema is generated —
 *   await prisma.auditLog.create({ data: entry });
 * Until then, entries are structured-logged so nothing is lost in dev.
 */
export const auditService = {
  async record(entry: AuditEntry): Promise<void> {
    logger.info({ event: 'audit', ...entry }, 'audit log entry');
  },
};
