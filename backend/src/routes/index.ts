import { Router } from 'express';
import locationRouter from './location.routes';

const router = Router();

router.use('/locations', locationRouter);

export { router as apiRouter };
