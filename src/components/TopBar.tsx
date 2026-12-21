import { Camera, Download, FolderOpen, Save } from 'lucide-react';
import { ASPECT_RATIOS } from '../data/presets';
import type { AspectRatioId } from '../types/studio';

interface TopBarProps {
  aspectRatio: AspectRatioId;
  onAspectChange: (ratio: AspectRatioId) => void;
  onSnapshotPng: () => void;
  onSaveProject: () => void;
  onImportProject: () => void;
  onOpenExport: () => void;
}

export function TopBar({
  aspectRatio,
  onAspectChange,
  onSnapshotPng,
  onSaveProject,
  onImportProject,
  onOpenExport,
}: TopBarProps) {
  return (
    <header className="h-14 shrink-0 px-5 border-b border-[#1f1f26] bg-[#0d0d11] flex items-center justify-between gap-6">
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
      <div className="flex items-center gap-2 shrink-0">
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
          onClick={onOpenExport}
          className="ml-1 px-4 py-1.5 rounded-md text-xs font-semibold bg-[#38bdf8] text-[#051018] hover:bg-[#7dd3fc] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Xuất video</span>
        </button>
      </div>
    </header>
  );
}
