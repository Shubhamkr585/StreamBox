import { Router } from 'express';
import { ProgressController } from './progress.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';

export const progressRouter = Router();

progressRouter.put('/:videoId/progress', authenticate, ProgressController.updateProgress);
progressRouter.get('/:videoId/progress', authenticate, ProgressController.getProgress);
progressRouter.get('/continue-watching', authenticate, ProgressController.getContinueWatching);
