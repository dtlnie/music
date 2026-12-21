import { ImagePlus, Music, Trash2, Upload } from 'lucide-react';
import { useRef } from 'react';
import { STUDIO_PRESETS } from '../data/presets';
import type { SourceMode, StudioPresetMeta } from '../types/studio';

interface PresetSidebarProps {
  sourceMode: SourceMode;
  activeProjectId: string;
  customImageUrl: string | null;
  audioName: string | null;
  onSelectPreset: (presetId: string) => void;
  onUploadImage: (file: File) => void;
  onClearImage: () => void;
  onUploadAudio: (file: File) => void;
  onClearAudio: () => void;
}

export function PresetSidebar({
  activeProjectId,
  customImageUrl,
  audioName,
  onSelectPreset,
  onUploadImage,
  onClearImage,
  onUploadAudio,
  onClearAudio,
}: PresetSidebarProps) {
  const imgInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const songPresets = STUDIO_PRESETS.filter((p) => p.group === 'song');
  const classicPresets = STUDIO_PRESETS.filter((p) => p.group === 'classic');

  const renderPresetCard = (preset: StudioPresetMeta) => {
    const isActive = activeProjectId === preset.id || activeProjectId === preset.project.id;
    return (
      <button
        key={preset.id}
        type="button"
        onClick={() => onSelectPreset(preset.id)}
        className={`w-full text-left rounded-lg overflow-hidden border transition-all cursor-pointer group ${
          isActive
            ? 'border-[#38bdf8] bg-[#171d26]'
            : 'border-[#202029] bg-[#14141b] hover:border-[#343442]'
        }`}
      >
        <div
          className="h-14 w-full relative overflow-hidden"
          style={{ background: preset.gradient }}
        >
          {preset.thumbnailUrl && (
            <img
              src={preset.thumbnailUrl}
              alt={preset.title}
              className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-300"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
          <div
            className="absolute bottom-1.5 left-2.5 right-2.5 text-[11px] font-mono opacity-85 truncate"
            style={{ color: preset.accent }}
          >
            .:-=+*#%@
          </div>
        </div>
        <div className="px-2.5 py-2">
          <div className="text-[12.5px] font-medium text-white truncate">
            {preset.title}
          </div>
          <div className="text-[11px] text-[#8d8d9d] truncate mt-0.5">
            {preset.subtitle}
          </div>
        </div>
      </button>
    );
  };

  return (
    <aside className="w-[248px] shrink-0 border-r border-[#1f1f26] bg-[#0f0f14] flex flex-col overflow-hidden">
      <div className="p-4 border-b border-[#1d1d24] space-y-2.5">
        <div className="text-xs font-medium text-[#a0a0b0]">Tải lên của bạn</div>

        {/* Image Upload */}
        <input
          ref={imgInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadImage(f);
            e.target.value = '';
          }}
        />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => imgInputRef.current?.click()}
            className="flex-1 px-3 py-2 rounded-md text-xs font-medium border bg-[#17171f] border-[#262632] text-[#e4e4ec] hover:bg-[#1f1f29] transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5 shrink-0" />
            <span>{customImageUrl ? 'Đổi ảnh' : 'Chọn ảnh'}</span>
          </button>
          {customImageUrl && (
            <button
              type="button"
              onClick={onClearImage}
              title="Xóa ảnh tải lên"
              className="p-2 rounded-md border border-[#262632] bg-[#17171f] text-[#9e9eae] hover:text-rose-400 hover:border-rose-400/40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Audio Upload */}
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadAudio(f);
            e.target.value = '';
          }}
        />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            className={`flex-1 px-3 py-2 rounded-md text-xs font-medium border transition-colors flex items-center justify-center gap-2 cursor-pointer overflow-hidden ${
              audioName
                ? 'bg-[#1f241f] border-emerald-500/40 text-emerald-100'
                : 'bg-[#17171f] border-[#262632] text-[#e4e4ec] hover:bg-[#1f1f29]'
            }`}
          >
            {audioName ? (
              <Music className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            ) : (
              <Upload className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{audioName ?? 'Tải nhạc (MP3/WAV)'}</span>
          </button>
          {audioName && (
            <button
              type="button"
              onClick={onClearAudio}
              title="Gỡ nhạc nền"
              className="p-2 rounded-md border border-[#262632] bg-[#17171f] text-[#9e9eae] hover:text-rose-400 hover:border-rose-400/40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Presets list */}
      <div className="flex-1 overflow-y-auto studio-scroll p-3.5 space-y-4">
        <div className="space-y-2">
          <div className="px-1 text-xs font-medium text-[#7dd3fc]">
            Bộ 3 mẫu cho nhạc của bạn
          </div>
          {songPresets.map(renderPresetCard)}
        </div>

        <div className="border-t border-[#1d1d24] pt-3 space-y-2">
          <div className="px-1 text-xs font-medium text-[#a0a0b0]">
            Mẫu cổ điển (6 phong cách)
          </div>
          {classicPresets.map(renderPresetCard)}
        </div>
      </div>
    </aside>
  );
}
