import { Router } from 'express';
import { VideoController } from './video.controller.js';

export const videoRouter = Router();

videoRouter.get('/', VideoController.getFeed);
videoRouter.get('/:videoId', VideoController.getVideoById);
videoRouter.get('/:videoId/status', VideoController.getVideoStatus);
