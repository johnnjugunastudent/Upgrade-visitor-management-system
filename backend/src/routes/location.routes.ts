import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { locationController } from '../controllers/location.controller';

const router = Router();

// GET /api/locations/:id/evacuation — emergency evacuation list.
// Granted to SECURITY (spec) and FRONT_DESK (Part 2 of the Front Desk task)
// so receptionists can answer "who is in the building right now" when no
// Security Officer is on shift.
router.get(
  '/:id/evacuation',
  authenticate,
  requireRole('SECURITY', 'FRONT_DESK'),
  locationController.getEvacuation,
);

export default router;
