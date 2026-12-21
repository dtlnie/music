import { Pause, Play, RotateCcw, Timer, Volume2, VolumeX } from 'lucide-react';
import type { LyricLine } from '../types/studio';
import { formatTimePrecise } from '../utils/lrc';

interface LyricsTimelineProps {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  hasAudio: boolean;
  isMuted: boolean;
  lines: LyricLine[];
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeek: (time: number) => void;
  onToggleMute: () => void;
  onTapSync: () => void;
  nextSyncText: string | null;
}

export function LyricsTimeline({
  currentTime,
  duration,
  isPlaying,
  hasAudio,
  isMuted,
  lines,
  onTogglePlay,
  onRestart,
  onSeek,
  onToggleMute,
  onTapSync,
  nextSyncText,
}: LyricsTimelineProps) {
  const safeDuration = Math.max(1, duration);
  const progressPct = Math.max(0, Math.min(100, (currentTime / safeDuration) * 100));

  return (
    <footer className="h-[74px] shrink-0 border-t border-[#1f1f26] bg-[#0d0d11] px-5 flex items-center gap-4">
      {/* Transport Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onRestart}
          title="Về đầu (00:00)"
          className="p-2 rounded-md text-[#9a9aaa] hover:text-white hover:bg-[#1a1a22] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          title="Phát / Tạm dừng (Space)"
          className="w-9 h-9 rounded-full bg-white text-[#0a0a0c] hover:bg-[#e2e8f0] transition-colors flex items-center justify-center cursor-pointer"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>
        {hasAudio && (
          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
            className="p-2 rounded-md text-[#9a9aaa] hover:text-white hover:bg-[#1a1a22] transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Time Readout */}
      <div className="text-xs font-mono tabular-nums text-[#cfcfda] shrink-0 min-w-[112px]">
        <span className="text-white">{formatTimePrecise(currentTime)}</span>
        <span className="text-[#5e5e6d] mx-1">/</span>
        <span className="text-[#8e8e9e]">{formatTimePrecise(safeDuration)}</span>
      </div>

      {/* Scrubber with Lyric Cue Markers */}
      <div className="flex-1 flex flex-col gap-1.5 min-w-0">
        <div
          className="relative h-7 rounded-md bg-[#16161d] border border-[#23232c] cursor-pointer overflow-hidden select-none"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            onSeek(frac * safeDuration);
          }}
        >
          {/* Progress fill */}
          <div
            className="absolute inset-y-0 left-0 bg-[#38bdf8]/18 pointer-events-none"
            style={{ width: `${progressPct}%` }}
          />

          {/* Lyric cue ticks */}
          {lines.map((line) => {
            const left = (line.time / safeDuration) * 100;
            if (left < 0 || left > 100) return null;
            const isPast = currentTime >= line.time;
            return (
              <div
                key={line.id}
                title={`${formatTimePrecise(line.time)} · ${line.text}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSeek(line.time);
                }}
                className="absolute top-0 bottom-0 w-1.5 -ml-[3px] flex flex-col items-center justify-center group"
                style={{ left: `${left}%` }}
              >
                <div
                  className={`w-[2px] h-full transition-colors ${
                    isPast ? 'bg-[#38bdf8]/75' : 'bg-[#525264] group-hover:bg-white'
                  }`}
                />
              </div>
            );
          })}

          {/* Playhead */}
          <div
            className="absolute top-0 bottom-0 w-[2px] bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)] pointer-events-none"
            style={{ left: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Tap-to-sync cue button */}
      <button
        type="button"
        onClick={onTapSync}
        title={nextSyncText ? `Gán thời gian hiện tại cho câu: "${nextSyncText}"` : 'Gán mốc thời gian cho lời kế tiếp'}
        className="px-3 py-2 rounded-md text-xs font-medium bg-[#17171f] border border-[#282834] text-[#d8d8e4] hover:border-[#38bdf8]/60 hover:text-white transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Timer className="w-3.5 h-3.5 text-[#38bdf8]" />
        <span>Bắt mốc lời</span>
      </button>
    </footer>
  );
}
