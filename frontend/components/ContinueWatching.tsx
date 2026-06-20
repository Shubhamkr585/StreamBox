'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Play, History } from 'lucide-react';
import { api, ContinueWatchingItem } from '../lib/api';
import { formatDuration } from '../lib/utils';

export function ContinueWatching() {
  const [items, setItems] = useState<ContinueWatchingItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!api.getToken()) {
      setLoading(false);
      return;
    }

    api.getContinueWatching()
      .then((res) => setItems(res.continueWatching || []))
      .catch((err) => console.warn('[ContinueWatching] Could not load items:', err))
      .finally(() => setLoading(false));
  }, []);

  if (loading || items.length === 0) return null;

  return (
    <div className="mb-8">
      <div className="flex items-center gap-2 mb-4">
        <History className="h-5 w-5 text-blue-500" />
        <h2 className="text-lg font-bold text-white tracking-tight">Continue Watching</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/watch/${item.id}`}
            className="group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-white/5 hover:border-blue-500/50 transition-all"
          >
            <div className="relative aspect-video w-full bg-gradient-to-tr from-blue-950 via-slate-900 to-black flex items-center justify-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow-md shadow-blue-500/30 group-hover:scale-110 transition-transform">
                <Play className="h-5 w-5 fill-current pl-0.5" />
              </div>

              {/* Progress bar overlay at bottom */}
              <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-black/60">
                <div
                  className="h-full bg-blue-500 transition-all"
                  style={{ width: `${Math.min(100, Math.max(5, parseFloat(item.progress_percent)))}%` }}
                />
              </div>
            </div>

            <div className="p-3">
              <h4 className="line-clamp-1 text-sm font-semibold text-white group-hover:text-blue-400 transition-colors">
                {item.title}
              </h4>
              <div className="flex items-center justify-between text-xs text-zinc-400 mt-1">
                <span>{formatDuration(item.position_seconds)} / {formatDuration(item.duration_seconds)}</span>
                <span className="text-blue-400 font-medium">{item.progress_percent}%</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
