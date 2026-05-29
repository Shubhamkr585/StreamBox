import { Request, Response, NextFunction } from 'express';
import { UploadService } from './upload.service.js';

export class UploadController {
  static async getUploadUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { title, description, fileName, contentType, sizeBytes } = req.body;
      const result = await UploadService.generateUploadUrl(req.user.id, {
        title,
        description,
        fileName,
        contentType,
        sizeBytes: Number(sizeBytes),
      });

      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async completeUpload(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const videoId = Array.isArray(req.params.videoId) ? req.params.videoId[0] : req.params.videoId;
      const result = await UploadService.completeUpload(videoId, req.user.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
}
