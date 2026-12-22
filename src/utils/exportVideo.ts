import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { AsciiStudioEngine } from '../engine/asciiRenderer';
import type { ExportOptions, StudioProject } from '../types/studio';

export interface ExportCallbacks {
  signal: { aborted: boolean };
  onProgress: (progress: number, label?: string) => void;
  onPreviewFrame?: (sourceCanvas: HTMLCanvasElement) => void;
}

export interface ExportResult {
  filename: string;
  mode: 'webcodecs-mp4' | 'mediarecorder';
}

function makeEven(n: number): number {
  return Math.max(2, Math.round(n / 2) * 2);
}

function computeBassEnergyCurve(
  buffer: AudioBuffer,
  totalFrames: number,
  fps: number
): Float32Array {
  const curve = new Float32Array(totalFrames);
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  const sr = buffer.sampleRate;
  const windowSamples = Math.max(256, Math.round(sr / fps));

  // Simple low-pass running average (~180Hz) to isolate bass kick punch
  const alpha = Math.min(1, (2 * Math.PI * 180) / sr);
  let maxVal = 0.0001;

  for (let f = 0; f < totalFrames; f++) {
    const start = Math.floor((f / fps) * sr);
    const end = Math.min(buffer.length, start + windowSamples);
    if (start >= end) {
      curve[f] = 0;
      continue;
    }
    let lp = 0;
    let sumSq = 0;
    const step = 4; // sub-sample for speed
    let count = 0;
    for (let i = start; i < end; i += step) {
      const sample = ch1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i];
      lp += alpha * step * (sample - lp);
      sumSq += lp * lp;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    curve[f] = rms;
    if (rms > maxVal) maxVal = rms;
  }

  // Normalize & soften slightly
  const inv = 1 / Math.max(0.05, maxVal * 0.85);
  let prev = 0;
  for (let f = 0; f < totalFrames; f++) {
    const norm = Math.min(1, curve[f] * inv);
    prev = prev * 0.55 + norm * 0.45;
    curve[f] = prev;
  }
  return curve;
}

async function pickSupportedH264Config(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  const codecs = [
    'avc1.640033', // High L5.1
    'avc1.64002a', // High L4.2
    'avc1.640028', // High L4.0
    'avc1.4d002a', // Main L4.2
    'avc1.42002a', // Baseline L4.2
    'avc1.42001f', // Baseline L3.1
  ];
  for (const codec of codecs) {
    const candidates: VideoEncoderConfig[] = [
      {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        latencyMode: 'quality',
        bitrateMode: 'variable',
      },
      {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
      },
    ];
    for (const cfg of candidates) {
      try {
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res.supported) return res.config ?? cfg;
      } catch {
        // Try next profile
      }
    }
  }
  return null;
}

async function pickSupportedAacConfig(
  sampleRate: number,
  numberOfChannels: number
): Promise<AudioEncoderConfig | null> {
  if (typeof AudioEncoder === 'undefined') return null;
  const cfg: AudioEncoderConfig = {
    codec: 'mp4a.40.2',
    sampleRate,
    numberOfChannels,
    bitrate: 128_000,
  };
  try {
    const res = await AudioEncoder.isConfigSupported(cfg);
    if (res.supported) return res.config ?? cfg;
  } catch {
    // AAC not supported
  }
  return null;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Waits until all B-roll images and custom image are loaded so frame 0..N never flash blank.
 */
async function ensureAllImagesReady(project: StudioProject): Promise<void> {
  const urls = new Set<string>();
  if (project.sourceMode === 'image' && project.customImageUrl) {
    urls.add(project.customImageUrl);
  }
  if (project.extendedBgUrl) urls.add(project.extendedBgUrl);
  if (project.spriteUrl) urls.add(project.spriteUrl);
  if (project.brollEnabled) {
    for (const line of project.lines) {
      if (line.imageUrl) urls.add(line.imageUrl);
    }
  }
  await Promise.all(
    [...urls].map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  );
}

/**
 * High-quality offline frame-by-frame MP4 exporter using WebCodecs + mp4-muxer.
 * Zero dropped frames, exact timestamps, high bitrate, frame-accurate audio energy.
 */
export async function exportVideoOfflineMp4(
  engine: AsciiStudioEngine,
  project: StudioProject,
  outW: number,
  outH: number,
  options: ExportOptions,
  audioUrl: string | null,
  callbacks: ExportCallbacks
): Promise<ExportResult | null> {
  const width = makeEven(outW);
  const height = makeEven(outH);
  const fps = options.fps;
  const bitrate = options.bitrateMbps * 1_000_000;

  const videoConfig = await pickSupportedH264Config(width, height, fps, bitrate);
  if (!videoConfig) return null;

  let decodedAudio: AudioBuffer | null = null;
  let audioConfig: AudioEncoderConfig | null = null;

  if (options.includeAudio && audioUrl) {
    callbacks.onProgress(0, 'Đang giải mã âm thanh...');
    try {
      const resp = await fetch(audioUrl);
      const arrBuf = await resp.arrayBuffer();
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const decodeCtx = new Ctx();
      try {
        decodedAudio = await decodeCtx.decodeAudioData(arrBuf);
      } finally {
        decodeCtx.close().catch(() => {});
      }

      if (decodedAudio) {
        const channels = Math.min(2, decodedAudio.numberOfChannels);
        audioConfig = await pickSupportedAacConfig(decodedAudio.sampleRate, channels);
        if (!audioConfig) {
          // Browser lacks AAC encoding — return null so caller falls back to WebM/VP9 WITH audio
          return null;
        }
      }
    } catch {
      decodedAudio = null;
      audioConfig = null;
    }
  }

  callbacks.onProgress(0, 'Đang chuẩn bị hình ảnh & phông chữ...');
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  await ensureAllImagesReady(project);

  // Preload inside engine cache too
  const brollUrls = project.lines.map((l) => l.imageUrl).filter(Boolean);
  if (project.extendedBgUrl) brollUrls.push(project.extendedBgUrl);
  if (project.spriteUrl) brollUrls.push(project.spriteUrl);
  if (brollUrls.length > 0) engine.preloadImages(brollUrls);
  if (project.customImageUrl) engine.setCustomImage(project.customImageUrl);

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = width;
  exportCanvas.height = height;
  const eCtx = exportCanvas.getContext('2d', { alpha: false });
  if (!eCtx) return null;

  const totalFrames = Math.max(1, Math.ceil(project.duration * fps));
  const energyCurve = decodedAudio
    ? computeBassEnergyCurve(decodedAudio, totalFrames, fps)
    : null;

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
    },
    audio:
      decodedAudio && audioConfig
        ? {
            codec: 'aac',
            numberOfChannels: audioConfig.numberOfChannels,
            sampleRate: audioConfig.sampleRate,
          }
        : undefined,
    fastStart: 'in-memory',
  });

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      encoderError = e instanceof Error ? e : new Error(String(e));
    },
  });
  videoEncoder.configure(videoConfig);

  // Encode AAC audio track deterministically from decoded PCM buffer
  if (decodedAudio && audioConfig) {
    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (e) => {
        encoderError = e instanceof Error ? e : new Error(String(e));
      },
    });
    audioEncoder.configure(audioConfig);

    const sr = decodedAudio.sampleRate;
    const chCount = audioConfig.numberOfChannels;
    const maxSamples = Math.min(decodedAudio.length, Math.ceil(project.duration * sr));
    const chunkSize = 4096;
    const planar = new Float32Array(chunkSize * chCount);

    // Feed ONE continuous stream without mid-stream flush() so AAC framing never stutters or clicks
    for (let offset = 0; offset < maxSamples; offset += chunkSize) {
      if (callbacks.signal.aborted || encoderError) break;
      const len = Math.min(chunkSize, maxSamples - offset);
      const dataBuf = len === chunkSize ? planar : new Float32Array(len * chCount);
      for (let ch = 0; ch < chCount; ch++) {
        const src = decodedAudio.getChannelData(Math.min(ch, decodedAudio.numberOfChannels - 1));
        dataBuf.set(src.subarray(offset, offset + len), ch * len);
      }
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: sr,
        numberOfFrames: len,
        numberOfChannels: chCount,
        timestamp: Math.round((offset * 1_000_000) / sr),
        data: dataBuf,
      });
      audioEncoder.encode(audioData);
      audioData.close();

      // Backpressure wait (DO NOT call flush() mid-stream!)
      while (audioEncoder.encodeQueueSize > 20) {
        await new Promise((r) => setTimeout(r, 4));
        if (callbacks.signal.aborted || encoderError) break;
      }
    }
    if (!callbacks.signal.aborted && !encoderError) {
      await audioEncoder.flush();
    }
    audioEncoder.close();
  }

  // Render & encode every video frame sequentially — ZERO dropped frames!
  const frameDurationUs = Math.round(1_000_000 / fps);
  const keyFrameInterval = fps * 3;
  let lastUiUpdate = 0;

  for (let i = 0; i < totalFrames; i++) {
    if (callbacks.signal.aborted) {
      try {
        videoEncoder.close();
      } catch {
        // Ignore close error
      }
      return null;
    }
    if (encoderError) throw encoderError;

    const t = Math.min(project.duration, i / fps);
    const beat = energyCurve
      ? energyCurve[i]
      : Math.pow(Math.sin(t * 4.4) * 0.5 + 0.5, 3) * 0.35;

    engine.render(eCtx, width, height, project, t, beat, false);

    const frame = new VideoFrame(exportCanvas, {
      timestamp: Math.round((i * 1_000_000) / fps),
      duration: frameDurationUs,
    });
    videoEncoder.encode(frame, { keyFrame: i % keyFrameInterval === 0 });
    frame.close();

    // Backpressure: wait briefly so encoder queue never overflows RAM or drops frames
    while (videoEncoder.encodeQueueSize > 6) {
      await new Promise((r) => setTimeout(r, 8));
      if (callbacks.signal.aborted) {
        try {
          videoEncoder.close();
        } catch {
          // Ignore
        }
        return null;
      }
    }

    // Throttle preview mirror & React progress updates so encoding stays blazing fast
    const now = performance.now();
    if (now - lastUiUpdate > 120 || i === totalFrames - 1) {
      lastUiUpdate = now;
      callbacks.onPreviewFrame?.(exportCanvas);
      callbacks.onProgress((i + 1) / totalFrames, `Đang xuất khung hình ${i + 1}/${totalFrames}...`);
      // Yield one tick so UI stays responsive & cancel button clicks immediately
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  callbacks.onProgress(0.99, 'Đang đóng gói tệp MP4...');
  await videoEncoder.flush();
  videoEncoder.close();

  if (callbacks.signal.aborted) return null;

  muxer.finalize();
  const mp4Blob = new Blob([target.buffer], { type: 'video/mp4' });
  const filename = `${project.name.toLowerCase().replace(/\s+/g, '-') || 'ascii-video'}-${options.resolution}-${fps}fps.mp4`;
  triggerDownload(mp4Blob, filename);

  return { filename, mode: 'webcodecs-mp4' };
}
