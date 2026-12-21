import { CheckCircle2, Download, Loader2, X } from 'lucide-react';
import { useState } from 'react';
import type { ExportOptions } from '../types/studio';
import { formatTime } from '../utils/lrc';

interface ExportModalProps {
  isOpen: boolean;
  duration: number;
  hasAudio: boolean;
  isExporting: boolean;
  exportProgress: number; // 0..1
  exportStatus: string | null;
  exportError: string | null;
  lastSavedFile: string | null;
  onClose: () => void;
  onStartExport: (options: ExportOptions) => void;
  onCancelExport: () => void;
}

export function ExportModal({
  isOpen,
  duration,
  hasAudio,
  isExporting,
  exportProgress,
  exportStatus,
  exportError,
  lastSavedFile,
  onClose,
  onStartExport,
  onCancelExport,
}: ExportModalProps) {
  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [fps, setFps] = useState<30 | 60>(30);
  const [bitrateMbps, setBitrateMbps] = useState<number>(11);
  const [includeAudio, setIncludeAudio] = useState<boolean>(true);

  if (!isOpen) return null;

  // VBR on dark ASCII scenes typically averages ~70–85% of target bitrate
  const estMb = Math.max(
    1,
    Math.round(((bitrateMbps * 0.8 + (hasAudio && includeAudio ? 0.13 : 0)) * duration) / 8)
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-[#282834] bg-[#121218] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#20202b] flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-white">Xuất video</h2>
          {!isExporting && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded text-[#8e8e9e] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          {!isExporting ? (
            <>
              <div className="space-y-2">
                <span className="text-xs text-[#a8a8b8]">Độ phân giải</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['720p', '1080p'] as const).map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => setResolution(res)}
                      className={`py-2 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                        resolution === res
                          ? 'bg-[#1a2c38] border-[#38bdf8] text-white'
                          : 'bg-[#181822] border-[#262632] text-[#a0a0b0] hover:text-white'
                      }`}
                    >
                      {res === '720p' ? 'HD 720p' : 'Full HD 1080p'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-[#a8a8b8]">Tốc độ khung hình</span>
                <div className="grid grid-cols-2 gap-2">
                  {([30, 60] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFps(val)}
                      className={`py-2 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                        fps === val
                          ? 'bg-[#1a2c38] border-[#38bdf8] text-white'
                          : 'bg-[#181822] border-[#262632] text-[#a0a0b0] hover:text-white'
                      }`}
                    >
                      {val} FPS
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#a8a8b8]">Chất lượng bitrate</span>
                  <span className="font-mono tabular-nums text-white">
                    {bitrateMbps} Mbps <span className="text-[#8d8d9e]">(~{estMb} MB)</span>
                  </span>
                </div>
                <input
                  type="range"
                  className="studio-slider"
                  min={4}
                  max={24}
                  step={1}
                  value={bitrateMbps}
                  onChange={(e) => setBitrateMbps(Number(e.target.value))}
                />
              </label>

              {hasAudio && (
                <button
                  type="button"
                  onClick={() => setIncludeAudio((v) => !v)}
                  className="w-full flex items-center justify-between py-1.5 text-xs text-[#d4d4e0] cursor-pointer"
                >
                  <span>Ghép nhạc nền đã tải lên</span>
                  <span
                    className={`w-8 h-[18px] rounded-full p-0.5 flex items-center transition-colors ${
                      includeAudio ? 'bg-[#38bdf8] justify-end' : 'bg-[#2a2a36] justify-start'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-white" />
                  </span>
                </button>
              )}

              <div className="text-[11.5px] text-[#8d8d9e] pt-1 leading-relaxed">
                Xuất từng khung hình chuẩn nét từ <span className="font-mono text-white">00:00</span> đến{' '}
                <span className="font-mono text-white">{formatTime(duration)}</span> (không rớt frame, không mờ chữ) và tải về tệp MP4 chất lượng cao.
              </div>

              {exportError && (
                <div className="p-2.5 rounded-md bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                  {exportError}
                </div>
              )}

              {lastSavedFile && (
                <div className="p-2.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate">Đã tải xong: {lastSavedFile}</span>
                </div>
              )}
            </>
          ) : (
            <div className="py-4 space-y-4 text-center">
              <Loader2 className="w-7 h-7 text-[#38bdf8] animate-spin mx-auto" />
              <div className="space-y-1">
                <div className="text-sm font-medium text-white">
                  {exportStatus ?? 'Đang xuất video...'}
                </div>
                <div className="text-xs font-mono tabular-nums text-[#a0a0b0]">
                  {Math.round(exportProgress * 100)}% ({formatTime(exportProgress * duration)} /{' '}
                  {formatTime(duration)})
                </div>
              </div>
              <div className="h-2 rounded-full bg-[#22222e] overflow-hidden">
                <div
                  className="h-full bg-[#38bdf8] transition-all duration-150"
                  style={{ width: `${Math.round(exportProgress * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#20202b] bg-[#0e0e13] flex items-center justify-end gap-2">
          {isExporting ? (
            <button
              type="button"
              onClick={onCancelExport}
              className="px-4 py-1.5 rounded-md text-xs font-medium bg-[#22222e] text-white hover:bg-[#2d2d3d] cursor-pointer"
            >
              Hủy xuất
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-md text-xs text-[#b0b0c0] hover:text-white cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() =>
                  onStartExport({
                    resolution,
                    fps,
                    includeAudio: hasAudio && includeAudio,
                    bitrateMbps,
                  })
                }
                className="px-4 py-1.5 rounded-md text-xs font-semibold bg-[#38bdf8] text-[#051018] hover:bg-[#7dd3fc] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Bắt đầu xuất</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
