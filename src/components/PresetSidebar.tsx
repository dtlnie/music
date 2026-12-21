import { ImagePlus, Music, Trash2, Upload } from 'lucide-react';
import { useRef } from 'react';
import { STUDIO_PRESETS } from '../data/presets';
import type { BuiltinSceneId, SourceMode } from '../types/studio';

interface PresetSidebarProps {
  sourceMode: SourceMode;
  activePresetId: BuiltinSceneId;
  customImageUrl: string | null;
  audioName: string | null;
  onSelectPreset: (id: BuiltinSceneId) => void;
  onUploadImage: (file: File) => void;
  onClearImage: () => void;
  onUploadAudio: (file: File) => void;
  onClearAudio: () => void;
}

export function PresetSidebar({
  sourceMode,
  activePresetId,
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
            className={`flex-1 px-3 py-2 rounded-md text-xs font-medium border transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              sourceMode === 'image'
                ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-[#e0f2fe]'
                : 'bg-[#17171f] border-[#262632] text-[#e4e4ec] hover:bg-[#1f1f29]'
            }`}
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

        {/* Custom image preview thumbnail */}
        {customImageUrl && (
          <div className="relative rounded-md overflow-hidden border border-[#262632] aspect-video bg-black">
            <img
              src={customImageUrl}
              alt="Ảnh tùy chỉnh"
              className="w-full h-full object-cover"
            />
          </div>
        )}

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
      <div className="flex-1 overflow-y-auto studio-scroll p-3.5 space-y-2">
        <div className="px-1 pb-1 text-xs font-medium text-[#a0a0b0]">
          Mẫu dựng sẵn (6 phong cách)
        </div>
        {STUDIO_PRESETS.map((preset) => {
          const isActive = sourceMode === 'preset' && activePresetId === preset.id;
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                <div
                  className="absolute bottom-1.5 left-2.5 right-2.5 text-[11px] font-mono opacity-80 truncate"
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
        })}
      </div>
    </aside>
  );
}
