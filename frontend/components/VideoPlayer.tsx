'use client';

import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Settings,
  RotateCcw,
} from 'lucide-react';
import { useWatchProgress } from '../hooks/useWatchProgress';
import { api } from '../lib/api';
import { formatDuration } from '../lib/utils';

interface VideoPlayerProps {
  videoId: string;
  src: string;
  title: string;
  isAuthenticated: boolean;
}

export function VideoPlayer({ videoId, src, title, isAuthenticated }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [levels, setLevels] = useState<{ id: number; height: number; bitrate: number }[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1); // -1 = Auto ABR
  const [showSettings, setShowSettings] = useState(false);
  const [resumedPrompt, setResumedPrompt] = useState<number | null>(null);

  const { saveProgress } = useWatchProgress(videoId, isAuthenticated);

  // Initialize HLS.js (Milestone 4.5)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

    if (Hls.isSupported()) {
      const hls = new Hls({
        capLevelToPlayerSize: true, // Auto-select best quality for viewport
        autoStartLoad: true,
      });
      hlsRef.current = hls;

      hls.loadSource(src);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const parsedLevels = data.levels.map((lvl, index) => ({
          id: index,
          height: lvl.height,
          bitrate: lvl.bitrate,
        }));
        setLevels(parsedLevels);
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
        console.log(`[HLS] Switched to rendition level: ${data.level}`);
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              console.warn('[HLS] Network error encountered, attempting recovery...');
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              console.warn('[HLS] Media error encountered, recovering media...');
              hls.recoverMediaError();
              break;
            default:
              hls.destroy();
              break;
          }
        }
      });

      return () => {
        hls.destroy();
      };
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // Native Apple HLS (Safari / iOS)
      video.src = src;
    }
  }, [src]);

  // Restore Watch Progress on Mount (Milestone 7.2 & 7.4)
  useEffect(() => {
    if (!isAuthenticated) return;

    api.getProgress(videoId)
      .then((res) => {
        if (res.hasProgress && res.positionSeconds > 5 && res.positionSeconds < res.durationSeconds * 0.95) {
          setResumedPrompt(res.positionSeconds);
        }
      })
      .catch((err) => console.warn('[Progress] Could not fetch saved progress:', err));
  }, [videoId, isAuthenticated]);

  const handleApplyResume = () => {
    if (videoRef.current && resumedPrompt) {
      videoRef.current.currentTime = resumedPrompt;
      setResumedPrompt(null);
    }
  };

  // Video Event Listeners
  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
      saveProgress(video.currentTime, video.duration, true); // Save on pause
    }
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    setCurrentTime(video.currentTime);
    saveProgress(video.currentTime, video.duration, false); // Throttled progress save
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const newTime = parseFloat(e.target.value);
    video.currentTime = newTime;
    setCurrentTime(newTime);
    saveProgress(newTime, video.duration, true);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const val = parseFloat(e.target.value);
    video.volume = val;
    setVolume(val);
    setIsMuted(val === 0);
  };

  const toggleFullscreen = () => {
    const container = containerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      container.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  // Switch ABR Quality Level
  const handleQualityChange = (levelId: number) => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelId;
      setCurrentLevel(levelId);
      setShowSettings(false);
    }
  };

  // Save Progress on Page Unload (Section 7.4)
  useEffect(() => {
    const handleUnload = () => {
      const video = videoRef.current;
      if (video) {
        saveProgress(video.currentTime, video.duration, true);
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [saveProgress]);

  return (
    <div
      ref={containerRef}
      className="group relative aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-2xl border border-white/10"
    >
      <video
        ref={videoRef}
        className="h-full w-full object-contain cursor-pointer"
        onClick={togglePlay}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={() => setDuration(videoRef.current?.duration || 0)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        playsInline
      />

      {/* Resume Playback Prompt Banner */}
      {resumedPrompt !== null && (
        <div className="absolute top-4 left-4 z-40 flex items-center gap-3 rounded-xl bg-blue-900/80 px-4 py-2.5 backdrop-blur-md border border-blue-500/40 shadow-xl animate-fade-in">
          <RotateCcw className="h-4 w-4 text-blue-300 animate-spin-reverse" />
          <span className="text-xs text-white">
            Resume from <strong>{formatDuration(resumedPrompt)}</strong>?
          </span>
          <button
            onClick={handleApplyResume}
            className="rounded bg-blue-500 px-2 py-1 text-xs font-bold text-white hover:bg-blue-400 transition-colors"
          >
            Resume
          </button>
          <button
            onClick={() => setResumedPrompt(null)}
            className="text-xs text-zinc-300 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Player Controls Overlay */}
      <div className="absolute inset-0 flex flex-col justify-between p-4 opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-t from-black/90 via-transparent to-black/40 pointer-events-none">
        <div className="pointer-events-auto">
          <h2 className="text-sm font-semibold text-white drop-shadow-md">{title}</h2>
        </div>

        <div className="pointer-events-auto flex flex-col gap-2">
          {/* Seek Bar */}
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={handleSeek}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/30 accent-blue-500 transition-all hover:h-2"
          />

          <div className="flex items-center justify-between text-white">
            <div className="flex items-center gap-4">
              <button onClick={togglePlay} className="hover:text-blue-400 transition-colors">
                {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
              </button>

              <div className="flex items-center gap-2">
                <button onClick={toggleMute} className="hover:text-blue-400 transition-colors">
                  {isMuted || volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="h-1 w-16 cursor-pointer appearance-none rounded-lg bg-white/30 accent-blue-500"
                />
              </div>

              <span className="text-xs font-medium text-zinc-300">
                {formatDuration(currentTime)} / {formatDuration(duration)}
              </span>
            </div>

            <div className="flex items-center gap-3 relative">
              {/* Quality Selector (Adaptive Bitrate) */}
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-xs font-semibold hover:bg-white/20 transition-colors"
                title="Adaptive Quality Settings"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>
                  {currentLevel === -1
                    ? 'Auto (ABR)'
                    : `${levels.find((l) => l.id === currentLevel)?.height}p`}
                </span>
              </button>

              {/* Quality Settings Dropdown Menu */}
              {showSettings && (
                <div className="absolute bottom-10 right-0 z-50 flex flex-col rounded-xl border border-white/10 bg-zinc-900/95 p-2 shadow-2xl backdrop-blur-md min-w-[140px]">
                  <span className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Quality (HLS)
                  </span>
                  <button
                    onClick={() => handleQualityChange(-1)}
                    className={`rounded px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                      currentLevel === -1 ? 'bg-blue-600 text-white' : 'text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    Auto (Adaptive)
                  </button>
                  {levels.map((lvl) => (
                    <button
                      key={lvl.id}
                      onClick={() => handleQualityChange(lvl.id)}
                      className={`rounded px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                        currentLevel === lvl.id ? 'bg-blue-600 text-white' : 'text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      {lvl.height}p ({Math.round(lvl.bitrate / 1000)}k)
                    </button>
                  ))}
                </div>
              )}

              <button onClick={toggleFullscreen} className="hover:text-blue-400 transition-colors">
                <Maximize className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
