'use client';

import { useEffect, useRef } from 'react';
import { api } from '../lib/api';

/**
 * Milestone 7: Playback Progress Throttling Hook
 * Saves progress every 10-15s, on pause, seek, and page unload.
 */
export function useWatchProgress(videoId: string, isAuthenticated: boolean) {
  const lastSavedPosition = useRef<number>(0);
  const lastSaveTimestamp = useRef<number>(0);

  const saveProgress = async (currentTime: number, duration: number, force = false) => {
    if (!isAuthenticated || !videoId || duration <= 0) return;

    const now = Date.now();
    const timeDelta = Math.abs(currentTime - lastSavedPosition.current);
    const intervalDelta = now - lastSaveTimestamp.current;

    // Only save if 10 seconds have passed, or 5 seconds of playback progressed, or forced (pause/unload)
    if (force || intervalDelta >= 10000 || timeDelta >= 10) {
      lastSavedPosition.current = currentTime;
      lastSaveTimestamp.current = now;

      try {
        await api.saveProgress(videoId, currentTime, duration);
      } catch (err) {
        console.warn('[Progress] Failed to sync playback progress:', err);
      }
    }
  };

  return { saveProgress };
}
