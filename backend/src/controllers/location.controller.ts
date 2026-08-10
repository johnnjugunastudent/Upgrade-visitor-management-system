import type { Request, Response } from 'express';

/**
 * Emergency evacuation list — "who's in the building right now".
 *
 * Access: SECURITY + FRONT_DESK (see location.routes.ts). Front desk is
 * granted read access because in orgs without a Security Officer on shift
 * they are the staff who must answer an evacuation question in real time.
 *
 * Tenancy: this is a staff-facing read. It is ALWAYS scoped to the acting
 * user's own organization — `bypassTenancy` is for admin cross-tenant
 * reads/reporting only and never applies here (see Architecture Decision 6
 * in README.md).
 *
 * NOTE: the skeleton schema does not yet define Location/Visit models, so
 * this returns an empty report. Once Phase 2/5 models land, replace the
 * body below with a prisma.visit.findMany query scoped to
 * { locationId, status: 'CHECKED_IN', organizationId: user.organizationId }
 * and group by department name.
 */
export const locationController = {
  async getEvacuation(req: Request, res: Response): Promise<void> {
    const { id: locationId } = req.params;
    const user = req.user;
    if (!user) {
      res.status(401).json({ success: false, error: 'Unauthenticated.' });
      return;
    }

    res.json({
      success: true,
      data: {
        locationId,
        generatedAt: new Date().toISOString(),
        groups: [],
        totalCheckedIn: 0,
      },
    });
  },
};
