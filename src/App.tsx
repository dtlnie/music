import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, AlertCircle } from 'lucide-react';
import { CodeIntroModal } from './components/CodeIntroModal';
import { ExportModal } from './components/ExportModal';
import { InspectorPanel } from './components/InspectorPanel';
import { LyricsTimeline } from './components/LyricsTimeline';
import { PresetSidebar } from './components/PresetSidebar';
import { TopBar } from './components/TopBar';
import { ASPECT_RATIOS, clonePreset, USER_FALLING_SONG_NAME, USER_FALLING_SONG_URL, USER_SONG_NAME, USER_SONG_URL } from './data/presets';
import { AsciiStudioEngine } from './engine/asciiRenderer';
import type {
  AspectRatioId,
  AsciiSettings,
  ExportOptions,
  ImageSettings,
  LyricLine,
  LyricSettings,
  MotionSettings,
  StudioProject,
} from './types/studio';
import { exportVideoOfflineMp4 } from './utils/exportVideo';
import { clearProjectLocal, downloadProjectJson, loadProjectLocal, saveProjectLocal } from './utils/storage';

function pickSupportedMimeType(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', ext: 'webm' };
}

export default function App() {
  const [project, setProject] = useState<StudioProject>(() => loadProjectLocal() ?? clonePreset('song-noi-vuc'));
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(() => {
    const saved = loadProjectLocal();
    return saved?.defaultAudioUrl ?? USER_FALLING_SONG_URL;
  });
  const [audioName, setAudioName] = useState<string | null>(() => {
    const saved = loadProjectLocal();
    return saved?.defaultAudioName ?? USER_FALLING_SONG_NAME;
  });
  const [isMuted, setIsMuted] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Export modal state
  const [exportOpen, setExportOpen] = useState(false);
  const [codeIntroOpen, setCodeIntroOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastSavedFile, setLastSavedFile] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [syncCursor, setSyncCursor] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Refs for smooth 60fps loop without React re-render stalls
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<AsciiStudioEngine | null>(null);
  const projectRef = useRef(project);
  const isPlayingRef = useRef(isPlaying);
  const timeRef = useRef(currentTime);
  const lastFrameRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef<number>(0);

  // Audio refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqBufRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const mediaDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);

  // Export refs
  const recorderRef = useRef<MediaRecorder | null>(null);
  const exportSignalRef = useRef<{ aborted: boolean }>({ aborted: false });
  const exportRafRef = useRef<number | null>(null);
  const importJsonRef = useRef<HTMLInputElement>(null);

  projectRef.current = project;
  isPlayingRef.current = isPlaying;

  // Lazy create engine once
  if (!engineRef.current && typeof document !== 'undefined') {
    engineRef.current = new AsciiStudioEngine();
  }

  // Keep engine synced with custom image URL & preload all B-roll shots
  useEffect(() => {
    engineRef.current?.setCustomImage(project.customImageUrl);
  }, [project.customImageUrl]);

  useEffect(() => {
    const urls = project.lines.map((l) => l.imageUrl).filter(Boolean);
    if (urls.length > 0) {
      engineRef.current?.preloadImages(urls);
    }
  }, [project.lines]);

  // Persist project changes locally (debounced)
  useEffect(() => {
    const id = window.setTimeout(() => saveProjectLocal(project), 400);
    return () => window.clearTimeout(id);
  }, [project]);

  const aspectSpec = useMemo(
    () => ASPECT_RATIOS.find((a) => a.id === project.aspectRatio) ?? ASPECT_RATIOS[0],
    [project.aspectRatio]
  );

  // Keep native audio element volume & mute synced
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = isMuted;
    el.volume = 1;
  }, [isMuted, audioUrl]);

  // Connect Web Audio pipeline lazily ONLY during video export so preview uses reliable native playback
  const ensureAudioGraph = useCallback(() => {
    const el = audioRef.current;
    if (!el) return null;
    try {
      if (!audioCtxRef.current) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return null;
        const ctx = new Ctx();
        const source = sourceNodeRef.current ?? ctx.createMediaElementSource(el);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        const dest = ctx.createMediaStreamDestination();
        source.connect(analyser);
        analyser.connect(ctx.destination);
        source.connect(dest);

        audioCtxRef.current = ctx;
        sourceNodeRef.current = source;
        analyserRef.current = analyser;
        mediaDestRef.current = dest;
        freqBufRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return {
        ctx: audioCtxRef.current,
        dest: mediaDestRef.current,
        analyser: analyserRef.current,
      };
    } catch {
      return null;
    }
  }, []);

  const readAudioEnergy = useCallback((): number => {
    const analyser = analyserRef.current;
    const buf = freqBufRef.current;
    if (analyser && buf && audioRef.current && !audioRef.current.paused) {
      analyser.getByteFrequencyData(buf);
      let sum = 0;
      const bassBins = Math.min(10, buf.length);
      for (let i = 0; i < bassBins; i++) sum += buf[i];
      return Math.min(1, sum / (bassBins * 255));
    }
    // Gentle simulated rhythmic pulse when previewing without audio file
    if (isPlayingRef.current) {
      const p = Math.sin(timeRef.current * 4.4) * 0.5 + 0.5;
      return Math.pow(p, 3) * 0.35;
    }
    return 0;
  }, []);

  // Main live preview animation loop
  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) lastFrameRef.current = now;
      const dt = Math.min(0.08, Math.max(0, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      const proj = projectRef.current;
      const audioEl = audioRef.current;

      if (isPlayingRef.current && !isExporting) {
        if (audioEl && audioUrl && !audioEl.paused && !audioEl.ended) {
          timeRef.current = audioEl.currentTime;
        } else {
          timeRef.current += dt;
          if (timeRef.current >= proj.duration) {
            timeRef.current = 0;
          }
        }
      }

      const canvas = canvasRef.current;
      const engine = engineRef.current;
      if (canvas && engine && !isExporting) {
        const spec = ASPECT_RATIOS.find((a) => a.id === proj.aspectRatio) ?? ASPECT_RATIOS[0];
        // Render preview at ~75% scale (e.g. 960×540) for buttery 60fps; export stays full 1080p/720p
        const prevScale = Math.min(1, 960 / Math.max(spec.width, spec.height));
        const pw = Math.round(spec.width * prevScale);
        const ph = Math.round(spec.height * prevScale);
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          engine.render(ctx, canvas.width, canvas.height, proj, timeRef.current, readAudioEnergy(), true);
        }
      }

      if (now - lastUiSyncRef.current > 220 && !isExporting) {
        lastUiSyncRef.current = now;
        setCurrentTime(timeRef.current);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [audioUrl, isExporting, readAudioEnergy]);

  const playNativeAudio = useCallback(
    (forceUnmute = false) => {
      const audioEl = audioRef.current;
      if (!audioEl || !audioUrl) return;
      if (forceUnmute) {
        setIsMuted(false);
        audioEl.muted = false;
      } else {
        audioEl.muted = isMuted;
      }
      audioEl.volume = 1;
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      if (audioEl.error) {
        audioEl.load();
      }
      if (Math.abs(audioEl.currentTime - timeRef.current) > 0.25) {
        try {
          audioEl.currentTime = timeRef.current;
        } catch {
          // Ignore seek before metadata loaded
        }
      }
      setAudioError(null);
      const p = audioEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          setAudioPlaying(false);
          const name = err?.name;
          if (name === 'NotAllowedError') {
            setAudioError('Trình duyệt đang chặn tự phát. Bấm lại để bật nhạc.');
          } else {
            setAudioError('Không phát được tệp nhạc. Hãy thử tải lại tệp MP3.');
          }
        });
      }
    },
    [audioUrl, isMuted]
  );

  const handleTogglePlay = useCallback(() => {
    const audioEl = audioRef.current;
    const shouldPlay = audioEl && audioUrl ? audioEl.paused : !isPlayingRef.current;
    if (audioEl && audioUrl) {
      if (shouldPlay) {
        playNativeAudio(false);
      } else {
        audioEl.pause();
      }
    }
    setIsPlaying(shouldPlay);
  }, [audioUrl, playNativeAudio]);

  const handleStartAudio = useCallback(() => {
    playNativeAudio(true);
    setIsPlaying(true);
  }, [playNativeAudio]);

  const handleSeek = useCallback(
    (t: number) => {
      const clamped = Math.max(0, Math.min(projectRef.current.duration, t));
      timeRef.current = clamped;
      setCurrentTime(clamped);
      if (audioRef.current && audioUrl) {
        audioRef.current.currentTime = clamped;
      }
    },
    [audioUrl]
  );

  const handleRestart = useCallback(() => {
    handleSeek(0);
    setSyncCursor(0);
  }, [handleSeek]);

  // Tap-to-sync helper
  const sortedLines = useMemo(
    () => [...project.lines].sort((a, b) => a.time - b.time),
    [project.lines]
  );

  const handleTapSync = useCallback(() => {
    if (sortedLines.length === 0) return;
    const idx = Math.min(syncCursor, sortedLines.length - 1);
    const targetId = sortedLines[idx].id;
    const stamp = Number(timeRef.current.toFixed(1));
    setProject((prev) => ({
      ...prev,
      lines: prev.lines.map((l) => (l.id === targetId ? { ...l, time: stamp } : l)),
    }));
    setSyncCursor((prev) => (prev + 1 < sortedLines.length ? prev + 1 : 0));
  }, [sortedLines, syncCursor]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSeek(timeRef.current + 2);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(timeRef.current - 2);
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        handleTapSync();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSeek, handleTapSync, handleTogglePlay]);

  // Handlers for updating project cleanly
  const updateImage = useCallback((patch: Partial<ImageSettings>) => {
    setProject((p) => ({ ...p, image: { ...p.image, ...patch } }));
  }, []);
  const updateAscii = useCallback((patch: Partial<AsciiSettings>) => {
    setProject((p) => ({ ...p, ascii: { ...p.ascii, ...patch } }));
  }, []);
  const updateLyrics = useCallback((patch: Partial<LyricSettings>) => {
    setProject((p) => ({ ...p, lyrics: { ...p.lyrics, ...patch } }));
  }, []);
  const updateMotion = useCallback((patch: Partial<MotionSettings>) => {
    setProject((p) => ({ ...p, motion: { ...p.motion, ...patch } }));
  }, []);
  const updateLines = useCallback((lines: LyricLine[]) => {
    setProject((p) => ({ ...p, lines }));
  }, []);
  const updateBrollEnabled = useCallback((enabled: boolean) => {
    setProject((p) => ({ ...p, brollEnabled: enabled }));
  }, []);

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const fresh = clonePreset(presetId);
      setProject((prev) => ({
        ...fresh,
        aspectRatio: prev.aspectRatio,
      }));
      if (fresh.defaultAudioUrl && fresh.defaultAudioUrl !== audioUrl) {
        if (audioUrl && audioUrl.startsWith('blob:')) URL.revokeObjectURL(audioUrl);
        setAudioUrl(fresh.defaultAudioUrl);
        setAudioName(fresh.defaultAudioName ?? USER_SONG_NAME);
        setAudioError(null);
      }
      if (audioRef.current) {
        try {
          audioRef.current.currentTime = 0;
        } catch {
          // Ignore seek before metadata loaded
        }
      }
      handleSeek(0);
      setSyncCursor(0);
    },
    [audioUrl, handleSeek]
  );

  const handleResetCurrentPreset = useCallback(() => {
    const fresh = clonePreset(project.id);
    setProject((prev) => ({
      ...prev,
      image: fresh.image,
    }));
  }, [project.id]);

  const handleUploadImage = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setProject((prev) => ({
        ...prev,
        sourceMode: 'image',
        customImageUrl: dataUrl,
        extendedBgUrl: undefined,
        spriteUrl: undefined,
        image: {
          ...prev.image,
          offsetX: 0,
          offsetY: 0,
          zoom: 1.0,
        },
      }));
    };
    reader.readAsDataURL(file);
  }, []);

  const handleClearImage = useCallback(() => {
    setProject((prev) => ({
      ...prev,
      sourceMode: 'preset',
      customImageUrl: null,
    }));
  }, []);

  const handleUploadAudio = useCallback(
    (file: File) => {
      if (audioUrl && audioUrl.startsWith('blob:')) URL.revokeObjectURL(audioUrl);
      const url = URL.createObjectURL(file);
      setAudioUrl(url);
      setAudioName(file.name);
      setAudioError(null);
      setAudioPlaying(false);
      setIsMuted(false);
      setIsPlaying(false);
      timeRef.current = 0;
      setCurrentTime(0);
    },
    [audioUrl]
  );

  const handleClearAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (audioUrl && audioUrl.startsWith('blob:')) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioName(null);
    setAudioPlaying(false);
    setAudioError(null);
  }, [audioUrl]);

  const handleAudioMetadata = useCallback(() => {
    const dur = audioRef.current?.duration;
    if (dur && Number.isFinite(dur) && dur > 3) {
      setProject((prev) => ({ ...prev, duration: Math.min(240, Math.round(dur)) }));
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((m) => {
      if (audioRef.current) audioRef.current.muted = !m;
      return !m;
    });
  }, []);

  const handleAspectChange = useCallback((ratio: AspectRatioId) => {
    setProject((prev) => ({ ...prev, aspectRatio: ratio }));
  }, []);

  const handleSnapshotPng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx && engineRef.current) {
      engineRef.current.render(ctx, canvas.width, canvas.height, projectRef.current, timeRef.current, readAudioEnergy(), false);
    }
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '-') || 'ascii-frame'}.png`;
    a.click();
  }, [project.name, readAudioEnergy]);

  const handleImportJsonFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as StudioProject;
        if (parsed && parsed.image && parsed.ascii && parsed.lyrics && parsed.motion) {
          setProject(parsed);
          handleSeek(0);
        }
      } catch {
        // Ignore invalid JSON file
      }
    };
    reader.readAsText(file);
  }, [handleSeek]);

  const handleFactoryReset = useCallback(() => {
    clearProjectLocal();
    const fresh = clonePreset('song-noi-vuc');
    if (audioUrl && audioUrl.startsWith('blob:')) URL.revokeObjectURL(audioUrl);
    if (audioRef.current) {
      audioRef.current.pause();
      try {
        audioRef.current.currentTime = 0;
      } catch {
        // Ignore seek before metadata loaded
      }
    }
    setProject(fresh);
    setAudioUrl(fresh.defaultAudioUrl ?? USER_FALLING_SONG_URL);
    setAudioName(fresh.defaultAudioName ?? USER_FALLING_SONG_NAME);
    setIsMuted(false);
    setAudioPlaying(false);
    setAudioError(null);
    setSyncCursor(0);
    timeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(true);
    setToastMsg('Đã khôi phục cài đặt gốc');
    window.setTimeout(() => setToastMsg(null), 2600);
  }, [audioUrl]);

  // High-quality offline WebCodecs MP4 export (zero dropped frames), with optimized MediaRecorder fallback
  const handleStartExport = useCallback(
    async (options: ExportOptions) => {
      if (!engineRef.current) return;

      setExportError(null);
      setLastSavedFile(null);
      setIsExporting(true);
      setIsPlaying(false);
      setExportProgress(0);
      setExportStatus('Đang khởi tạo bộ xuất video...');
      exportSignalRef.current = { aborted: false };
      if (audioRef.current) audioRef.current.pause();

      const proj = projectRef.current;
      const spec = ASPECT_RATIOS.find((a) => a.id === proj.aspectRatio) ?? ASPECT_RATIOS[0];
      const scale = options.resolution === '1080p' ? 1.5 : 1;
      const outW = Math.round((spec.width * scale) / 2) * 2;
      const outH = Math.round((spec.height * scale) / 2) * 2;
      const previewCtx = canvasRef.current?.getContext('2d') ?? null;

      // 1) Preferred path: Offline WebCodecs + mp4-muxer (100% crisp, ZERO dropped frames!)
      if (typeof VideoEncoder !== 'undefined') {
        try {
          const result = await exportVideoOfflineMp4(
            engineRef.current,
            proj,
            outW,
            outH,
            options,
            audioUrl,
            {
              signal: exportSignalRef.current,
              onProgress: (p, label) => {
                setExportProgress(p);
                if (label) setExportStatus(label);
              },
              onPreviewFrame: (srcCanvas) => {
                if (previewCtx && canvasRef.current) {
                  previewCtx.drawImage(
                    srcCanvas,
                    0,
                    0,
                    canvasRef.current.width,
                    canvasRef.current.height
                  );
                }
              },
            }
          );

          if (exportSignalRef.current.aborted) {
            setIsExporting(false);
            setExportProgress(0);
            setExportStatus(null);
            return;
          }

          if (result) {
            setLastSavedFile(result.filename);
            setIsExporting(false);
            setExportProgress(0);
            setExportStatus(null);
            return;
          }
        } catch (err) {
          if (exportSignalRef.current.aborted) {
            setIsExporting(false);
            setExportProgress(0);
            setExportStatus(null);
            return;
          }
          // Fall through cleanly to MediaRecorder fallback on unexpected encoder errors
          console.warn('WebCodecs MP4 export fallback:', err);
        }
      }

      // 2) Fallback: Optimized MediaRecorder (throttled UI, high bitrate)
      if (typeof MediaRecorder === 'undefined') {
        setIsExporting(false);
        setExportStatus(null);
        setExportError('Trình duyệt này chưa hỗ trợ xuất video. Hãy mở bằng Chrome hoặc Edge.');
        return;
      }
      setExportStatus('Đang ghi video (chế độ tương thích)...');

      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = outW;
      exportCanvas.height = outH;
      const eCtx = exportCanvas.getContext('2d');
      if (!eCtx) {
        setIsExporting(false);
        setExportError('Không thể khởi tạo bộ vẽ video.');
        return;
      }

      const canvasStream = exportCanvas.captureStream(options.fps);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      const audioEl = audioRef.current;
      let usingAudio = false;
      if (options.includeAudio && audioEl && audioUrl) {
        const graph = ensureAudioGraph();
        if (graph?.dest) {
          const audioTracks = graph.dest.stream.getAudioTracks();
          if (audioTracks.length > 0) {
            tracks.push(audioTracks[0]);
            usingAudio = true;
          }
        }
        if (!usingAudio) {
          try {
            const capture = (
              audioEl as HTMLAudioElement & { captureStream?: () => MediaStream }
            ).captureStream;
            const captured = capture?.call(audioEl);
            const fallbackTracks = captured?.getAudioTracks() ?? [];
            if (fallbackTracks.length > 0) {
              tracks.push(fallbackTracks[0]);
              usingAudio = true;
            }
          } catch {
            // Export video without audio track if browser blocks stream capture
          }
        }
      }

      const combinedStream = new MediaStream(tracks);
      const { mimeType, ext } = pickSupportedMimeType();
      const chunks: BlobPart[] = [];
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(combinedStream, {
          mimeType,
          videoBitsPerSecond: options.bitrateMbps * 1_000_000,
        });
      } catch {
        recorder = new MediaRecorder(combinedStream);
      }

      recorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const finishPromise = new Promise<void>((resolve) => {
        recorder.onstop = () => {
          if (!exportSignalRef.current.aborted && chunks.length > 0) {
            const blob = new Blob(chunks, { type: mimeType });
            const url = URL.createObjectURL(blob);
            const filename = `${proj.name.toLowerCase().replace(/\s+/g, '-') || 'ascii-video'}-${options.resolution}.${ext}`;
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.click();
            window.setTimeout(() => URL.revokeObjectURL(url), 5000);
            setLastSavedFile(filename);
          }
          resolve();
        };
      });

      // Prepare fonts & reset playback
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      if (usingAudio && audioEl) {
        audioEl.currentTime = 0;
        await audioEl.play().catch(() => {});
      }

      recorder.start(250);
      const startWall = performance.now();
      let lastUiMs = 0;

      const drawStep = () => {
        if (exportSignalRef.current.aborted) {
          if (audioEl) audioEl.pause();
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }
        const elapsedSec = usingAudio && audioEl && !audioEl.paused
          ? audioEl.currentTime
          : (performance.now() - startWall) / 1000;

        const clampedT = Math.min(proj.duration, elapsedSec);
        engineRef.current?.render(eCtx, outW, outH, proj, clampedT, readAudioEnergy(), false);

        const nowMs = performance.now();
        if (nowMs - lastUiMs > 180) {
          lastUiMs = nowMs;
          if (previewCtx && canvasRef.current) {
            previewCtx.drawImage(exportCanvas, 0, 0, canvasRef.current.width, canvasRef.current.height);
          }
          setExportProgress(Math.min(1, clampedT / Math.max(0.1, proj.duration)));
        }
        timeRef.current = clampedT;

        if (elapsedSec >= proj.duration || (usingAudio && audioEl?.ended)) {
          if (audioEl) audioEl.pause();
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }
        exportRafRef.current = requestAnimationFrame(drawStep);
      };

      exportRafRef.current = requestAnimationFrame(drawStep);
      await finishPromise;

      if (exportRafRef.current) cancelAnimationFrame(exportRafRef.current);
      canvasStream.getTracks().forEach((tr) => tr.stop());
      setIsExporting(false);
      setExportProgress(0);
      setExportStatus(null);
    },
    [audioUrl, ensureAudioGraph, readAudioEnergy]
  );

  const handleCancelExport = useCallback(() => {
    exportSignalRef.current.aborted = true;
    if (exportRafRef.current) cancelAnimationFrame(exportRafRef.current);
    if (audioRef.current) audioRef.current.pause();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsExporting(false);
    setExportProgress(0);
    setExportStatus(null);
  }, []);

  const handleStageDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (!file) return;
      if (file.type.startsWith('image/')) {
        handleUploadImage(file);
      } else if (file.type.startsWith('audio/')) {
        handleUploadAudio(file);
      }
    },
    [handleUploadAudio, handleUploadImage]
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0a0a0c] text-[#ececf2] overflow-hidden select-none">
      {/* Hidden audio element for direct native playback (+ Web Audio muxing only on export) */}
      <audio
        ref={audioRef}
        src={audioUrl ?? undefined}
        preload="auto"
        playsInline
        muted={isMuted}
        onLoadedMetadata={handleAudioMetadata}
        onPlay={() => {
          setAudioPlaying(true);
          setAudioError(null);
        }}
        onPause={() => setAudioPlaying(false)}
        onError={() => {
          setAudioPlaying(false);
          setAudioError('Không tải được tệp nhạc.');
        }}
        onEnded={() => {
          setIsPlaying(false);
          setAudioPlaying(false);
          timeRef.current = 0;
          setCurrentTime(0);
        }}
      />
      <input
        ref={importJsonRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportJsonFile(f);
          e.target.value = '';
        }}
      />

      <TopBar
        aspectRatio={project.aspectRatio}
        onAspectChange={handleAspectChange}
        onSnapshotPng={handleSnapshotPng}
        onSaveProject={() => downloadProjectJson(project)}
        onImportProject={() => importJsonRef.current?.click()}
        onFactoryReset={handleFactoryReset}
        onOpenCodeIntro={() => setCodeIntroOpen(true)}
        onOpenExport={() => {
          setExportError(null);
          setLastSavedFile(null);
          setExportStatus(null);
          setExportOpen(true);
        }}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <PresetSidebar
          sourceMode={project.sourceMode}
          activeProjectId={project.id}
          customImageUrl={project.customImageUrl}
          audioName={audioName}
          onSelectPreset={handleSelectPreset}
          onUploadImage={handleUploadImage}
          onClearImage={handleClearImage}
          onUploadAudio={handleUploadAudio}
          onClearAudio={handleClearAudio}
        />

        {/* Center Responsive Video Canvas Stage */}
        <main
          className="flex-1 min-w-0 min-h-0 bg-[#070709] flex items-center justify-center p-5 relative overflow-hidden"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleStageDrop}
        >
          <div
            className="relative rounded-lg overflow-hidden border border-[#22222b] shadow-[0_24px_80px_rgba(0,0,0,0.75)] bg-black flex items-center justify-center"
            style={{
              aspectRatio: `${aspectSpec.width} / ${aspectSpec.height}`,
              maxWidth: '100%',
              maxHeight: '100%',
              width: aspectSpec.width >= aspectSpec.height ? '100%' : 'auto',
              height: aspectSpec.height > aspectSpec.width ? '100%' : 'auto',
            }}
          >
            <canvas
              ref={canvasRef}
              width={aspectSpec.width}
              height={aspectSpec.height}
              onClick={handleTogglePlay}
              className="w-full h-full object-contain cursor-pointer block"
            />

            {audioUrl && !audioPlaying && !isExporting && !audioError && (
              <button
                type="button"
                onClick={handleStartAudio}
                className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#0e0e14]/88 border border-[#2d2d3a] text-xs font-medium text-white backdrop-blur-md hover:border-[#38bdf8]/70 hover:bg-[#14141d] transition-colors shadow-lg whitespace-nowrap cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span>Bấm để phát nhạc</span>
              </button>
            )}

            {audioError && !isExporting && (
              <button
                type="button"
                onClick={handleStartAudio}
                className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#2a1215]/92 border border-[#7f1d1d] text-xs font-medium text-[#fecaca] backdrop-blur-md hover:bg-[#3b171b] transition-colors shadow-lg whitespace-nowrap cursor-pointer"
              >
                <AlertCircle className="w-3.5 h-3.5 text-[#f87171]" />
                <span>{audioError}</span>
              </button>
            )}
          </div>

          {isDragging && (
            <div className="absolute inset-4 rounded-xl border-2 border-dashed border-[#38bdf8] bg-[#0a141d]/80 backdrop-blur-sm flex items-center justify-center pointer-events-none">
              <div className="text-sm font-medium text-white">
                Thả ảnh hoặc tệp nhạc (MP3/WAV) vào đây
              </div>
            </div>
          )}
        </main>

        <InspectorPanel
          project={project}
          currentTime={currentTime}
          onUpdateImage={updateImage}
          onUpdateAscii={updateAscii}
          onUpdateLyrics={updateLyrics}
          onUpdateMotion={updateMotion}
          onUpdateDuration={(dur) => setProject((p) => ({ ...p, duration: dur }))}
          onUpdateLines={updateLines}
          onUpdateBrollEnabled={updateBrollEnabled}
          onResetCurrentPreset={handleResetCurrentPreset}
          onSeek={handleSeek}
        />
      </div>

      <LyricsTimeline
        currentTime={currentTime}
        duration={project.duration}
        isPlaying={isPlaying}
        hasAudio={Boolean(audioUrl)}
        isMuted={isMuted}
        lines={sortedLines}
        onTogglePlay={handleTogglePlay}
        onRestart={handleRestart}
        onSeek={handleSeek}
        onToggleMute={handleToggleMute}
        onTapSync={handleTapSync}
        nextSyncText={sortedLines[syncCursor]?.text ?? null}
      />

      <ExportModal
        isOpen={exportOpen}
        duration={project.duration}
        hasAudio={Boolean(audioUrl)}
        isExporting={isExporting}
        exportProgress={exportProgress}
        exportStatus={exportStatus}
        exportError={exportError}
        lastSavedFile={lastSavedFile}
        onClose={() => setExportOpen(false)}
        onStartExport={handleStartExport}
        onCancelExport={handleCancelExport}
      />

      <CodeIntroModal
        isOpen={codeIntroOpen}
        defaultSongTitle={project.name || 'Hơn Cả Mây Trời'}
        lyricCount={project.lines.length}
        lyricLines={sortedLines}
        onClose={() => setCodeIntroOpen(false)}
      />

      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-md bg-[#161c24]/95 border border-[#38bdf8]/50 text-xs font-medium text-white shadow-xl backdrop-blur-md pointer-events-none">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
