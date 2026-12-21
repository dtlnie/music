import {
  FileDown,
  FileUp,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Wand2,
} from 'lucide-react';
import { useState } from 'react';
import { ASCII_FONTS, CHARSET_PRESETS, LYRIC_FONTS } from '../data/presets';
import type {
  AsciiSettings,
  BRollEffect,
  ColorMode,
  ImageSettings,
  LyricAnimation,
  LyricLayout,
  LyricLine,
  LyricSettings,
  LyricTextStyle,
  MotionSettings,
  ParticleEffect,
  RenderStyle,
  StudioProject,
} from '../types/studio';
import { exportToLrc, parseLrcOrText } from '../utils/lrc';

type TabId = 'image' | 'ascii' | 'lyrics' | 'motion';

interface InspectorPanelProps {
  project: StudioProject;
  currentTime: number;
  onUpdateImage: (patch: Partial<ImageSettings>) => void;
  onUpdateAscii: (patch: Partial<AsciiSettings>) => void;
  onUpdateLyrics: (patch: Partial<LyricSettings>) => void;
  onUpdateMotion: (patch: Partial<MotionSettings>) => void;
  onUpdateDuration: (dur: number) => void;
  onUpdateLines: (lines: LyricLine[]) => void;
  onUpdateBrollEnabled: (enabled: boolean) => void;
  onResetCurrentPreset: () => void;
  onSeek: (time: number) => void;
}

const RENDER_STYLES: { id: RenderStyle; label: string }[] = [
  { id: 'ascii', label: 'ASCII' },
  { id: 'dots', label: 'Chấm sáng' },
  { id: 'blocks', label: 'Khối pixel' },
  { id: 'bars', label: 'Dòng ngang' },
  { id: 'hybrid', label: 'Kết hợp' },
];

const COLOR_MODES: { id: ColorMode; label: string }[] = [
  { id: 'original', label: 'Gốc' },
  { id: 'monochrome', label: 'Đen trắng' },
  { id: 'duotone', label: '2 tông màu' },
  { id: 'ice', label: 'Xanh băng' },
  { id: 'rose', label: 'Hồng phấn' },
  { id: 'amber', label: 'Hoàng hôn' },
  { id: 'emerald', label: 'Ngọc bích' },
];

const LYRIC_LAYOUTS: { id: LyricLayout; label: string }[] = [
  { id: 'split-right', label: 'Cánh phải (Bướm)' },
  { id: 'bottom-center', label: 'Đáy giữa (Hoa)' },
  { id: 'stack-right', label: 'Cuộn phải (Hồ ly)' },
  { id: 'left-poetic', label: 'Góc trái (Đôi mèo)' },
  { id: 'center-dual', label: 'Giữa khung (Chiều)' },
];

const LYRIC_ANIMATIONS: { id: LyricAnimation; label: string }[] = [
  { id: 'typewriter', label: 'Gõ chữ' },
  { id: 'word-by-word', label: 'Từng từ' },
  { id: 'fade-lift', label: 'Mờ dần lên' },
  { id: 'karaoke', label: 'Karaoke' },
  { id: 'instant', label: 'Hiện ngay' },
];

const PARTICLE_EFFECTS: { id: ParticleEffect; label: string }[] = [
  { id: 'none', label: 'Không' },
  { id: 'stars', label: 'Sao trời' },
  { id: 'petals', label: 'Cánh hoa' },
  { id: 'fireflies', label: 'Đom đóm' },
  { id: 'hearts', label: 'Trái tim' },
  { id: 'birds', label: 'Chim bay' },
  { id: 'snow', label: 'Tuyết rơi' },
  { id: 'feathers', label: 'Lông vũ' },
];

function SliderField({
  label,
  value,
  min,
  max,
  step = 0.01,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display?: string;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="text-[#a8a8b8]">{label}</span>
        <span className="font-mono tabular-nums text-[#e6e6f0]">
          {display ?? value.toFixed(step >= 1 ? 0 : 2)}
        </span>
      </div>
      <input
        type="range"
        className="studio-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </label>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between py-1.5 text-[12px] text-[#c8c8d6] hover:text-white transition-colors cursor-pointer"
    >
      <span>{label}</span>
      <span
        className={`w-8 h-[18px] rounded-full p-0.5 transition-colors flex items-center ${
          checked ? 'bg-[#38bdf8] justify-end' : 'bg-[#2a2a36] justify-start'
        }`}
      >
        <span className="w-3.5 h-3.5 rounded-full bg-white shadow-sm" />
      </span>
    </button>
  );
}

export function InspectorPanel({
  project,
  currentTime,
  onUpdateImage,
  onUpdateAscii,
  onUpdateLyrics,
  onUpdateMotion,
  onUpdateDuration,
  onUpdateLines,
  onUpdateBrollEnabled,
  onResetCurrentPreset,
  onSeek,
}: InspectorPanelProps) {
  const [tab, setTab] = useState<TabId>('lyrics');
  const [showImportBox, setShowImportBox] = useState(false);
  const [lrcDraft, setLrcDraft] = useState('');

  const handleUploadLineImage = (lineId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      onUpdateLines(
        project.lines.map((l) => (l.id === lineId ? { ...l, imageUrl: dataUrl } : l))
      );
      if (!project.brollEnabled) onUpdateBrollEnabled(true);
    };
    reader.readAsDataURL(file);
  };

  const handleApplyLrc = () => {
    const parsed = parseLrcOrText(lrcDraft, project.duration);
    if (parsed.length > 0) {
      onUpdateLines(parsed);
      setShowImportBox(false);
      setLrcDraft('');
    }
  };

  const handleExportLrc = () => {
    const text = exportToLrc(project.lines);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '-') || 'lyrics'}.lrc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: { id: TabId; label: string; icon: typeof ImageIcon }[] = [
    { id: 'image', label: 'Ảnh', icon: ImageIcon },
    { id: 'ascii', label: 'Ký tự', icon: Sparkles },
    { id: 'lyrics', label: 'Chữ & Lời', icon: Type },
    { id: 'motion', label: 'Hiệu ứng', icon: Wand2 },
  ];

  return (
    <aside className="w-[328px] shrink-0 border-l border-[#1f1f26] bg-[#0f0f14] flex flex-col overflow-hidden">
      {/* Tabs header */}
      <div className="grid grid-cols-4 border-b border-[#1f1f26] bg-[#0d0d11] shrink-0">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-3 text-[11.5px] font-medium flex flex-col items-center gap-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-[#38bdf8] text-white'
                  : 'border-transparent text-[#858596] hover:text-[#d0d0de]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
        {/* IMAGE TAB */}
        {tab === 'image' && (
          <>
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-white">Bố cục khung hình</span>
                <button
                  type="button"
                  onClick={onResetCurrentPreset}
                  className="text-[11px] text-[#8e8e9e] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Đặt lại</span>
                </button>
              </div>
              <SliderField
                label="Thu phóng"
                value={project.image.zoom}
                min={0.5}
                max={2.4}
                step={0.02}
                display={`${Math.round(project.image.zoom * 100)}%`}
                onChange={(v) => onUpdateImage({ zoom: v })}
              />
              <SliderField
                label="Vị trí ngang (X)"
                value={project.image.offsetX}
                min={-45}
                max={45}
                step={1}
                display={`${project.image.offsetX}%`}
                onChange={(v) => onUpdateImage({ offsetX: v })}
              />
              <SliderField
                label="Vị trí dọc (Y)"
                value={project.image.offsetY}
                min={-45}
                max={45}
                step={1}
                display={`${project.image.offsetY}%`}
                onChange={(v) => onUpdateImage({ offsetY: v })}
              />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onUpdateImage({ flipX: !project.image.flipX })}
                  className={`py-1.5 px-2.5 rounded-md text-xs border transition-colors cursor-pointer ${
                    project.image.flipX
                      ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                      : 'bg-[#17171f] border-[#262632] text-[#b4b4c4] hover:text-white'
                  }`}
                >
                  Lật ngang
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateImage({ flipY: !project.image.flipY })}
                  className={`py-1.5 px-2.5 rounded-md text-xs border transition-colors cursor-pointer ${
                    project.image.flipY
                      ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                      : 'bg-[#17171f] border-[#262632] text-[#b4b4c4] hover:text-white'
                  }`}
                >
                  Lật dọc
                </button>
              </div>
            </div>

            <div className="border-t border-[#1d1d26] pt-4 space-y-3.5">
              <div className="text-xs font-medium text-white">Chỉnh sáng & màu ảnh</div>
              <SliderField
                label="Độ sáng"
                value={project.image.brightness}
                min={0.3}
                max={2.0}
                step={0.02}
                onChange={(v) => onUpdateImage({ brightness: v })}
              />
              <SliderField
                label="Tương phản"
                value={project.image.contrast}
                min={0.4}
                max={2.6}
                step={0.02}
                onChange={(v) => onUpdateImage({ contrast: v })}
              />
              <SliderField
                label="Độ bão hòa màu"
                value={project.image.saturation}
                min={0}
                max={2.2}
                step={0.02}
                onChange={(v) => onUpdateImage({ saturation: v })}
              />
              <SliderField
                label="Gamma (Sắc độ tối)"
                value={project.image.gamma}
                min={0.5}
                max={2.0}
                step={0.02}
                onChange={(v) => onUpdateImage({ gamma: v })}
              />
              <SliderField
                label="Ngưỡng lọc nền tối"
                value={project.image.threshold}
                min={0}
                max={0.55}
                step={0.01}
                display={`${Math.round(project.image.threshold * 100)}%`}
                onChange={(v) => onUpdateImage({ threshold: v })}
              />
              <SliderField
                label="Làm mờ (Blur)"
                value={project.image.blur}
                min={0}
                max={6}
                step={0.2}
                display={`${project.image.blur.toFixed(1)}px`}
                onChange={(v) => onUpdateImage({ blur: v })}
              />
              <SliderField
                label="Viền tối (Vignette)"
                value={project.image.vignette}
                min={0}
                max={1}
                step={0.02}
                display={`${Math.round(project.image.vignette * 100)}%`}
                onChange={(v) => onUpdateImage({ vignette: v })}
              />
              <SliderField
                label="Hiện ảnh gốc phía sau"
                value={project.image.bgOpacity}
                min={0}
                max={0.85}
                step={0.02}
                display={`${Math.round(project.image.bgOpacity * 100)}%`}
                onChange={(v) => onUpdateImage({ bgOpacity: v })}
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11.5px] text-[#a8a8b8]">Màu nền</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-[#a0a0b0]">{project.image.bgColor}</span>
                  <input
                    type="color"
                    value={project.image.bgColor}
                    onChange={(e) => onUpdateImage({ bgColor: e.target.value })}
                    className="w-6 h-6 rounded cursor-pointer bg-transparent border border-[#30303d]"
                  />
                </div>
              </div>
              <ToggleRow
                label="Đảo ngược sáng tối (Invert)"
                checked={project.image.invert}
                onChange={(v) => onUpdateImage({ invert: v })}
              />
            </div>
          </>
        )}

        {/* ASCII TAB */}
        {tab === 'ascii' && (
          <>
            <div className="space-y-3">
              <div className="text-xs font-medium text-white">Kiểu hiển thị ma trận</div>
              <div className="grid grid-cols-3 gap-1.5">
                {RENDER_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onUpdateAscii({ renderStyle: st.id })}
                    className={`py-1.5 px-2 rounded-md text-[11.5px] border transition-colors cursor-pointer whitespace-nowrap ${
                      project.ascii.renderStyle === st.id
                        ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                        : 'bg-[#17171f] border-[#262632] text-[#a8a8b8] hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[#1d1d26] pt-4 space-y-3.5">
              <div className="text-xs font-medium text-white">Bộ ký tự & phông ASCII</div>
              <div className="flex flex-wrap gap-1.5">
                {CHARSET_PRESETS.map((cp) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => onUpdateAscii({ charset: cp.chars })}
                    className={`px-2.5 py-1 rounded text-[11px] border transition-colors cursor-pointer ${
                      project.ascii.charset === cp.chars
                        ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                        : 'bg-[#17171f] border-[#262632] text-[#a0a0b0] hover:text-white'
                    }`}
                  >
                    {cp.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={project.ascii.charset}
                onChange={(e) => onUpdateAscii({ charset: e.target.value })}
                placeholder="Nhập chuỗi ký tự từ tối → sáng"
                className="w-full px-2.5 py-1.5 rounded-md bg-[#16161e] border border-[#282834] text-xs font-mono text-white focus:outline-none focus:border-[#38bdf8]"
              />
              <label className="block space-y-1.5">
                <span className="text-[11.5px] text-[#a8a8b8]">Font ký tự</span>
                <select
                  value={project.ascii.fontFamily}
                  onChange={(e) => onUpdateAscii({ fontFamily: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-md bg-[#16161e] border border-[#282834] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
                >
                  {ASCII_FONTS.map((f) => (
                    <option key={f.id} value={f.family}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>

              <SliderField
                label="Kích thước ô ký tự"
                value={project.ascii.cellSize}
                min={5}
                max={20}
                step={0.5}
                display={`${project.ascii.cellSize.toFixed(1)}px`}
                onChange={(v) => onUpdateAscii({ cellSize: v })}
              />
              <SliderField
                label="Cỡ nét ký tự"
                value={project.ascii.glyphScale}
                min={0.65}
                max={1.6}
                step={0.05}
                display={`${Math.round(project.ascii.glyphScale * 100)}%`}
                onChange={(v) => onUpdateAscii({ glyphScale: v })}
              />
              <SliderField
                label="Độ phát sáng (Glow)"
                value={project.ascii.glow}
                min={0}
                max={18}
                step={1}
                display={`${project.ascii.glow}px`}
                onChange={(v) => onUpdateAscii({ glow: v })}
              />
              <SliderField
                label="Lấp lánh nhẹ (Shimmer)"
                value={project.ascii.jitter}
                min={0}
                max={1}
                step={0.02}
                display={`${Math.round(project.ascii.jitter * 100)}%`}
                onChange={(v) => onUpdateAscii({ jitter: v })}
              />
              <SliderField
                label="Sọc ngang CRT (Scanlines)"
                value={project.ascii.scanlines}
                min={0}
                max={0.45}
                step={0.02}
                display={`${Math.round(project.ascii.scanlines * 100)}%`}
                onChange={(v) => onUpdateAscii({ scanlines: v })}
              />
            </div>

            <div className="border-t border-[#1d1d26] pt-4 space-y-3">
              <div className="text-xs font-medium text-white">Chế độ màu ký tự</div>
              <div className="grid grid-cols-2 gap-1.5">
                {COLOR_MODES.map((cm) => (
                  <button
                    key={cm.id}
                    type="button"
                    onClick={() => onUpdateAscii({ colorMode: cm.id })}
                    className={`py-1.5 px-2.5 rounded-md text-[11.5px] border transition-colors cursor-pointer ${
                      project.ascii.colorMode === cm.id
                        ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                        : 'bg-[#17171f] border-[#262632] text-[#a8a8b8] hover:text-white'
                    }`}
                  >
                    {cm.label}
                  </button>
                ))}
              </div>
              {project.ascii.colorMode === 'duotone' && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="flex items-center justify-between text-[11.5px] text-[#a8a8b8] bg-[#16161e] border border-[#262632] rounded-md px-2.5 py-1.5">
                    <span>Sáng</span>
                    <input
                      type="color"
                      value={project.ascii.tintPrimary}
                      onChange={(e) => onUpdateAscii({ tintPrimary: e.target.value })}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                    />
                  </label>
                  <label className="flex items-center justify-between text-[11.5px] text-[#a8a8b8] bg-[#16161e] border border-[#262632] rounded-md px-2.5 py-1.5">
                    <span>Tối</span>
                    <input
                      type="color"
                      value={project.ascii.tintSecondary}
                      onChange={(e) => onUpdateAscii({ tintSecondary: e.target.value })}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                    />
                  </label>
                </div>
              )}
            </div>
          </>
        )}

        {/* LYRICS & TYPOGRAPHY TAB */}
        {tab === 'lyrics' && (
          <>
            <ToggleRow
              label="Hiển thị lời bài hát"
              checked={project.lyrics.enabled}
              onChange={(v) => onUpdateLyrics({ enabled: v })}
            />
            <ToggleRow
              label="Đổi ảnh B-Roll theo từng câu"
              checked={Boolean(project.brollEnabled)}
              onChange={onUpdateBrollEnabled}
            />

            <div className="border-t border-[#1d1d26] pt-4 space-y-3">
              <div className="text-xs font-medium text-white">Phông chữ & Kiểu dáng</div>
              <label className="block space-y-1.5">
                <span className="text-[11.5px] text-[#a8a8b8]">Chọn font chữ (hỗ trợ Tiếng Việt)</span>
                <select
                  value={project.lyrics.fontFamily}
                  onChange={(e) => onUpdateLyrics({ fontFamily: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-md bg-[#16161e] border border-[#282834] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
                  style={{ fontFamily: project.lyrics.fontFamily }}
                >
                  {LYRIC_FONTS.map((f) => (
                    <option key={f.id} value={f.family} style={{ fontFamily: f.family }}>
                      {f.label} — {f.category}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-[11.5px] text-[#a8a8b8]">Bố cục lời (theo 6 video mẫu)</span>
                <select
                  value={project.lyrics.layout}
                  onChange={(e) => onUpdateLyrics({ layout: e.target.value as LyricLayout })}
                  className="w-full px-2.5 py-2 rounded-md bg-[#16161e] border border-[#282834] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
                >
                  {LYRIC_LAYOUTS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1.5">
                <span className="text-[11.5px] text-[#a8a8b8]">Hiệu ứng xuất hiện</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {LYRIC_ANIMATIONS.map((an) => (
                    <button
                      key={an.id}
                      type="button"
                      onClick={() => onUpdateLyrics({ animation: an.id })}
                      className={`py-1.5 px-1.5 rounded-md text-[11px] border transition-colors cursor-pointer whitespace-nowrap ${
                        project.lyrics.animation === an.id
                          ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                          : 'bg-[#17171f] border-[#262632] text-[#a8a8b8] hover:text-white'
                      }`}
                    >
                      {an.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11.5px] text-[#a8a8b8]">Chất liệu chữ (giống ảnh)</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'smooth', label: 'Sắc nét' },
                    { id: 'pixel', label: 'Pixel' },
                    { id: 'ascii', label: 'Ma trận' },
                  ] as { id: LyricTextStyle; label: string }[]).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onUpdateLyrics({ textStyle: st.id })}
                      className={`py-1.5 px-1.5 rounded-md text-[11px] border transition-colors cursor-pointer whitespace-nowrap ${
                        (project.lyrics.textStyle ?? 'pixel') === st.id
                          ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                          : 'bg-[#17171f] border-[#262632] text-[#a8a8b8] hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onUpdateLyrics({ italic: !project.lyrics.italic })}
                  className={`py-1.5 rounded-md text-xs italic border transition-colors cursor-pointer ${
                    project.lyrics.italic
                      ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                      : 'bg-[#17171f] border-[#262632] text-[#b4b4c4]'
                  }`}
                >
                  In nghiêng
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLyrics({ uppercase: !project.lyrics.uppercase })}
                  className={`py-1.5 rounded-md text-xs border transition-colors cursor-pointer ${
                    project.lyrics.uppercase
                      ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                      : 'bg-[#17171f] border-[#262632] text-[#b4b4c4]'
                  }`}
                >
                  Chữ IN HOA
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <label className="flex items-center justify-between text-[11.5px] text-[#a8a8b8] bg-[#16161e] border border-[#262632] rounded-md px-2.5 py-1.5">
                  <span>Màu chữ</span>
                  <input
                    type="color"
                    value={project.lyrics.color}
                    onChange={(e) => onUpdateLyrics({ color: e.target.value })}
                    className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                  />
                </label>
                <label className="flex items-center justify-between text-[11.5px] text-[#a8a8b8] bg-[#16161e] border border-[#262632] rounded-md px-2.5 py-1.5">
                  <span>Từ nhấn</span>
                  <input
                    type="color"
                    value={project.lyrics.accentColor}
                    onChange={(e) => onUpdateLyrics({ accentColor: e.target.value })}
                    className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2.5 pt-0.5">
                <div className="flex-1">
                  <SliderField
                    label="Độ dày viền chữ"
                    value={project.lyrics.strokeWidth ?? 4.5}
                    min={0}
                    max={10}
                    step={0.5}
                    display={`${(project.lyrics.strokeWidth ?? 4.5).toFixed(1)}px`}
                    onChange={(v) => onUpdateLyrics({ strokeWidth: v })}
                  />
                </div>
                <label className="flex flex-col items-center gap-1 text-[10.5px] text-[#a8a8b8] shrink-0">
                  <span>Màu viền</span>
                  <input
                    type="color"
                    value={project.lyrics.strokeColor ?? '#000000'}
                    onChange={(e) => onUpdateLyrics({ strokeColor: e.target.value })}
                    className="w-7 h-7 rounded cursor-pointer bg-transparent border border-[#30303d]"
                  />
                </label>
              </div>

              <SliderField
                label="Cỡ chữ"
                value={project.lyrics.fontSize}
                min={16}
                max={64}
                step={1}
                display={`${project.lyrics.fontSize}px`}
                onChange={(v) => onUpdateLyrics({ fontSize: v })}
              />
              <SliderField
                label="Độ đậm (Weight)"
                value={project.lyrics.fontWeight}
                min={400}
                max={700}
                step={100}
                display={`${project.lyrics.fontWeight}`}
                onChange={(v) => onUpdateLyrics({ fontWeight: v })}
              />
              <SliderField
                label="Giãn cách chữ"
                value={project.lyrics.letterSpacing}
                min={-1}
                max={6}
                step={0.2}
                display={`${project.lyrics.letterSpacing.toFixed(1)}px`}
                onChange={(v) => onUpdateLyrics({ letterSpacing: v })}
              />
              <SliderField
                label="Độ mờ nền sau chữ (Scrim)"
                value={project.lyrics.scrim}
                min={0}
                max={0.85}
                step={0.02}
                display={`${Math.round(project.lyrics.scrim * 100)}%`}
                onChange={(v) => onUpdateLyrics({ scrim: v })}
              />
              <SliderField
                label="Dịch ngang (X)"
                value={project.lyrics.offsetX}
                min={-25}
                max={25}
                step={1}
                display={`X ${project.lyrics.offsetX}%`}
                onChange={(v) => onUpdateLyrics({ offsetX: v })}
              />
              <SliderField
                label="Dịch dọc (Y)"
                value={project.lyrics.offsetY}
                min={-25}
                max={25}
                step={1}
                display={`Y ${project.lyrics.offsetY}%`}
                onChange={(v) => onUpdateLyrics({ offsetY: v })}
              />
              <SliderField
                label="Độ rộng vùng chữ"
                value={project.lyrics.maxWidth}
                min={26}
                max={88}
                step={1}
                display={`${project.lyrics.maxWidth}%`}
                onChange={(v) => onUpdateLyrics({ maxWidth: v })}
              />
            </div>

            {/* Lyric lines editor */}
            <div className="border-t border-[#1d1d26] pt-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-white">
                  Lời bài hát ({project.lines.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowImportBox((s) => !s)}
                    title="Dán lời / nhập LRC"
                    className="p-1.5 rounded bg-[#17171f] border border-[#262632] text-[#b4b4c4] hover:text-white cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleExportLrc}
                    title="Tải file LRC"
                    className="p-1.5 rounded bg-[#17171f] border border-[#262632] text-[#b4b4c4] hover:text-white cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextLine: LyricLine = {
                        id: `l-${Date.now()}`,
                        time: Number(currentTime.toFixed(1)),
                        text: 'Câu lời mới...',
                      };
                      onUpdateLines([...project.lines, nextLine].sort((a, b) => a.time - b.time));
                    }}
                    title="Thêm câu lời tại thời điểm hiện tại"
                    className="p-1.5 rounded bg-[#38bdf8] text-[#041019] hover:bg-[#7dd3fc] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {showImportBox && (
                <div className="space-y-2 p-2.5 rounded-md bg-[#14141b] border border-[#282834]">
                  <textarea
                    rows={5}
                    value={lrcDraft}
                    onChange={(e) => setLrcDraft(e.target.value)}
                    placeholder="Dán lời bài hát hoặc định dạng LRC:&#10;[00:02.00] Câu thứ nhất&#10;[00:06.50] Câu thứ hai"
                    className="w-full p-2 rounded bg-[#0c0c10] border border-[#23232e] text-xs text-white focus:outline-none focus:border-[#38bdf8] resize-none"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowImportBox(false)}
                      className="px-2.5 py-1 rounded text-[11px] text-[#9a9aaa] hover:text-white cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyLrc}
                      className="px-3 py-1 rounded text-[11px] font-medium bg-[#38bdf8] text-[#051018] cursor-pointer"
                    >
                      Áp dụng lời
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {[...project.lines]
                  .sort((a, b) => a.time - b.time)
                  .map((line) => {
                    const isCurrent =
                      currentTime >= line.time &&
                      currentTime <
                        (project.lines.find((l) => l.time > line.time)?.time ?? project.duration + 1);
                    return (
                      <div
                        key={line.id}
                        className={`p-2 rounded-md border space-y-1.5 transition-colors ${
                          isCurrent
                            ? 'bg-[#17212b] border-[#38bdf8]/50'
                            : 'bg-[#14141b] border-[#21212b]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step={0.1}
                            min={0}
                            value={line.time}
                            onChange={(e) => {
                              const val = Math.max(0, parseFloat(e.target.value) || 0);
                              onUpdateLines(
                                project.lines.map((l) => (l.id === line.id ? { ...l, time: val } : l))
                              );
                            }}
                            className="w-16 px-1.5 py-1 rounded bg-[#0c0c10] border border-[#252530] text-[11px] font-mono tabular-nums text-[#7dd3fc] focus:outline-none focus:border-[#38bdf8]"
                          />
                          <button
                            type="button"
                            onClick={() => onSeek(line.time)}
                            className="text-[10.5px] text-[#8e8e9e] hover:text-white cursor-pointer"
                          >
                            Xem
                          </button>
                          <div className="flex-1" />
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateLines(project.lines.filter((l) => l.id !== line.id))
                            }
                            className="p-1 text-[#707080] hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={line.text}
                          onChange={(e) =>
                            onUpdateLines(
                              project.lines.map((l) =>
                                l.id === line.id ? { ...l, text: e.target.value } : l
                              )
                            )
                          }
                          className="w-full px-2 py-1 rounded bg-[#0c0c10] border border-[#23232e] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
                        />
                        <input
                          type="text"
                          value={line.highlight ?? ''}
                          placeholder="Từ cần nhấn màu (tùy chọn)"
                          onChange={(e) =>
                            onUpdateLines(
                              project.lines.map((l) =>
                                l.id === line.id ? { ...l, highlight: e.target.value } : l
                              )
                            )
                          }
                          className="w-full px-2 py-0.5 rounded bg-transparent border border-dashed border-[#242430] text-[11px] text-[#a8a8b8] placeholder:text-[#555566] focus:outline-none focus:border-[#38bdf8]"
                        />
                        <div className="flex items-center gap-1.5 pt-1">
                          {line.imageUrl ? (
                            <img
                              src={line.imageUrl}
                              alt=""
                              className="w-10 h-6 rounded object-cover border border-[#2d2d3b] shrink-0 bg-black"
                            />
                          ) : (
                            <div className="w-10 h-6 rounded border border-dashed border-[#2d2d3b] flex items-center justify-center shrink-0">
                              <ImageIcon className="w-3 h-3 text-[#5c5c6e]" />
                            </div>
                          )}
                          <label className="px-2 py-0.5 rounded bg-[#1b1b24] border border-[#2b2b38] text-[10.5px] text-[#cfd0dc] hover:text-white hover:border-[#38bdf8]/60 cursor-pointer whitespace-nowrap">
                            <span>{line.imageUrl ? 'Đổi ảnh' : 'Gán ảnh'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleUploadLineImage(line.id, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {line.imageUrl && (
                            <>
                              <select
                                value={line.effect ?? 'zoom-in'}
                                onChange={(e) =>
                                  onUpdateLines(
                                    project.lines.map((l) =>
                                      l.id === line.id
                                        ? { ...l, effect: e.target.value as BRollEffect }
                                        : l
                                    )
                                  )
                                }
                                className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-[#0c0c10] border border-[#252530] text-[10.5px] text-[#b4b4c4] focus:outline-none focus:border-[#38bdf8]"
                              >
                                <option value="zoom-in">Zoom vào</option>
                                <option value="zoom-out">Zoom ra</option>
                                <option value="pan-left">Lia trái</option>
                                <option value="pan-right">Lia phải</option>
                                <option value="float">Lơ lửng</option>
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateLines(
                                    project.lines.map((l) =>
                                      l.id === line.id ? { ...l, imageUrl: undefined } : l
                                    )
                                  )
                                }
                                title="Gỡ ảnh B-roll"
                                className="text-[10.5px] text-[#707080] hover:text-rose-400 px-1 cursor-pointer"
                              >
                                ×
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </>
        )}

        {/* MOTION & PARTICLES TAB */}
        {tab === 'motion' && (
          <>
            <div className="space-y-3">
              <div className="text-xs font-medium text-white">Hiệu ứng hạt môi trường</div>
              <div className="grid grid-cols-3 gap-1.5">
                {PARTICLE_EFFECTS.map((pe) => (
                  <button
                    key={pe.id}
                    type="button"
                    onClick={() => onUpdateMotion({ particleEffect: pe.id })}
                    className={`py-1.5 px-1.5 rounded-md text-[11px] border transition-colors cursor-pointer ${
                      project.motion.particleEffect === pe.id
                        ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                        : 'bg-[#17171f] border-[#262632] text-[#a8a8b8] hover:text-white'
                    }`}
                  >
                    {pe.label}
                  </button>
                ))}
              </div>
              {project.motion.particleEffect !== 'none' && (
                <div className="space-y-3 pt-1">
                  <SliderField
                    label="Số lượng hạt"
                    value={project.motion.particleCount}
                    min={0}
                    max={120}
                    step={2}
                    display={`${project.motion.particleCount}`}
                    onChange={(v) => onUpdateMotion({ particleCount: v })}
                  />
                  <SliderField
                    label="Tốc độ bay"
                    value={project.motion.particleSpeed}
                    min={0.2}
                    max={2.4}
                    step={0.05}
                    onChange={(v) => onUpdateMotion({ particleSpeed: v })}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] text-[#a8a8b8]">Màu hạt</span>
                    <input
                      type="color"
                      value={project.motion.particleColor}
                      onChange={(e) => onUpdateMotion({ particleColor: e.target.value })}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border border-[#30303d]"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-[#1d1d26] pt-4 space-y-3">
              <div className="text-xs font-medium text-white">Hoạt ảnh sống động cho ảnh</div>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  { id: 'none', label: 'Tĩnh' },
                  { id: 'float', label: 'Lơ lửng' },
                  { id: 'kenburns', label: 'Zoom điện ảnh' },
                  { id: 'sway', label: 'Đu đưa nhẹ' },
                ] as const).map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => onUpdateMotion({ photoMotion: pm.id })}
                    className={`py-1.5 px-2 rounded-md text-[11px] border transition-colors cursor-pointer ${
                      (project.motion.photoMotion ?? 'none') === pm.id
                        ? 'bg-[#1a2c38] border-[#38bdf8]/60 text-white'
                        : 'bg-[#17171f] border-[#262632] text-[#a8a8b8] hover:text-white'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
              <ToggleRow
                label="Vòng sáng lan theo nhịp"
                checked={Boolean(project.motion.pulseRing)}
                onChange={(v) => onUpdateMotion({ pulseRing: v })}
              />
              <ToggleRow
                label="Vệt sáng quét ngang"
                checked={Boolean(project.motion.lightSweep)}
                onChange={(v) => onUpdateMotion({ lightSweep: v })}
              />
              <ToggleRow
                label="Sao băng rơi trên trời"
                checked={Boolean(project.motion.shootingStars)}
                onChange={(v) => onUpdateMotion({ shootingStars: v })}
              />
            </div>

            <div className="border-t border-[#1d1d26] pt-4 space-y-3">
              <div className="text-xs font-medium text-white">Chuyển động mở / kết video</div>
              <ToggleRow
                label="Mở đầu tụ hạt thành hình"
                checked={project.motion.introEnabled}
                onChange={(v) => onUpdateMotion({ introEnabled: v })}
              />
              {project.motion.introEnabled && (
                <SliderField
                  label="Thời lượng tụ hình"
                  value={project.motion.introDuration}
                  min={0.6}
                  max={5}
                  step={0.2}
                  display={`${project.motion.introDuration.toFixed(1)}s`}
                  onChange={(v) => onUpdateMotion({ introDuration: v })}
                />
              )}

              <ToggleRow
                label="Kết thúc tan thành hạt bay"
                checked={project.motion.outroEnabled}
                onChange={(v) => onUpdateMotion({ outroEnabled: v })}
              />
              {project.motion.outroEnabled && (
                <SliderField
                  label="Thời lượng tan biến"
                  value={project.motion.outroDuration}
                  min={0.6}
                  max={5}
                  step={0.2}
                  display={`${project.motion.outroDuration.toFixed(1)}s`}
                  onChange={(v) => onUpdateMotion({ outroDuration: v })}
                />
              )}
            </div>

            <div className="border-t border-[#1d1d26] pt-4 space-y-3.5">
              <div className="text-xs font-medium text-white">Nhịp điệu & Thời lượng</div>
              <ToggleRow
                label="Rung nhẹ theo nhịp nhạc"
                checked={project.motion.audioReactive}
                onChange={(v) => onUpdateMotion({ audioReactive: v })}
              />
              <SliderField
                label="Độ thở / chuyển động mềm"
                value={project.motion.breathStrength}
                min={0}
                max={1}
                step={0.05}
                display={`${Math.round(project.motion.breathStrength * 100)}%`}
                onChange={(v) => onUpdateMotion({ breathStrength: v })}
              />
              <SliderField
                label="Tốc độ hoạt cảnh"
                value={project.motion.sceneSpeed}
                min={0.3}
                max={2.0}
                step={0.05}
                display={`${project.motion.sceneSpeed.toFixed(2)}×`}
                onChange={(v) => onUpdateMotion({ sceneSpeed: v })}
              />
              <SliderField
                label="Tổng thời lượng video"
                value={project.duration}
                min={6}
                max={240}
                step={1}
                display={`${Math.round(project.duration)}s`}
                onChange={onUpdateDuration}
              />
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
