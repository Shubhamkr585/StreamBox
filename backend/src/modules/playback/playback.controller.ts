import { Request, Response, NextFunction } from 'express';
import { PlaybackService } from './playback.service.js';

export class PlaybackController {
  static async getPlayback(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const videoId = Array.isArray(req.params.videoId) ? req.params.videoId[0] : req.params.videoId;
      const playbackInfo = await PlaybackService.getPlaybackInfo(videoId);
      res.status(200).json(playbackInfo);
    } catch (err) {
      next(err);
    }
  }
}
