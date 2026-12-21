import { Camera, Code2, Download, FolderOpen, RotateCcw, Save } from 'lucide-react';
import { useState } from 'react';
import { ASPECT_RATIOS } from '../data/presets';
import type { AspectRatioId } from '../types/studio';

interface TopBarProps {
  aspectRatio: AspectRatioId;
  onAspectChange: (ratio: AspectRatioId) => void;
  onSnapshotPng: () => void;
  onSaveProject: () => void;
  onImportProject: () => void;
  onFactoryReset: () => void;
  onOpenCodeIntro: () => void;
  onOpenExport: () => void;
}

export function TopBar({
  aspectRatio,
  onAspectChange,
  onSnapshotPng,
  onSaveProject,
  onImportProject,
  onFactoryReset,
  onOpenCodeIntro,
  onOpenExport,
}: TopBarProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <header className="h-14 shrink-0 px-5 border-b border-[#1f1f26] bg-[#0d0d11] flex items-center justify-between gap-6 relative z-30">
      {/* Zone 1: Brand wordmark */}
      <div className="flex items-center shrink-0">
        <span className="text-[15px] font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
          ASCII Lyric Studio
        </span>
      </div>

      {/* Zone 2: Aspect ratio selector */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#16161d] border border-[#23232c] shrink-0">
        {ASPECT_RATIOS.map((ar) => {
          const active = aspectRatio === ar.id;
          return (
            <button
              key={ar.id}
              type="button"
              onClick={() => onAspectChange(ar.id)}
              className={`px-3 py-1 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#2a2a36] text-white'
                  : 'text-[#8e8e9e] hover:text-white'
              }`}
            >
              {ar.label}
            </button>
          );
        })}
      </div>

      {/* Zone 3: Actions */}
      <div className="flex items-center gap-2 shrink-0 relative">
        <div className="relative">
          <button
            type="button"
            onClick={() => setConfirmOpen((v) => !v)}
            title="Khôi phục lại cài đặt gốc"
            className="px-2.5 py-1.5 rounded-md text-xs text-[#b4b4c2] hover:text-rose-300 hover:bg-[#1a1a22] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Khôi phục gốc</span>
          </button>
          {confirmOpen && (
            <div className="absolute right-0 top-full mt-2 w-64 p-3 rounded-lg bg-[#14141c] border border-[#2d2d3b] shadow-2xl space-y-2.5 z-50">
              <div className="text-xs text-[#e6e6f0] leading-relaxed">
                Khôi phục toàn bộ cài đặt, lời bài hát và ảnh B-Roll về mặc định ban đầu?
              </div>
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="px-2.5 py-1 rounded text-[11px] text-[#a0a0b0] hover:text-white cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmOpen(false);
                    onFactoryReset();
                  }}
                  className="px-3 py-1 rounded text-[11px] font-medium bg-rose-500 text-white hover:bg-rose-400 cursor-pointer"
                >
                  Khôi phục
                </button>
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onImportProject}
          title="Mở dự án JSON"
          className="px-2.5 py-1.5 rounded-md text-xs text-[#b4b4c2] hover:text-white hover:bg-[#1a1a22] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Mở</span>
        </button>
        <button
          type="button"
          onClick={onSaveProject}
          title="Lưu cấu hình JSON"
          className="px-2.5 py-1.5 rounded-md text-xs text-[#b4b4c2] hover:text-white hover:bg-[#1a1a22] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Lưu JSON</span>
        </button>
        <button
          type="button"
          onClick={onSnapshotPng}
          title="Chụp ảnh khung hình PNG"
          className="px-2.5 py-1.5 rounded-md text-xs text-[#b4b4c2] hover:text-white hover:bg-[#1a1a22] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Ảnh PNG</span>
        </button>
        <button
          type="button"
          onClick={onOpenCodeIntro}
          title="Tạo clip mở đầu bấm code chạy"
          className="px-2.5 py-1.5 rounded-md text-xs text-[#7dd3fc] bg-[#13202b] border border-[#244359] hover:border-[#38bdf8] hover:text-white transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Intro Code</span>
        </button>
        <button
          type="button"
          onClick={onOpenExport}
          className="ml-0.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-[#38bdf8] text-[#051018] hover:bg-[#7dd3fc] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Xuất video</span>
        </button>
      </div>
    </header>
  );
}
