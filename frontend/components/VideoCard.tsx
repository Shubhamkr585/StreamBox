'use client';

import Link from 'next/link';
import { Play, Clock } from 'lucide-react';
import { Video } from '../lib/api';
import { formatDuration, formatTimeAgo } from '../lib/utils';

export function VideoCard({ video }: { video: Video }) {
  // Generate a distinct visual gradient based on video id hash
  const gradients = [
    'from-blue-900/60 via-slate-900 to-black',
    'from-indigo-900/60 via-zinc-900 to-black',
    'from-cyan-900/60 via-neutral-900 to-black',
    'from-purple-900/60 via-stone-900 to-black',
  ];
  const gradient = gradients[video.id.charCodeAt(0) % gradients.length];

  return (
    <Link href={`/watch/${video.id}`} className="group flex flex-col gap-3">
      {/* Thumbnail Aspect Box */}
      <div className={`relative aspect-video w-full overflow-hidden rounded-xl bg-gradient-to-br ${gradient} border border-white/10 shadow-lg transition-transform duration-300 group-hover:scale-[1.02] group-hover:border-blue-500/50`}>
        {/* Play Icon Overlay */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-500/50">
            <Play className="h-6 w-6 fill-current pl-0.5" />
          </div>
        </div>

        {/* Quality Badges */}
        <div className="absolute top-2 left-2 flex gap-1">
          {video.height >= 1080 && (
            <span className="rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-blue-400 border border-blue-500/30">
              1080p HD
            </span>
          )}
          <span className="rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300 border border-white/10">
            HLS
          </span>
        </div>

        {/* Video Duration Badge */}
        <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded bg-black/80 px-2 py-0.5 text-xs font-semibold text-white">
          <Clock className="h-3 w-3 text-zinc-400" />
          <span>{formatDuration(video.duration_seconds)}</span>
        </div>
      </div>

      {/* Video Details */}
      <div className="flex gap-3 px-1">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600/20 text-blue-400 font-semibold text-sm border border-blue-500/30">
          {(video.owner_name || 'U').charAt(0).toUpperCase()}
        </div>
        <div className="flex flex-col overflow-hidden">
          <h3 className="line-clamp-2 text-sm font-semibold text-white group-hover:text-blue-400 transition-colors">
            {video.title}
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            {video.owner_name || 'StreamBox Creator'}
          </p>
          <div className="flex items-center gap-1 text-[11px] text-zinc-500 mt-0.5">
            <span>Adaptive Bitrate</span>
            <span>•</span>
            <span>{formatTimeAgo(video.created_at)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
