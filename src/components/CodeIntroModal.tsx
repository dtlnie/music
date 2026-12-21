import { CheckCircle2, Code2, Download, Loader2, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  buildIntroSfxEvents,
  CODE_INTRO_PRESETS,
  exportCodeIntroMp4,
  LINE_NUMBER_PRESETS,
  playLiveSfxHit,
  renderCodeIntroFrame,
  type CodeIntroLyricItem,
  type CodeIntroStyleId,
} from '../engine/codeIntroRenderer';

interface CodeIntroModalProps {
  isOpen: boolean;
  defaultSongTitle: string;
  lyricCount: number;
  lyricLines: CodeIntroLyricItem[];
  onClose: () => void;
}

export function CodeIntroModal({
  isOpen,
  defaultSongTitle,
  lyricCount,
  lyricLines,
  onClose,
}: CodeIntroModalProps) {
  const [styleId, setStyleId] = useState<CodeIntroStyleId>('vscode-python');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [duration, setDuration] = useState<number>(5);
  const [startLine, setStartLine] = useState<number>(298);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [liveSound, setLiveSound] = useState<boolean>(false);
  const [songTitle, setSongTitle] = useState(defaultSongTitle);
  const [filename, setFilename] = useState('hon_ca_may_troi.py');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [savedNames, setSavedNames] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sfxCtxRef = useRef<AudioContext | null>(null);
  const lastLoopRef = useRef<number>(-1);
  const playedEventsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (isOpen) {
      setSongTitle(defaultSongTitle);
      setErrorMsg(null);
    } else {
      setLiveSound(false);
    }
  }, [isOpen, defaultSongTitle]);

  // Live looping preview + optional real-time mechanical typing/click SFX
  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;
    const start = performance.now();
    lastLoopRef.current = -1;
    playedEventsRef.current.clear();

    const sfxEvents = buildIntroSfxEvents({
      styleId,
      aspectRatio,
      duration,
      filename,
      songTitle: songTitle.trim() || defaultSongTitle,
      lyricCount,
      lyricLines,
      startLine,
      sfxEnabled,
    });

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      const loopDur = duration + 0.7;
      const totalElapsed = (now - start) / 1000;
      const loopIdx = Math.floor(totalElapsed / loopDur);
      const elapsed = totalElapsed % loopDur;

      if (loopIdx !== lastLoopRef.current) {
        lastLoopRef.current = loopIdx;
        playedEventsRef.current.clear();
      }

      if (liveSound && sfxEnabled && sfxCtxRef.current && sfxCtxRef.current.state === 'running') {
        for (let i = 0; i < sfxEvents.length; i++) {
          const ev = sfxEvents[i];
          if (!playedEventsRef.current.has(i) && elapsed >= ev.time && elapsed < ev.time + 0.12) {
            playedEventsRef.current.add(i);
            playLiveSfxHit(sfxCtxRef.current, ev.kind);
          }
        }
      }

      if (canvas) {
        const targetW = aspectRatio === '9:16' ? 540 : 960;
        const targetH = aspectRatio === '9:16' ? 960 : 540;
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderCodeIntroFrame(
            ctx,
            targetW,
            targetH,
            {
              styleId,
              aspectRatio,
              duration,
              filename,
              songTitle: songTitle.trim() || defaultSongTitle,
              lyricCount,
              lyricLines,
              startLine,
              sfxEnabled,
            },
            Math.min(duration, elapsed)
          );
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isOpen,
    styleId,
    aspectRatio,
    duration,
    filename,
    songTitle,
    defaultSongTitle,
    lyricCount,
    lyricLines,
    startLine,
    sfxEnabled,
    liveSound,
  ]);

  if (!isOpen) return null;

  const ensureLiveAudio = () => {
    if (!sfxCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) sfxCtxRef.current = new Ctx();
    }
    if (sfxCtxRef.current && sfxCtxRef.current.state === 'suspended') {
      sfxCtxRef.current.resume().catch(() => {});
    }
  };

  const handleToggleLiveSound = () => {
    ensureLiveAudio();
    setLiveSound((v) => !v);
    if (!sfxEnabled) setSfxEnabled(true);
  };

  const handleSelectPreset = (id: CodeIntroStyleId) => {
    setStyleId(id);
    const meta = CODE_INTRO_PRESETS.find((p) => p.id === id);
    if (meta) {
      setFilename(meta.defaultFile);
      setStartLine(meta.defaultStartLine);
    }
  };

  const handleDownloadOne = async (targetId: CodeIntroStyleId) => {
    const meta = CODE_INTRO_PRESETS.find((p) => p.id === targetId);
    if (!meta || exportingId) return;
    setErrorMsg(null);
    setLiveSound(false);
    setExportingId(targetId);
    setProgress(0);
    try {
      const file = await exportCodeIntroMp4(
        {
          styleId: targetId,
          aspectRatio,
          duration,
          filename: targetId === styleId ? filename : meta.defaultFile,
          songTitle: songTitle.trim() || defaultSongTitle,
          lyricCount,
          lyricLines,
          startLine: targetId === styleId ? startLine : meta.defaultStartLine,
          sfxEnabled,
        },
        setProgress
      );
      setSavedNames((prev) => (prev.includes(file) ? prev : [...prev, file]));
    } catch {
      setErrorMsg('Không thể xuất clip lúc này. Hãy thử tải lại trên Chrome hoặc Edge.');
    } finally {
      setExportingId(null);
      setProgress(0);
    }
  };

  const handleDownloadAll = async () => {
    if (exportingId) return;
    setErrorMsg(null);
    setLiveSound(false);
    for (const preset of CODE_INTRO_PRESETS) {
      setStyleId(preset.id);
      setExportingId(preset.id);
      setProgress(0);
      try {
        const file = await exportCodeIntroMp4(
          {
            styleId: preset.id,
            aspectRatio,
            duration,
            filename: preset.defaultFile,
            songTitle: songTitle.trim() || defaultSongTitle,
            lyricCount,
            lyricLines,
            startLine: preset.defaultStartLine,
            sfxEnabled,
          },
          setProgress
        );
        setSavedNames((prev) => (prev.includes(file) ? prev : [...prev, file]));
      } catch {
        setErrorMsg('Một bản chưa xuất được. Hãy thử tải từng bản riêng lẻ.');
        break;
      }
    }
    setExportingId(null);
    setProgress(0);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[92vh] rounded-xl border border-[#282834] bg-[#101016] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#1f1f2a] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Code2 className="w-4 h-4 text-[#38bdf8]" />
            <h2 className="text-[15px] font-semibold text-white">
              Clip mở đầu bấm Code chạy (6 bản · có tiếng gõ phím)
            </h2>
          </div>
          {!exportingId && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded text-[#8e8e9e] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto studio-scroll p-5 grid grid-cols-1 md:grid-cols-[1fr_300px] gap-5">
          {/* Left: Live preview + 6 preset cards */}
          <div className="space-y-4 min-w-0">
            <div className="relative rounded-lg border border-[#232330] bg-black overflow-hidden flex items-center justify-center h-[280px] md:h-[320px]">
              <canvas
                ref={canvasRef}
                className="max-w-full max-h-full object-contain block"
              />
              <button
                type="button"
                onClick={handleToggleLiveSound}
                className={`absolute bottom-3 right-3 px-2.5 py-1.5 rounded-md text-[11px] font-medium flex items-center gap-1.5 border backdrop-blur-md cursor-pointer transition-colors ${
                  liveSound && sfxEnabled
                    ? 'bg-[#132a38]/90 border-[#38bdf8]/70 text-[#7dd3fc]'
                    : 'bg-[#0e0e14]/85 border-[#2c2c38] text-[#cfcfda] hover:text-white'
                }`}
              >
                {liveSound && sfxEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>{liveSound && sfxEnabled ? 'Đang nghe SFX' : 'Nghe thử tiếng'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CODE_INTRO_PRESETS.map((preset) => {
                const active = styleId === preset.id;
                const isBusy = exportingId === preset.id;
                return (
                  <div
                    key={preset.id}
                    onClick={() => !exportingId && handleSelectPreset(preset.id)}
                    className={`rounded-lg border p-2.5 transition-colors cursor-pointer flex flex-col gap-2 ${
                      active
                        ? 'border-[#38bdf8] bg-[#141c26]'
                        : 'border-[#22222d] bg-[#15151d] hover:border-[#343444]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {preset.title}
                      </div>
                      <div className="text-[10.5px] text-[#8e8e9e] truncate mt-0.5">
                        {preset.subtitle}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] font-mono text-[#7c7c8e]">
                        {preset.defaultStartLine > 1 ? `Ln ${preset.defaultStartLine}+` : 'Terminal'}
                      </span>
                      <button
                        type="button"
                        disabled={Boolean(exportingId)}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadOne(preset.id);
                        }}
                        className="px-2 py-1 rounded bg-[#232330] hover:bg-[#38bdf8] hover:text-[#041018] text-[10.5px] font-medium text-white shrink-0 flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        <span>{isBusy ? `${Math.round(progress * 100)}%` : 'Tải'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Customization */}
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <span className="text-xs text-[#a8a8b8]">Khung hình</span>
              <div className="grid grid-cols-2 gap-2">
                {(['16:9', '9:16'] as const).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    disabled={Boolean(exportingId)}
                    onClick={() => setAspectRatio(ar)}
                    className={`py-2 rounded-md text-xs font-mono border cursor-pointer ${
                      aspectRatio === ar
                        ? 'bg-[#1a2c38] border-[#38bdf8] text-white'
                        : 'bg-[#17171f] border-[#262632] text-[#a0a0b0]'
                    }`}
                  >
                    {ar === '16:9' ? '16:9 Ngang' : '9:16 Dọc'}
                  </button>
                ))}
              </div>
            </div>

            {styleId !== 'macos-terminal' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#a8a8b8]">Bắt đầu từ dòng số</span>
                  <span className="font-mono text-[#7dd3fc]">Ln {startLine}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {LINE_NUMBER_PRESETS.map((num) => (
                    <button
                      key={num}
                      type="button"
                      disabled={Boolean(exportingId)}
                      onClick={() => setStartLine(num)}
                      className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer ${
                        startLine === num
                          ? 'bg-[#1a2c38] border-[#38bdf8] text-white'
                          : 'bg-[#17171f] border-[#262632] text-[#a0a0b0] hover:text-white'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={startLine}
                    disabled={Boolean(exportingId)}
                    onChange={(e) => setStartLine(Math.max(1, Math.min(9999, parseInt(e.target.value, 10) || 1)))}
                    className="w-16 px-2 py-1 rounded bg-[#16161e] border border-[#282834] text-[11px] font-mono text-white focus:outline-none focus:border-[#38bdf8]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-xs text-[#a8a8b8]">Thời lượng đoạn mở đầu</span>
              <div className="grid grid-cols-3 gap-2">
                {[4, 5, 6].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={Boolean(exportingId)}
                    onClick={() => setDuration(sec)}
                    className={`py-1.5 rounded-md text-xs font-mono border cursor-pointer ${
                      duration === sec
                        ? 'bg-[#1a2c38] border-[#38bdf8] text-white'
                        : 'bg-[#17171f] border-[#262632] text-[#a0a0b0]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={Boolean(exportingId)}
              onClick={() => setSfxEnabled((v) => !v)}
              className="w-full flex items-center justify-between py-1.5 text-xs text-[#d4d4e0] hover:text-white cursor-pointer"
            >
              <span>Ghép tiếng gõ phím & nhấp chuột</span>
              <span
                className={`w-8 h-[18px] rounded-full p-0.5 flex items-center transition-colors ${
                  sfxEnabled ? 'bg-[#38bdf8] justify-end' : 'bg-[#2a2a36] justify-start'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-white" />
              </span>
            </button>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#a8a8b8]">Tên tệp code hiển thị</span>
              <input
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                disabled={Boolean(exportingId)}
                className="w-full px-2.5 py-2 rounded-md bg-[#16161e] border border-[#282834] text-xs font-mono text-white focus:outline-none focus:border-[#38bdf8]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[#a8a8b8]">Tên bài hát trong code</span>
              <input
                type="text"
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
                disabled={Boolean(exportingId)}
                className="w-full px-2.5 py-2 rounded-md bg-[#16161e] border border-[#282834] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
              />
            </label>

            <div className="text-[11px] text-[#8d8d9e] leading-relaxed border-t border-[#1f1f2a] pt-2.5">
              Mã code hiển thị trực tiếp <span className="text-[#cfcfda]">lời & mốc thời gian thật</span> của bài hát kèm thanh công cụ, tab phụ, thanh cuộn và Terminal giống VS Code thật. Tiếng gõ phím cơ & click chuột được ghép thẳng vào MP4.
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                {errorMsg}
              </div>
            )}

            {savedNames.length > 0 && (
              <div className="p-2.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 space-y-1">
                <div className="flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Đã tải {savedNames.length} bản:</span>
                </div>
                <div className="text-[11px] font-mono text-emerald-200/80 break-all">
                  {savedNames.join(', ')}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#1f1f2a] bg-[#0d0d12] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={Boolean(exportingId)}
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-md text-xs text-[#b0b0c0] hover:text-white cursor-pointer disabled:opacity-50"
          >
            Đóng
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={Boolean(exportingId)}
              onClick={() => handleDownloadOne(styleId)}
              className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-[#1d1d28] border border-[#2f2f3f] text-white hover:border-[#38bdf8] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải bản đang xem</span>
            </button>
            <button
              type="button"
              disabled={Boolean(exportingId)}
              onClick={handleDownloadAll}
              className="px-4 py-1.5 rounded-md text-xs font-semibold bg-[#38bdf8] text-[#051018] hover:bg-[#7dd3fc] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {exportingId ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{exportingId ? `Đang xuất ${Math.round(progress * 100)}%` : 'Tải cả 6 bản MP4'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
