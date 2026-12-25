export type BuiltinSceneId =
  | 'butterfly'
  | 'flower'
  | 'kitsune'
  | 'cats'
  | 'sunset'
  | 'angel'
  | 'lovestars'
  | 'christmas-tree';

export type SourceMode = 'preset' | 'image';

export type AspectRatioId = '16:9' | '9:16' | '1:1' | '4:5';

export type ColorMode =
  | 'original'
  | 'monochrome'
  | 'duotone'
  | 'ice'
  | 'rose'
  | 'amber'
  | 'emerald';

export type ParticleEffect =
  | 'none'
  | 'stars'
  | 'petals'
  | 'fireflies'
  | 'hearts'
  | 'birds'
  | 'snow'
  | 'feathers';

export type LyricLayout =
  | 'split-right'
  | 'bottom-center'
  | 'stack-right'
  | 'left-poetic'
  | 'center-dual';

export type LyricAnimation =
  | 'typewriter'
  | 'word-by-word'
  | 'fade-lift'
  | 'karaoke'
  | 'instant';

export type RenderStyle = 'ascii' | 'dots' | 'blocks' | 'bars' | 'hybrid';

export type LyricTextStyle = 'smooth' | 'pixel' | 'ascii';

export type TransitionMode = 'none' | 'assemble' | 'bloom' | 'dissolve';

export type BRollEffect = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'float';

export interface LyricLine {
  id: string;
  time: number; // seconds
  text: string;
  highlight?: string; // optional word/phrase to tint with accent color
  imageUrl?: string; // optional B-roll image matched to this lyric line
  effect?: BRollEffect; // optional camera motion for this B-roll shot
}

export interface ImageSettings {
  zoom: number; // 0.5 - 2.5
  offsetX: number; // -50 to 50 (%)
  offsetY: number; // -50 to 50 (%)
  brightness: number; // 0.3 - 2.0
  contrast: number; // 0.4 - 2.6
  saturation: number; // 0 - 2.2
  gamma: number; // 0.5 - 2.2
  threshold: number; // 0 - 0.55 black cutoff
  invert: boolean;
  flipX: boolean;
  flipY: boolean;
  blur: number; // 0 - 6 px
  vignette: number; // 0 - 1
  bgColor: string;
  bgOpacity: number; // 0 - 1 original image blend behind ASCII
}

export interface AsciiSettings {
  renderStyle: RenderStyle;
  charset: string;
  cellSize: number; // 5 - 22 px (reference at 1280px width)
  density: number; // 0.5 - 1.4 spacing factor
  glyphScale: number; // 0.65 - 1.5
  colorMode: ColorMode;
  tintPrimary: string;
  tintSecondary: string;
  glow: number; // 0 - 20
  jitter: number; // 0 - 1 subtle shimmer
  fontFamily: string;
  scanlines: number; // 0 - 0.5
}

export interface LyricSettings {
  enabled: boolean;
  layout: LyricLayout;
  animation: LyricAnimation;
  fontFamily: string;
  fontSize: number; // 18 - 72 px (reference at 1280px width)
  fontWeight: number; // 400 - 700
  letterSpacing: number; // -1 to 8 px
  lineHeight: number; // 1.1 - 1.9
  color: string;
  accentColor: string;
  inactiveOpacity: number; // 0 - 0.7
  shadowBlur: number; // 0 - 24
  offsetX: number; // -30 to 30 %
  offsetY: number; // -30 to 30 %
  maxWidth: number; // 25 - 90 %
  uppercase: boolean;
  italic: boolean;
  scrim: number; // 0 - 0.8 backdrop readability gradient
  textStyle: LyricTextStyle;
  strokeWidth: number; // 0 - 10 px black outline
  strokeColor: string;
}

export interface MotionSettings {
  particleEffect: ParticleEffect;
  particleCount: number; // 0 - 120
  particleColor: string;
  particleSpeed: number; // 0.2 - 2.5
  introEnabled: boolean;
  introDuration: number; // 0.5 - 5 s
  outroEnabled: boolean;
  outroDuration: number; // 0.5 - 5 s
  breathStrength: number; // 0 - 1
  audioReactive: boolean;
  sceneSpeed: number; // 0.3 - 2.2
  photoMotion?: 'none' | 'float' | 'kenburns' | 'sway';
  lightSweep?: boolean;
  pulseRing?: boolean;
  shootingStars?: boolean;
}

export interface StudioProject {
  id: string;
  name: string;
  sourceMode: SourceMode;
  presetId: BuiltinSceneId;
  customImageUrl: string | null;
  aspectRatio: AspectRatioId;
  duration: number; // seconds
  image: ImageSettings;
  ascii: AsciiSettings;
  lyrics: LyricSettings;
  motion: MotionSettings;
  lines: LyricLine[];
  defaultAudioUrl?: string;
  defaultAudioName?: string;
  brollEnabled?: boolean;
  extendedBgUrl?: string; // optional outpainted widescreen background behind an animated sprite
  spriteUrl?: string; // optional isolated black-background subject animated independently (e.g., wing flap)
  codePanel?: boolean; // optional scrolling Python code window matching particle animations
}

export interface StudioPresetMeta {
  id: string;
  sceneId: BuiltinSceneId;
  group: 'song' | 'classic';
  title: string;
  subtitle: string;
  accent: string;
  gradient: string;
  thumbnailUrl?: string;
  project: StudioProject;
}

export interface ExportOptions {
  resolution: '720p' | '1080p';
  fps: 30 | 60;
  includeAudio: boolean;
  bitrateMbps: number;
}
