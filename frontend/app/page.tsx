'use client';

import { useState, useEffect } from 'react';
import { api, Video } from '../lib/api';
import { VideoCard } from '../components/VideoCard';
import { ContinueWatching } from '../components/ContinueWatching';
import { Loader2, ArrowRight, Layers, Zap, Database, Server } from 'lucide-react';

export default function HomePage() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchFeed = async (cursor?: string | null) => {
    try {
      const res = await api.getFeed(12, cursor);
      if (cursor) {
        setVideos((prev) => [...prev, ...res.videos]);
      } else {
        setVideos(res.videos);
      }
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } catch (err) {
      console.warn('[Feed] Error loading video feed:', err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchFeed();
  }, []);

  const handleLoadMore = () => {
    if (!hasMore || loadingMore || !nextCursor) return;
    setLoadingMore(true);
    fetchFeed(nextCursor);
  };

  return (
    <div>
      {/* System Architecture Highlights Banner */}
      <div className="mb-8 rounded-2xl border border-blue-500/20 bg-gradient-to-r from-blue-950/40 via-indigo-950/30 to-black p-6 backdrop-blur-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-400 border border-blue-500/20 mb-2">
              <Zap className="h-3.5 w-3.5" />
              Production Video Infrastructure
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Asynchronous Adaptive Bitrate Streaming
            </h1>
            <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
              Videos bypass API servers via direct presigned S3 uploads, transcode asynchronously into multi-resolution HLS renditions with BullMQ workers, and stream with adaptive quality switching.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs text-zinc-300">
            <div className="flex items-center gap-2 rounded-lg bg-white/5 p-2.5 border border-white/5">
              <Server className="h-4 w-4 text-blue-400" />
              <span>Direct S3 Presigned URLs</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-white/5 p-2.5 border border-white/5">
              <Layers className="h-4 w-4 text-indigo-400" />
              <span>FFmpeg Multi-Res HLS</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-white/5 p-2.5 border border-white/5">
              <Zap className="h-4 w-4 text-amber-400" />
              <span>BullMQ Background Queue</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-white/5 p-2.5 border border-white/5">
              <Database className="h-4 w-4 text-emerald-400" />
              <span>Redis Cache & Keyset Feed</span>
            </div>
          </div>
        </div>
      </div>

      {/* Continue Watching Section (Milestone 7) */}
      <ContinueWatching />

      {/* Main Video Feed (Milestone 5) */}
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-bold text-white tracking-tight">Recommended Streams</h2>
        <span className="text-xs text-zinc-500 font-medium">Cursor Keyset Indexed</span>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
        </div>
      ) : videos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/5 p-12 text-center">
          <Layers className="h-12 w-12 text-zinc-600 mb-3" />
          <h3 className="text-base font-semibold text-white">No Transcoded Videos Yet</h3>
          <p className="text-sm text-zinc-400 mt-1 max-w-sm">
            Be the first to upload a video! It will be transcoded into adaptive HLS streams in real-time.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      )}

      {/* Cursor Pagination Load More (Milestone 5.2) */}
      {hasMore && (
        <div className="mt-10 flex justify-center">
          <button
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-6 py-3 text-sm font-semibold text-white transition-all disabled:opacity-50"
          >
            {loadingMore ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                <span>Loading Next Keyset Page...</span>
              </>
            ) : (
              <>
                <span>Load More Streams</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
