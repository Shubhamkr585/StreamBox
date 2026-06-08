import { Request, Response, NextFunction } from 'express';
import { VideoService } from './video.service.js';

export class VideoController {
  static async getFeed(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string || '20', 10);
      const cursor = req.query.cursor as string | undefined;

      const result = await VideoService.getFeed(limit, cursor);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async getVideoById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const videoId = Array.isArray(req.params.videoId) ? req.params.videoId[0] : req.params.videoId;
      const video = await VideoService.getVideoById(videoId);
      res.status(200).json({ video });
    } catch (err) {
      next(err);
    }
  }

  static async getVideoStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const videoId = Array.isArray(req.params.videoId) ? req.params.videoId[0] : req.params.videoId;
      const status = await VideoService.getVideoStatus(videoId);
      res.status(200).json(status);
    } catch (err) {
      next(err);
    }
  }
}
