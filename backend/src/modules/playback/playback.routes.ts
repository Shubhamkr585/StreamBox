import { Router } from 'express';
import { PlaybackController } from './playback.controller.js';

export const playbackRouter = Router();

playbackRouter.get('/:videoId', PlaybackController.getPlayback);
