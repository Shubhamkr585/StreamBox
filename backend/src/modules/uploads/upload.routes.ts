import { Router } from 'express';
import { UploadController } from './upload.controller.js';
import { authenticate } from '../../middleware/auth.middleware.js';

export const uploadRouter = Router();

uploadRouter.post('/upload-url', authenticate, UploadController.getUploadUrl);
uploadRouter.post('/:videoId/complete', authenticate, UploadController.completeUpload);
