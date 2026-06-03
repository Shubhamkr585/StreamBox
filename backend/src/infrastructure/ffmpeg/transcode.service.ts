import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

// Dynamically resolve ffmpeg and ffprobe paths, supporting static packages or system binary
function resolveBinary(pkgName: string, binName: string): string {
  try {
    const pkg = require(pkgName);
    const resolvedPath = pkg.path || pkg;
    if (typeof resolvedPath === 'string' && fs.existsSync(resolvedPath)) {
      return resolvedPath;
    }
  } catch {}
  return binName; // Fallback to system PATH
}

export const ffmpegPath = resolveBinary('ffmpeg-static', 'ffmpeg');
export const ffprobePath = resolveBinary('ffprobe-static', 'ffprobe');

export interface VideoMetadata {
  duration: number;
  width: number;
  height: number;
  videoCodec?: string;
  audioCodec?: string;
  bitrate?: number;
}

export interface RenditionConfig {
  name: string;
  width: number;
  height: number;
  videoBitrate: string; // e.g., '800k'
  audioBitrate: string; // e.g., '96k'
  maxRate: string;
  bufSize: string;
}

export const TARGET_RENDITIONS: RenditionConfig[] = [
  {
    name: '360p',
    width: 640,
    height: 360,
    videoBitrate: '800k',
    audioBitrate: '96k',
    maxRate: '856k',
    bufSize: '1200k',
  },
  {
    name: '720p',
    width: 1280,
    height: 720,
    videoBitrate: '2500k',
    audioBitrate: '128k',
    maxRate: '2675k',
    bufSize: '3750k',
  },
  {
    name: '1080p',
    width: 1920,
    height: 1080,
    videoBitrate: '5000k',
    audioBitrate: '192k',
    maxRate: '5350k',
    bufSize: '7500k',
  },
];

export class TranscodeService {
  /**
   * Probe source video to get duration, dimensions, and codecs
   */
  static async probe(inputPath: string): Promise<VideoMetadata> {
    return new Promise((resolve, reject) => {
      const args = [
        '-v', 'error',
        '-show_entries', 'format=duration,bit_rate:stream=width,height,codec_name,codec_type',
        '-of', 'json',
        inputPath,
      ];

      const proc = spawn(ffprobePath, args);
      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (d) => (stdout += d.toString()));
      proc.stderr.on('data', (d) => (stderr += d.toString()));

      proc.on('close', (code) => {
        if (code !== 0) {
          return reject(new Error(`ffprobe failed with exit code ${code}: ${stderr}`));
        }

        try {
          const data = JSON.parse(stdout);
          const videoStream = data.streams?.find((s: any) => s.codec_type === 'video') || {};
          const audioStream = data.streams?.find((s: any) => s.codec_type === 'audio') || {};

          const duration = parseFloat(data.format?.duration || '0');
          const width = parseInt(videoStream.width || '1280', 10);
          const height = parseInt(videoStream.height || '720', 10);
          const bitrate = parseInt(data.format?.bit_rate || '0', 10);

          resolve({
            duration,
            width,
            height,
            videoCodec: videoStream.codec_name,
            audioCodec: audioStream.codec_name,
            bitrate,
          });
        } catch (parseErr) {
          reject(parseErr);
        }
      });
    });
  }

  /**
   * Transcode video into multi-bitrate HLS streams with keyframe alignment
   * Generates master.m3u8, variant playlists, and .ts segments
   */
  static async transcodeToHls(
    inputPath: string,
    outputDir: string,
    metadata: VideoMetadata
  ): Promise<{
    masterPlaylistPath: string;
    generatedFiles: string[];
    renditions: RenditionConfig[];
  }> {
    fs.mkdirSync(outputDir, { recursive: true });

    // Select renditions <= source height (avoid upscaling)
    const validRenditions = TARGET_RENDITIONS.filter(
      (r) => r.height <= metadata.height || r.name === '360p'
    );

    // If source is very low res, guarantee at least 360p
    const renditionsToBuild = validRenditions.length > 0 ? validRenditions : [TARGET_RENDITIONS[0]];

    const generatedFiles: string[] = [];

    // Transcode each rendition
    for (const rendition of renditionsToBuild) {
      const renditionDir = path.join(outputDir, rendition.name);
      fs.mkdirSync(renditionDir, { recursive: true });

      const playlistPath = path.join(renditionDir, 'index.m3u8');
      const segmentPattern = path.join(renditionDir, 'segment_%03d.ts');

      await new Promise<void>((resolve, reject) => {
        // FFmpeg args with keyframe alignment (24fps * 2s = 48 GOP)
        const args = [
          '-y',
          '-i', inputPath,
          '-vf', `scale=w=${rendition.width}:h=${rendition.height}:force_original_aspect_ratio=decrease,pad=${rendition.width}:${rendition.height}:(ow-iw)/2:(oh-ih)/2`,
          '-c:v', 'libx264',
          '-profile:v', 'main',
          '-crf', '20',
          '-sc_threshold', '0',
          '-g', '48',
          '-keyint_min', '48',
          '-b:v', rendition.videoBitrate,
          '-maxrate', rendition.maxRate,
          '-bufsize', rendition.bufSize,
          '-c:a', 'aac',
          '-b:a', rendition.audioBitrate,
          '-ar', '48000',
          '-hls_time', '4',
          '-hls_playlist_type', 'vod',
          '-hls_segment_filename', segmentPattern,
          playlistPath,
        ];

        const proc = spawn(ffmpegPath, args);
        let stderr = '';

        proc.stderr.on('data', (d) => (stderr += d.toString()));

        proc.on('close', (code) => {
          if (code !== 0) {
            reject(new Error(`FFmpeg failed for rendition ${rendition.name} (code ${code}): ${stderr.slice(-300)}`));
          } else {
            resolve();
          }
        });
      });

      // Collect generated files for this rendition
      const files = fs.readdirSync(renditionDir);
      for (const file of files) {
        generatedFiles.push(path.join(renditionDir, file));
      }
    }

    // Build Master Playlist (master.m3u8)
    const masterPlaylistPath = path.join(outputDir, 'master.m3u8');
    let masterContent = '#EXTM3U\n#EXT-X-VERSION:3\n';

    for (const rendition of renditionsToBuild) {
      const bandwidth = parseInt(rendition.videoBitrate) * 1000 + parseInt(rendition.audioBitrate) * 1000;
      masterContent += `#EXT-X-STREAM-INF:BANDWIDTH=${bandwidth},RESOLUTION=${rendition.width}x${rendition.height},NAME="${rendition.name}"\n`;
      masterContent += `${rendition.name}/index.m3u8\n`;
    }

    fs.writeFileSync(masterPlaylistPath, masterContent, 'utf8');
    generatedFiles.push(masterPlaylistPath);

    return {
      masterPlaylistPath,
      generatedFiles,
      renditions: renditionsToBuild,
    };
  }
}
