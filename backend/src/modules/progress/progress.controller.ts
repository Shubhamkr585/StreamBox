import { Request, Response, NextFunction } from 'express';
import { ProgressService } from './progress.service.js';

export class ProgressController {
  static async updateProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const videoId = Array.isArray(req.params.videoId) ? req.params.videoId[0] : req.params.videoId;
      const { positionSeconds, durationSeconds } = req.body;

      if (positionSeconds === undefined || durationSeconds === undefined) {
        res.status(400).json({ error: 'positionSeconds and durationSeconds are required' });
        return;
      }

      const progress = await ProgressService.updateProgress(
        req.user.id,
        videoId,
        Number(positionSeconds),
        Number(durationSeconds)
      );

      res.status(200).json({ progress });
    } catch (err) {
      next(err);
    }
  }

  static async getProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const videoId = Array.isArray(req.params.videoId) ? req.params.videoId[0] : req.params.videoId;
      const progress = await ProgressService.getProgress(req.user.id, videoId);
      res.status(200).json(progress);
    } catch (err) {
      next(err);
    }
  }

  static async getContinueWatching(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const limit = parseInt(req.query.limit as string || '10', 10);
      const items = await ProgressService.getContinueWatching(req.user.id, limit);
      res.status(200).json({ continueWatching: items });
    } catch (err) {
      next(err);
    }
  }
}
