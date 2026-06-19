'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UploadCloud, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatBytes } from '../lib/utils';

export function UploadForm() {
  const router = useRouter();

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedBytes, setUploadedBytes] = useState(0);
  const [stage, setStage] = useState<'idle' | 'requesting_url' | 'uploading' | 'processing' | 'ready' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [processedVideoId, setProcessedVideoId] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      if (!title) {
        setTitle(selected.name.replace(/\.[^/.]+$/, ''));
      }
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title) return;

    if (!api.getToken()) {
      router.push('/login');
      return;
    }

    try {
      setStage('requesting_url');
      setErrorMessage('');

      // Step 1: Request presigned upload URL from backend (Milestone 2.3)
      const { videoId, uploadUrl } = await api.getUploadUrl({
        title,
        description,
        fileName: file.name,
        contentType: file.type || 'video/mp4',
        sizeBytes: file.size,
      });

      setProcessedVideoId(videoId);
      setStage('uploading');

      // Step 2: Upload file directly to S3 / Object Storage (Browser -> S3)
      await api.uploadDirectToS3(uploadUrl, file, (percent, loaded) => {
        setUploadProgress(percent);
        setUploadedBytes(loaded);
      });

      // Step 3: Notify backend upload complete to verify & trigger FFmpeg worker
      setStage('processing');
      await api.completeUpload(videoId);

      // Step 4: Poll status until READY
      pollProcessingStatus(videoId);
    } catch (err: any) {
      setStage('error');
      setErrorMessage(err.message || 'Video upload failed');
    }
  };

  const pollProcessingStatus = (videoId: string) => {
    const interval = setInterval(async () => {
      try {
        const status = await api.getVideoStatus(videoId);
        if (status.isReady) {
          clearInterval(interval);
          setStage('ready');
        } else if (status.status === 'FAILED') {
          clearInterval(interval);
          setStage('error');
          setErrorMessage('Video transcoding failed in worker process.');
        }
      } catch (err) {
        console.warn('Status poll warning:', err);
      }
    }, 2500);
  };

  return (
    <div className="max-w-2xl mx-auto rounded-2xl border border-white/10 bg-white/5 p-8 backdrop-blur-md shadow-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white tracking-tight">Direct Video Upload</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Videos are transferred directly to object storage via presigned URLs and processed asynchronously with BullMQ and FFmpeg.
        </p>
      </div>

      {stage === 'ready' ? (
        <div className="flex flex-col items-center justify-center p-8 text-center rounded-xl border border-green-500/30 bg-green-950/20">
          <CheckCircle className="h-16 w-16 text-green-500 mb-4 animate-bounce" />
          <h2 className="text-xl font-bold text-white">Transcoding Complete!</h2>
          <p className="text-sm text-zinc-400 mt-2 max-w-md">
            Your video has been converted into adaptive multi-bitrate HLS streams (1080p, 720p, 360p) and is ready for playback.
          </p>
          <button
            onClick={() => router.push(`/watch/${processedVideoId}`)}
            className="mt-6 rounded-xl bg-blue-600 hover:bg-blue-500 px-6 py-3 font-semibold text-white shadow-lg shadow-blue-500/30 transition-all"
          >
            Watch Video Now
          </button>
        </div>
      ) : (
        <form onSubmit={handleUpload} className="flex flex-col gap-6">
          {/* File Picker Zone */}
          <div className="relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/20 bg-black/40 p-8 text-center hover:border-blue-500/50 transition-colors">
            <UploadCloud className="h-12 w-12 text-blue-500 mb-3" />
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/x-matroska"
              onChange={handleFileChange}
              disabled={stage !== 'idle' && stage !== 'error'}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
            {file ? (
              <div className="flex flex-col items-center">
                <span className="font-semibold text-white">{file.name}</span>
                <span className="text-xs text-zinc-400 mt-1">{formatBytes(file.size)}</span>
              </div>
            ) : (
              <div>
                <span className="text-sm font-semibold text-white">Choose a video file or drag it here</span>
                <p className="text-xs text-zinc-500 mt-1">MP4, WebM, MOV up to 1GB</p>
              </div>
            )}
          </div>

          {/* Form Inputs */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Distributed Systems with BullMQ"
              required
              disabled={stage !== 'idle' && stage !== 'error'}
              className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary of the video content..."
              disabled={stage !== 'idle' && stage !== 'error'}
              className="w-full rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none resize-none"
            />
          </div>

          {/* Upload & Transcoding Progress Bar */}
          {stage !== 'idle' && (
            <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-black/60 p-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-zinc-300 flex items-center gap-2">
                  <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
                  {stage === 'requesting_url' && 'Authorizing S3 Presigned URL...'}
                  {stage === 'uploading' && `Uploading directly to storage (${uploadProgress}%)`}
                  {stage === 'processing' && 'Worker transcoding to multi-bitrate HLS with FFmpeg...'}
                </span>
                {stage === 'uploading' && file && (
                  <span className="text-zinc-500">
                    {formatBytes(uploadedBytes)} / {formatBytes(file.size)}
                  </span>
                )}
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-indigo-500 transition-all duration-300"
                  style={{
                    width: stage === 'processing' ? '100%' : `${uploadProgress}%`,
                  }}
                />
              </div>
            </div>
          )}

          {stage === 'error' && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/20 p-4 text-xs text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!file || !title || (stage !== 'idle' && stage !== 'error')}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-6 py-3 font-semibold text-white shadow-lg shadow-blue-600/30 transition-all"
          >
            {stage === 'uploading' ? 'Uploading Directly...' : stage === 'processing' ? 'Processing Video...' : 'Start Direct Upload'}
          </button>
        </form>
      )}
    </div>
  );
}
