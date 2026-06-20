'use client';

import { use, useEffect, useState } from 'react';
import { api, Video } from '../../../lib/api';
import { VideoPlayer } from '../../../components/VideoPlayer';
import { useAuth } from '../../../hooks/useAuth';
import { Loader2, Calendar, User, Eye, Info } from 'lucide-react';
import { formatTimeAgo } from '../../../lib/utils';

export default function WatchPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const videoId = resolvedParams.id;

  const { isAuthenticated } = useAuth();
  const [video, setVideo] = useState<Video | null>(null);
  const [hlsUrl, setHlsUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadPlayback() {
      try {
        setLoading(true);
        // Fetch video metadata & authorized playback stream
        const [metaRes, playbackRes] = await Promise.all([
          api.getVideo(videoId),
          api.getPlayback(videoId),
        ]);
        setVideo(metaRes.video);
        setHlsUrl(playbackRes.hlsUrl);
      } catch (err: any) {
        setError(err.message || 'Failed to load video stream');
      } finally {
        setLoading(false);
      }
    }

    if (videoId) {
      loadPlayback();
    }
  }, [videoId]);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (error || !video || !hlsUrl) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-red-500/30 bg-red-950/20 p-12 text-center max-w-lg mx-auto">
        <Info className="h-10 w-10 text-red-400 mb-3" />
        <h2 className="text-lg font-bold text-white">Playback Unavailable</h2>
        <p className="text-sm text-zinc-400 mt-2">{error || 'Video is still being transcoded by BullMQ worker.'}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      {/* Video Stream & Details */}
      <div className="flex-1 flex flex-col gap-4">
        {/* HLS.js Adaptive Video Player */}
        <VideoPlayer
          videoId={video.id}
          src={hlsUrl}
          title={video.title}
          isAuthenticated={isAuthenticated}
        />

        {/* Video Metadata Header */}
        <div className="flex flex-col gap-2 pt-2">
          <h1 className="text-2xl font-bold text-white tracking-tight">{video.title}</h1>

          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 text-xs text-zinc-400">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600/20 text-blue-400 font-bold text-base border border-blue-500/30">
                {(video.owner_name || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col">
                <span className="font-semibold text-white text-sm">{video.owner_name || 'Creator'}</span>
                <span className="text-[11px] text-zinc-500">Verified Publisher</span>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs text-zinc-400">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-zinc-500" />
                <span>{formatTimeAgo(video.created_at)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Eye className="h-4 w-4 text-zinc-500" />
                <span>HLS ABR Stream</span>
              </div>
            </div>
          </div>

          {/* Video Description Box */}
          <div className="rounded-xl border border-white/5 bg-white/5 p-4 text-sm text-zinc-300">
            <p className="whitespace-pre-line leading-relaxed">
              {video.description || 'No description provided for this video.'}
            </p>
          </div>
        </div>
      </div>

      {/* Sidebar: Architectural Specs */}
      <div className="w-full lg:w-80 flex flex-col gap-4">
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-md">
          <h3 className="text-xs font-bold uppercase tracking-wider text-blue-400 mb-3 flex items-center gap-2">
            <Info className="h-4 w-4" />
            Stream Specifications
          </h3>
          <div className="flex flex-col gap-2.5 text-xs text-zinc-300">
            <div className="flex justify-between border-b border-white/5 pb-1.5">
              <span className="text-zinc-500">Protocol</span>
              <span className="font-semibold text-white">Apple HLS (RFC 8216)</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-1.5">
              <span className="text-zinc-500">Max Resolution</span>
              <span className="font-semibold text-white">{video.height}p ({video.width}x{video.height})</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-1.5">
              <span className="text-zinc-500">Video Codec</span>
              <span className="font-semibold text-white">H.264 / AVC (libx264)</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-1.5">
              <span className="text-zinc-500">Audio Codec</span>
              <span className="font-semibold text-white">AAC-LC 48kHz</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-1.5">
              <span className="text-zinc-500">Segment Duration</span>
              <span className="font-semibold text-white">4 seconds (GOP 48)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Progress Sync</span>
              <span className="font-semibold text-emerald-400">10s Throttled UPSERT</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
