import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

export type CodeIntroStyleId =
  | 'vscode-python'
  | 'macos-terminal'
  | 'hacker-matrix'
  | 'minimal-editor'
  | 'vscode-dracula'
  | 'github-midnight';

export interface CodeIntroLyricItem {
  time: number;
  text: string;
}

export interface CodeIntroPreset {
  id: CodeIntroStyleId;
  title: string;
  subtitle: string;
  accent: string;
  defaultFile: string;
  defaultStartLine: number;
  previewBg: string;
}

export interface CodeIntroOptions {
  styleId: CodeIntroStyleId;
  aspectRatio: '16:9' | '9:16';
  duration: number; // 4..7 seconds
  filename: string;
  songTitle: string;
  lyricCount: number;
  lyricLines?: CodeIntroLyricItem[];
  startLine: number;
  sfxEnabled: boolean;
}

export const LINE_NUMBER_PRESETS = [1, 142, 298, 420, 864] as const;

export const CODE_INTRO_PRESETS: CodeIntroPreset[] = [
  {
    id: 'vscode-python',
    title: '1. VS Code Dark+',
    subtitle: 'Python · Lời thật · Bấm ▷',
    accent: '#4ade80',
    defaultFile: 'render_lyrics.py',
    defaultStartLine: 298,
    previewBg: 'linear-gradient(135deg, #1e1e1e 0%, #252526 60%, #0f172a 100%)',
  },
  {
    id: 'macos-terminal',
    title: '2. macOS Terminal',
    subtitle: 'zsh · Gõ lệnh · Log thật',
    accent: '#38bdf8',
    defaultFile: 'render.sh',
    defaultStartLine: 1,
    previewBg: 'linear-gradient(135deg, #0b0d12 0%, #1c1f26 60%, #05070a 100%)',
  },
  {
    id: 'hacker-matrix',
    title: '3. Cyberpunk IDE',
    subtitle: 'C++ · Ma trận & FFT · F5',
    accent: '#22d3ee',
    defaultFile: 'ascii_engine.cpp',
    defaultStartLine: 420,
    previewBg: 'linear-gradient(135deg, #020a0d 0%, #083344 55%, #000000 100%)',
  },
  {
    id: 'minimal-editor',
    title: '4. Trình soạn tối giản',
    subtitle: 'TypeScript · Lời đồng bộ',
    accent: '#fbbf24',
    defaultFile: 'lyrics.ts',
    defaultStartLine: 142,
    previewBg: 'linear-gradient(135deg, #141210 0%, #27221d 60%, #090807 100%)',
  },
  {
    id: 'vscode-dracula',
    title: '5. Dracula Pro',
    subtitle: 'TSX · Canvas loop thật',
    accent: '#bd93f9',
    defaultFile: 'AsciiStage.tsx',
    defaultStartLine: 356,
    previewBg: 'linear-gradient(135deg, #1b1726 0%, #282a36 60%, #110d1b 100%)',
  },
  {
    id: 'github-midnight',
    title: '6. GitHub Dark',
    subtitle: 'Node · FFmpeg & AAC thật',
    accent: '#58a6ff',
    defaultFile: 'export_pipeline.mjs',
    defaultStartLine: 864,
    previewBg: 'linear-gradient(135deg, #0d1117 0%, #161b22 60%, #05070a 100%)',
  },
];

interface Token {
  text: string;
  color: string;
}

export interface IntroSfxEvent {
  time: number;
  kind: 'key' | 'space' | 'enter' | 'click-down' | 'click-up' | 'boot';
  seed: number;
}

export function buildIntroSfxEvents(options: CodeIntroOptions): IntroSfxEvent[] {
  if (!options.sfxEnabled) return [];
  const dur = Math.max(3, options.duration);
  const events: IntroSfxEvent[] = [];

  if (options.styleId === 'macos-terminal') {
    const cmd = `python3 render_lyrics.py --audio "${options.songTitle}.mp3" --fps 60`;
    const typeEnd = dur * 0.44;
    for (let i = 0; i < cmd.length; i++) {
      const ch = cmd[i];
      const jitter = Math.sin(i * 19.37) * 0.006;
      const t = Math.max(0.06, (i / Math.max(1, cmd.length)) * typeEnd + jitter);
      events.push({ time: t, kind: ch === ' ' ? 'space' : 'key', seed: i + 1 });
    }
    events.push({ time: dur * 0.495, kind: 'enter', seed: 99 });
    events.push({ time: dur * 0.525, kind: 'boot', seed: 123 });
  } else {
    const keyCount = Math.max(14, Math.min(26, Math.round(dur * 4.6)));
    const typeEnd = dur * 0.36;
    for (let i = 0; i < keyCount; i++) {
      const frac = i / keyCount;
      const jitter = Math.sin(i * 27.91) * 0.014;
      const t = Math.max(0.06, 0.06 + frac * (typeEnd - 0.08) + jitter);
      events.push({ time: t, kind: i % 6 === 0 ? 'space' : 'key', seed: i + 7 });
    }
    const clickT = dur * 0.5;
    events.push({ time: clickT, kind: 'click-down', seed: 201 });
    events.push({ time: clickT + 0.068, kind: 'click-up', seed: 202 });
    events.push({ time: clickT + 0.14, kind: 'boot', seed: 303 });
  }

  return events.sort((a, b) => a.time - b.time);
}

function seededNoise(n: number): number {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

export function synthesizeIntroSfxPcm(
  options: CodeIntroOptions,
  sampleRate = 48000
): { left: Float32Array; right: Float32Array; sampleRate: number } {
  const totalSamples = Math.ceil(options.duration * sampleRate);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const events = buildIntroSfxEvents(options);
  for (const ev of events) {
    const startIdx = Math.floor(ev.time * sampleRate);
    if (startIdx >= totalSamples) continue;

    const pan =
      ev.kind === 'click-down' || ev.kind === 'click-up'
        ? 0.28
        : seededNoise(ev.seed * 3.1) * 0.2;
    const gainL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gainR = Math.sin(((pan + 1) * Math.PI) / 4);

    if (ev.kind === 'key' || ev.kind === 'space' || ev.kind === 'enter') {
      const pitchShift = 0.88 + (seededNoise(ev.seed * 5.7) * 0.5 + 0.5) * 0.26;
      const bodyHz =
        ev.kind === 'space'
          ? 145 * pitchShift
          : ev.kind === 'enter'
            ? 165 * pitchShift
            : 210 * pitchShift;
      const durSec = ev.kind === 'space' ? 0.055 : ev.kind === 'enter' ? 0.065 : 0.042;
      const len = Math.floor(durSec * sampleRate);
      const amp = ev.kind === 'enter' ? 0.42 : ev.kind === 'space' ? 0.34 : 0.28;
      let lp = 0;

      for (let i = 0; i < len && startIdx + i < totalSamples; i++) {
        const dt = i / sampleRate;
        const clickEnv = Math.exp(-dt * 210);
        const thockEnv = Math.exp(-dt * 75);
        const rawNoise = seededNoise(ev.seed * 1000 + i);
        lp = lp * 0.52 + rawNoise * 0.48;
        const crispClick = (rawNoise - lp * 0.7) * clickEnv * 0.9;
        const thock = Math.sin(2 * Math.PI * bodyHz * dt) * thockEnv * 0.55;
        const s = (crispClick + thock) * amp;
        left[startIdx + i] += s * gainL;
        right[startIdx + i] += s * gainR;
      }
    } else if (ev.kind === 'click-down' || ev.kind === 'click-up') {
      const isDown = ev.kind === 'click-down';
      const len = Math.floor(0.022 * sampleRate);
      const amp = isDown ? 0.55 : 0.32;
      const toneHz = isDown ? 2450 : 1950;
      for (let i = 0; i < len && startIdx + i < totalSamples; i++) {
        const dt = i / sampleRate;
        const env = Math.exp(-dt * 320);
        const snap =
          seededNoise(ev.seed * 900 + i) * env * 0.65 +
          Math.sin(2 * Math.PI * toneHz * dt) * Math.exp(-dt * 420) * 0.5;
        const s = snap * amp;
        left[startIdx + i] += s * gainL;
        right[startIdx + i] += s * gainR;
      }
    } else if (ev.kind === 'boot') {
      const len = Math.floor(0.36 * sampleRate);
      const freqs = [523.25, 783.99];
      for (let i = 0; i < len && startIdx + i < totalSamples; i++) {
        const dt = i / sampleRate;
        const env = Math.min(1, dt * 60) * Math.exp(-dt * 9);
        const n1 = Math.sin(2 * Math.PI * freqs[0] * dt);
        const n2 =
          dt > 0.06
            ? Math.sin(2 * Math.PI * freqs[1] * (dt - 0.06)) * Math.exp(-(dt - 0.06) * 8)
            : 0;
        const s = n1 * env * 0.14 + n2 * 0.13;
        left[startIdx + i] += s * 0.85;
        right[startIdx + i] += s * 0.85;
      }
    }
  }

  for (let i = 0; i < totalSamples; i++) {
    left[i] = Math.max(-0.92, Math.min(0.92, left[i]));
    right[i] = Math.max(-0.92, Math.min(0.92, right[i]));
  }
  return { left, right, sampleRate };
}

export function playLiveSfxHit(ctx: AudioContext, kind: IntroSfxEvent['kind']) {
  const now = ctx.currentTime;
  if (kind === 'key' || kind === 'space' || kind === 'enter') {
    const dur = kind === 'space' ? 0.055 : kind === 'enter' ? 0.065 : 0.04;
    const bufLen = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp((-i / ctx.sampleRate) * 190);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      kind === 'space' ? 1400 : kind === 'enter' ? 1700 : 2100 + Math.random() * 900;
    filter.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(kind === 'enter' ? 0.28 : 0.2, now);
    noise.connect(filter).connect(g).connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(kind === 'space' ? 140 : 200 + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.035);
    og.gain.setValueAtTime(kind === 'enter' ? 0.14 : 0.09, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.042);
  } else if (kind === 'click-down' || kind === 'click-up') {
    const bufLen = Math.floor(ctx.sampleRate * 0.02);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp((-i / ctx.sampleRate) * 320);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = kind === 'click-down' ? 2200 : 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(kind === 'click-down' ? 0.36 : 0.22, now);
    src.connect(hp).connect(g).connect(ctx.destination);
    src.start(now);
  } else if (kind === 'boot') {
    [523.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      g.gain.setValueAtTime(0.001, now + idx * 0.06);
      g.gain.linearRampToValueAtTime(0.08, now + idx * 0.06 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.3);
    });
  }
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawMouseCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  pressed: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (pressed ? 0.88 : 1), scale * (pressed ? 0.88 : 1));
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 22);
  ctx.lineTo(6, 17);
  ctx.lineTo(10.5, 25.5);
  ctx.lineTo(13.8, 23.8);
  ctx.lineTo(9.3, 15.2);
  ctx.lineTo(16.8, 14.8);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#09090b';
  ctx.stroke();
  ctx.restore();
}

function drawTokenLine(
  ctx: CanvasRenderingContext2D,
  tokens: Token[],
  x: number,
  y: number,
  maxChars?: number
): number {
  let curX = x;
  let remaining = maxChars ?? Number.POSITIVE_INFINITY;
  for (const tok of tokens) {
    if (remaining <= 0) break;
    const slice = tok.text.length > remaining ? tok.text.slice(0, remaining) : tok.text;
    ctx.fillStyle = tok.color;
    ctx.fillText(slice, curX, y);
    curX += ctx.measureText(slice).width;
    remaining -= slice.length;
  }
  return curX;
}

function countLineChars(tokens: Token[]): number {
  return tokens.reduce((sum, t) => sum + t.text.length, 0);
}

function fmtLyricTime(sec: number): string {
  return sec.toFixed(2).padStart(5, '0');
}

const DEFAULT_SAMPLE_LYRICS: CodeIntroLyricItem[] = [
  { time: 3.6, text: 'Nói yêu anh đi' },
  { time: 6.1, text: 'Khi em đang còn trẻ' },
  { time: 7.9, text: 'Em không thuộc về ai' },
  { time: 9.6, text: 'Chuyện tình còn chưa phai và' },
  { time: 12.1, text: 'Nói yêu anh đi' },
  { time: 14.8, text: 'Khi anh đang cần em' },
  { time: 16.6, text: 'Khi anh còn thương em nhiều lắm' },
  { time: 19.0, text: 'Nhiều hơn cách em đã từng thương người ta' },
  { time: 24.4, text: 'Nhiều hơn cả mây trời' },
  { time: 26.5, text: 'Cả cuộc đời không ai bằng anh đâu' },
];

interface Palette {
  kw: string;
  fn: string;
  str: string;
  id: string;
  num: string;
  p: string;
  cmt: string;
  cls: string;
}

function getPalette(styleId: CodeIntroStyleId): Palette {
  if (styleId === 'vscode-dracula') {
    return {
      kw: '#ff79c6',
      fn: '#50fa7b',
      str: '#f1fa8c',
      id: '#f8f8f2',
      num: '#bd93f9',
      p: '#f8f8f2',
      cmt: '#6272a4',
      cls: '#8be9fd',
    };
  }
  if (styleId === 'github-midnight') {
    return {
      kw: '#ff7b72',
      fn: '#d2a8ff',
      str: '#a5d6ff',
      id: '#c9d1d9',
      num: '#79c0ff',
      p: '#c9d1d9',
      cmt: '#8b949e',
      cls: '#ffa657',
    };
  }
  if (styleId === 'hacker-matrix') {
    return {
      kw: '#22d3ee',
      fn: '#67e8f9',
      str: '#a7f3d0',
      id: '#cbd5e1',
      num: '#38bdf8',
      p: '#94a3b8',
      cmt: '#475569',
      cls: '#5eead4',
    };
  }
  if (styleId === 'minimal-editor') {
    return {
      kw: '#f59e0b',
      fn: '#fde68a',
      str: '#7dd3fc',
      id: '#e7e5e4',
      num: '#fda4af',
      p: '#a8a29e',
      cmt: '#78716c',
      cls: '#d6d3d1',
    };
  }
  // VS Code Dark+ authentic palette
  return {
    kw: '#c586c0',
    fn: '#dcdcaa',
    str: '#ce9178',
    id: '#9cdcfe',
    num: '#b5cea8',
    p: '#d4d4d4',
    cmt: '#6a9955',
    cls: '#4ec9b0',
  };
}

function buildRealisticCodeLines(options: CodeIntroOptions, isPortrait: boolean): Token[][] {
  const c = getPalette(options.styleId);
  const srcLyrics =
    options.lyricLines && options.lyricLines.length > 0
      ? options.lyricLines
      : DEFAULT_SAMPLE_LYRICS;
  const maxShow = isPortrait ? 6 : 9;
  const shown = srcLyrics.slice(0, maxShow);
  const chars = ' .:-=+*#%@';

  if (options.styleId === 'vscode-python') {
    const lines: Token[][] = [
      [{ text: '"""Synced lyric cues & ASCII frame renderer (1920x1080 @ 60fps)."""', color: c.cmt }],
      [
        { text: 'LYRICS', color: c.id },
        { text: ': ', color: c.p },
        { text: 'list', color: c.cls },
        { text: '[', color: c.p },
        { text: 'tuple', color: c.cls },
        { text: '[', color: c.p },
        { text: 'float', color: c.cls },
        { text: ', ', color: c.p },
        { text: 'str', color: c.cls },
        { text: ']] = [', color: c.p },
      ],
    ];
    for (const l of shown) {
      const txt = l.text.length > (isPortrait ? 28 : 42) ? `${l.text.slice(0, isPortrait ? 26 : 40)}…` : l.text;
      lines.push([
        { text: '    (', color: c.p },
        { text: fmtLyricTime(l.time), color: c.num },
        { text: ', ', color: c.p },
        { text: `"${txt}"`, color: c.str },
        { text: '),', color: c.p },
      ]);
    }
    lines.push(
      [{ text: ']', color: c.p }],
      [{ text: '', color: c.p }],
      [
        { text: 'def ', color: '#569cd6' },
        { text: 'render_ascii_frame', color: c.fn },
        { text: '(img: ', color: c.p },
        { text: 'ndarray', color: c.cls },
        { text: ', t: ', color: c.p },
        { text: 'float', color: c.cls },
        { text: ', cell: ', color: c.p },
        { text: 'int', color: c.cls },
        { text: ' = ', color: c.p },
        { text: '7', color: c.num },
        { text: ') -> ', color: c.p },
        { text: 'None', color: '#569cd6' },
        { text: ':', color: c.p },
      ],
      [
        { text: '    ramp ', color: c.id },
        { text: '= ', color: c.p },
        { text: `"${chars}"`, color: c.str },
      ],
      [
        { text: '    luma ', color: c.id },
        { text: '= ', color: c.p },
        { text: '0.299', color: c.num },
        { text: ' * img[..., ', color: c.p },
        { text: '0', color: c.num },
        { text: '] + ', color: c.p },
        { text: '0.587', color: c.num },
        { text: ' * img[..., ', color: c.p },
        { text: '1', color: c.num },
        { text: '] + ', color: c.p },
        { text: '0.114', color: c.num },
        { text: ' * img[..., ', color: c.p },
        { text: '2', color: c.num },
        { text: ']', color: c.p },
      ],
      [
        { text: '    idx  ', color: c.id },
        { text: '= ', color: c.p },
        { text: 'np', color: c.cls },
        { text: '.', color: c.p },
        { text: 'clip', color: c.fn },
        { text: '((luma / ', color: c.p },
        { text: '255.0', color: c.num },
        { text: ') * (', color: c.p },
        { text: 'len', color: c.fn },
        { text: '(ramp) - ', color: c.p },
        { text: '1', color: c.num },
        { text: '), ', color: c.p },
        { text: '0', color: c.num },
        { text: ', ', color: c.p },
        { text: '9', color: c.num },
        { text: ').', color: c.p },
        { text: 'astype', color: c.fn },
        { text: '(', color: c.p },
        { text: 'int', color: c.cls },
        { text: ')', color: c.p },
      ],
      [
        { text: '    cue  ', color: c.id },
        { text: '= ', color: c.p },
        { text: 'next', color: c.fn },
        { text: '((s ', color: c.p },
        { text: 'for ', color: c.kw },
        { text: 'ts, s ', color: c.id },
        { text: 'in ', color: c.kw },
        { text: 'reversed', color: c.fn },
        { text: '(LYRICS) ', color: c.p },
        { text: 'if ', color: c.kw },
        { text: 't >= ts), ', color: c.p },
        { text: '""', color: c.str },
        { text: ')', color: c.p },
      ],
      [
        { text: '    draw_matrix', color: c.fn },
        { text: '(idx, ramp, glow=', color: c.p },
        { text: '8.0', color: c.num },
        { text: ', stroke=', color: c.p },
        { text: '5', color: c.num },
        { text: ', caption=cue)', color: c.p },
      ],
      [{ text: '', color: c.p }],
      [
        { text: 'if ', color: c.kw },
        { text: '__name__ ', color: c.id },
        { text: '== ', color: c.p },
        { text: '"__main__"', color: c.str },
        { text: ':', color: c.p },
      ],
      [
        { text: '    launch_visualizer', color: c.fn },
        { text: '(audio=', color: c.p },
        { text: `"${options.songTitle}.mp3"`, color: c.str },
        { text: ', cues=LYRICS)', color: c.p },
      ]
    );
    return lines;
  }

  if (options.styleId === 'hacker-matrix') {
    const lines: Token[][] = [
      [{ text: `// [ENGINE] ${options.songTitle} :: real-time ASCII compositor`, color: c.cmt }],
      [
        { text: 'static constexpr ', color: c.kw },
        { text: 'LyricCue ', color: c.cls },
        { text: 'kTimeline', color: c.id },
        { text: '[] = {', color: c.p },
      ],
    ];
    for (const l of shown) {
      const txt = l.text.length > (isPortrait ? 26 : 38) ? `${l.text.slice(0, isPortrait ? 24 : 36)}…` : l.text;
      lines.push([
        { text: '  { ', color: c.p },
        { text: `${l.time.toFixed(2)}f`, color: c.num },
        { text: ', ', color: c.p },
        { text: `"${txt}"`, color: c.str },
        { text: ' },', color: c.p },
      ]);
    }
    lines.push(
      [{ text: '};', color: c.p }],
      [{ text: '', color: c.p }],
      [
        { text: 'void ', color: c.kw },
        { text: 'CompositeFrame', color: c.fn },
        { text: '(', color: c.p },
        { text: 'FrameCtx', color: c.cls },
        { text: '& f, ', color: c.p },
        { text: 'double ', color: c.kw },
        { text: 't, ', color: c.p },
        { text: 'float ', color: c.kw },
        { text: 'bass) {', color: c.p },
      ],
      [
        { text: '  const char* ', color: c.kw },
        { text: 'ramp ', color: c.id },
        { text: '= ', color: c.p },
        { text: `"${chars}"`, color: c.str },
        { text: ';', color: c.p },
      ],
      [
        { text: '  for ', color: c.kw },
        { text: '(int y = ', color: c.p },
        { text: '0', color: c.num },
        { text: '; y < f.rows; ++y) {', color: c.p },
      ],
      [
        { text: '    float ', color: c.kw },
        { text: 'gain ', color: c.id },
        { text: '= ', color: c.p },
        { text: '1.0f ', color: c.num },
        { text: '+ bass * ', color: c.p },
        { text: '0.28f', color: c.num },
        { text: ';', color: c.p },
      ],
      [
        { text: '    f.', color: c.p },
        { text: 'emitRowGlyphs', color: c.fn },
        { text: '(y, ramp, gain, f.strokePx);', color: c.p },
      ],
      [{ text: '  }', color: c.p }],
      [
        { text: '  f.', color: c.p },
        { text: 'present', color: c.fn },
        { text: '(kTimeline, t);', color: c.p },
      ],
      [{ text: '}', color: c.p }]
    );
    return lines;
  }

  // TypeScript / TSX / Node ESM (used by Drac, GitHub, Minimal)
  const lines: Token[][] = [
    [{ text: `// ${options.songTitle} — synced lyric cues (${srcLyrics.length} lines)`, color: c.cmt }],
    [
      { text: 'export const ', color: c.kw },
      { text: 'SONG_TIMELINE', color: c.id },
      { text: ' = [', color: c.p },
    ],
  ];
  for (const l of shown) {
    const txt = l.text.length > (isPortrait ? 26 : 38) ? `${l.text.slice(0, isPortrait ? 24 : 36)}…` : l.text;
    lines.push([
      { text: '  { t: ', color: c.p },
      { text: fmtLyricTime(l.time), color: c.num },
      { text: ', text: ', color: c.p },
      { text: `"${txt}"`, color: c.str },
      { text: ' },', color: c.p },
    ]);
  }
  lines.push(
    [{ text: '] as const;', color: c.p }],
    [{ text: '', color: c.p }],
    [
      { text: 'export function ', color: c.kw },
      { text: 'renderFrame', color: c.fn },
      { text: '(ctx: ', color: c.p },
      { text: 'CanvasRenderingContext2D', color: c.cls },
      { text: ', t: ', color: c.p },
      { text: 'number', color: c.cls },
      { text: ') {', color: c.p },
    ],
    [
      { text: '  const ', color: c.kw },
      { text: 'active ', color: c.id },
      { text: '= SONG_TIMELINE.', color: c.p },
      { text: 'findLast', color: c.fn },
      { text: '((c) => t >= c.t);', color: c.p },
    ],
    [
      { text: '  const ', color: c.kw },
      { text: 'ramp   ', color: c.id },
      { text: '= ', color: c.p },
      { text: `"${chars}"`, color: c.str },
      { text: ';', color: c.p },
    ],
    [
      { text: '  const ', color: c.kw },
      { text: 'cellPx ', color: c.id },
      { text: '= ', color: c.p },
      { text: '7.5', color: c.num },
      { text: ';', color: c.p },
    ],
    [
      { text: '  drawAsciiMatrix', color: c.fn },
      { text: '(ctx, ramp, cellPx, { glow: ', color: c.p },
      { text: '8', color: c.num },
      { text: ', broll: ', color: c.p },
      { text: 'true', color: c.kw },
      { text: ' });', color: c.p },
    ],
    [
      { text: '  if ', color: c.kw },
      { text: '(active) ', color: c.p },
      { text: 'drawStrokedLyric', color: c.fn },
      { text: '(ctx, active.text, { stroke: ', color: c.p },
      { text: '5', color: c.num },
      { text: ' });', color: c.p },
    ],
    [{ text: '}', color: c.p }],
    [{ text: '', color: c.p }],
    [
      { text: 'await ', color: c.kw },
      { text: 'mountAndPlay', color: c.fn },
      { text: '({ title: ', color: c.p },
      { text: `"${options.songTitle}"`, color: c.str },
      { text: ', cues: SONG_TIMELINE });', color: c.p },
    ]
  );
  return lines;
}

function getLangLabel(styleId: CodeIntroStyleId): string {
  switch (styleId) {
    case 'vscode-dracula':
      return 'TypeScript JSX';
    case 'github-midnight':
      return 'JavaScript ESM';
    case 'hacker-matrix':
      return 'C++20';
    case 'minimal-editor':
      return 'TypeScript';
    default:
      return 'Python 3.12';
  }
}

export function renderCodeIntroFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: CodeIntroOptions,
  timeSec: number
) {
  const dur = Math.max(3, options.duration);
  const p = Math.max(0, Math.min(1, timeSec / dur));
  const isPortrait = height > width;
  const unit = Math.min(width, height) / 720;

  const typingProg = Math.min(1, p / 0.36);
  const cursorMove = easeInOutCubic((p - 0.28) / 0.22);
  const clickStart = 0.5;
  const isClicked = p >= clickStart;
  const isPressed = p >= clickStart && p < clickStart + 0.05;
  const clickRipple = p >= clickStart && p < clickStart + 0.14 ? (p - clickStart) / 0.14 : 0;
  const runProg = Math.max(0, Math.min(1, (p - 0.53) / 0.29));
  const fadeBlack = easeInOutCubic((p - 0.84) / 0.14);

  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, width, height);

  if (options.styleId === 'macos-terminal') {
    renderMacOsTerminal(ctx, width, height, options, unit, isPortrait, p, runProg, timeSec);
  } else {
    renderIdeStyle(
      ctx,
      width,
      height,
      options,
      unit,
      isPortrait,
      typingProg,
      cursorMove,
      isClicked,
      isPressed,
      clickRipple,
      runProg,
      timeSec
    );
  }

  if (fadeBlack > 0) {
    ctx.fillStyle = `rgba(0,0,0,${fadeBlack.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }
}

function drawActivityBarIcons(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  unit: number,
  accent: string
) {
  const cx = x + w / 2;
  ctx.save();
  ctx.strokeStyle = '#d4d4d8';
  ctx.lineWidth = Math.max(1.2, 1.5 * unit);

  // Active left indicator
  ctx.fillStyle = accent;
  ctx.fillRect(x, y + 8 * unit, 2 * unit, 28 * unit);

  // 1. Files icon (active)
  const s = 14 * unit;
  ctx.strokeRect(cx - s / 2, y + 14 * unit, s * 0.78, s);
  ctx.strokeRect(cx - s / 2 + 3 * unit, y + 18 * unit, s * 0.72, s * 0.88);

  // 2. Search icon
  ctx.strokeStyle = '#6e6e77';
  const sy = y + 58 * unit;
  ctx.beginPath();
  ctx.arc(cx - 1 * unit, sy, 5.5 * unit, 0, Math.PI * 2);
  ctx.moveTo(cx + 3 * unit, sy + 4 * unit);
  ctx.lineTo(cx + 7.5 * unit, sy + 8.5 * unit);
  ctx.stroke();

  // 3. Git branch icon
  const gy = y + 98 * unit;
  ctx.beginPath();
  ctx.arc(cx - 4 * unit, gy - 5 * unit, 2.2 * unit, 0, Math.PI * 2);
  ctx.arc(cx - 4 * unit, gy + 6 * unit, 2.2 * unit, 0, Math.PI * 2);
  ctx.arc(cx + 5 * unit, gy - 1 * unit, 2.2 * unit, 0, Math.PI * 2);
  ctx.moveTo(cx - 4 * unit, gy - 2.8 * unit);
  ctx.lineTo(cx - 4 * unit, gy + 3.8 * unit);
  ctx.moveTo(cx + 5 * unit, gy + 1.2 * unit);
  ctx.quadraticCurveTo(cx + 4 * unit, gy + 5 * unit, cx - 2 * unit, gy + 6 * unit);
  ctx.stroke();

  // 4. Run / Debug icon
  const ry = y + 138 * unit;
  ctx.beginPath();
  ctx.moveTo(cx - 5 * unit, ry - 6 * unit);
  ctx.lineTo(cx + 6 * unit, ry);
  ctx.lineTo(cx - 5 * unit, ry + 6 * unit);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function renderIdeStyle(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: CodeIntroOptions,
  unit: number,
  isPortrait: boolean,
  typingProg: number,
  cursorMove: number,
  isClicked: boolean,
  isPressed: boolean,
  clickRipple: number,
  runProg: number,
  timeSec: number
) {
  const isHacker = options.styleId === 'hacker-matrix';
  const isMinimal = options.styleId === 'minimal-editor';
  const isDracula = options.styleId === 'vscode-dracula';
  const isGithub = options.styleId === 'github-midnight';

  const bgMain = isHacker
    ? '#040a10'
    : isMinimal
      ? '#141210'
      : isDracula
        ? '#282a36'
        : isGithub
          ? '#0d1117'
          : '#1e1e1e';
  const bgBar = isHacker
    ? '#07131c'
    : isMinimal
      ? '#1a1714'
      : isDracula
        ? '#21222c'
        : isGithub
          ? '#161b22'
          : '#252526';
  const bgActivity = isHacker
    ? '#050f17'
    : isMinimal
      ? '#171411'
      : isDracula
        ? '#1f202a'
        : isGithub
          ? '#010409'
          : '#333333';
  const bgTerm = isHacker
    ? '#02070c'
    : isMinimal
      ? '#0e0c0a'
      : isDracula
        ? '#1e1f29'
        : isGithub
          ? '#090d12'
          : '#181818';
  const borderCol = isHacker
    ? '#0e7490'
    : isMinimal
      ? '#2d2822'
      : isDracula
        ? '#44475a'
        : isGithub
          ? '#30363d'
          : '#2d2d30';
  const accent = isHacker
    ? '#22d3ee'
    : isMinimal
      ? '#fbbf24'
      : isDracula
        ? '#bd93f9'
        : isGithub
          ? '#58a6ff'
          : '#4ade80';

  // Full crisp window occupying almost entire screen like a real screen capture
  const padX = isPortrait ? 0 : Math.round(28 * unit);
  const padY = isPortrait ? Math.round(62 * unit) : Math.round(22 * unit);
  const winX = padX;
  const winY = padY;
  const winW = width - padX * 2;
  const winH = height - padY * 2;
  const radius = isPortrait ? 0 : Math.round(10 * unit);

  ctx.save();
  if (radius > 0) {
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 32 * unit;
    drawRoundedRect(ctx, winX, winY, winW, winH, radius);
    ctx.fillStyle = bgMain;
    ctx.fill();
    ctx.clip();
  } else {
    ctx.fillStyle = bgMain;
    ctx.fillRect(winX, winY, winW, winH);
  }

  // Title / Tab Bar
  const titleH = Math.round((isPortrait ? 44 : 34) * unit);
  const actW = isPortrait ? 0 : Math.round(42 * unit);
  const tabBarY = winY;

  ctx.fillStyle = bgBar;
  ctx.fillRect(winX, tabBarY, winW, titleH);
  ctx.fillStyle = borderCol;
  ctx.fillRect(winX, tabBarY + titleH - 1, winW, 1);

  // Subtle macOS traffic lights on top-left
  const dotY = tabBarY + titleH / 2;
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(winX + (18 + idx * 18) * unit, dotY, 5.2 * unit, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  // Active filename tab + sibling realistic tabs
  const fileLabel = options.filename.trim() || 'render_lyrics.py';
  const siblingTabs = isPortrait
    ? [fileLabel]
    : [fileLabel, 'ascii_matrix.py', 'audio_sync.ts'];

  ctx.font = `500 ${Math.round((isPortrait ? 13 : 12.5) * unit)}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  let tabX = winX + (isPortrait ? 76 : 74) * unit;
  siblingTabs.forEach((name, i) => {
    const isActive = i === 0;
    const tw = Math.ceil(ctx.measureText(name).width + 32 * unit);
    if (isActive) {
      ctx.fillStyle = bgMain;
      ctx.fillRect(tabX, tabBarY, tw, titleH);
      ctx.fillStyle = accent;
      ctx.fillRect(tabX, tabBarY, tw, Math.max(2, 2 * unit));
    }
    ctx.fillStyle = borderCol;
    ctx.fillRect(tabX + tw - 1, tabBarY, 1, titleH);
    ctx.fillStyle = isActive ? '#f4f4f5' : '#858590';
    ctx.fillText(name, tabX + 16 * unit, dotY + 0.5);
    tabX += tw;
  });

  // Authentic compact Run icon button (▷) in top-right editor toolbar
  const runW = Math.round((isPortrait ? 72 : 76) * unit);
  const runH = Math.round((isPortrait ? 28 : 24) * unit);
  const runX = winX + winW - runW - 12 * unit;
  const runY = tabBarY + (titleH - runH) / 2;
  const runCx = runX + runW / 2;
  const runCy = runY + runH / 2;

  ctx.save();
  drawRoundedRect(ctx, runX, runY, runW, runH, 4 * unit);
  ctx.fillStyle = isPressed ? accent : isClicked ? `${accent}30` : 'rgba(255,255,255,0.06)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = isClicked ? accent : 'rgba(255,255,255,0.14)';
  ctx.stroke();

  const tri = 4.6 * unit;
  ctx.beginPath();
  ctx.moveTo(runCx - 16 * unit, runCy - tri);
  ctx.lineTo(runCx - 16 * unit, runCy + tri);
  ctx.lineTo(runCx - 16 * unit + tri * 1.5, runCy);
  ctx.closePath();
  ctx.fillStyle = isPressed ? '#06100a' : accent;
  ctx.fill();

  ctx.font = `600 ${Math.round(11.5 * unit)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = isPressed ? '#06100a' : '#f4f4f5';
  ctx.fillText(isHacker ? 'F5' : 'Run', runCx - 3 * unit, runCy + 0.5);
  ctx.restore();

  // Breadcrumb bar just below tabs
  const bcH = Math.round(22 * unit);
  const bcY = tabBarY + titleH;
  ctx.fillStyle = bgMain;
  ctx.fillRect(winX + actW, bcY, winW - actW, bcH);
  ctx.fillStyle = '#7c7c88';
  ctx.font = `400 ${Math.round(11 * unit)}px "JetBrains Mono", monospace`;
  ctx.fillText(`src  ›  engine  ›  ${fileLabel}  ›  render_frame()`, winX + actW + 14 * unit, bcY + bcH / 2);

  // Far-left Activity Bar (real VS Code silhouette)
  if (actW > 0) {
    ctx.fillStyle = bgActivity;
    ctx.fillRect(winX, tabBarY + titleH, actW, winH - titleH);
    drawActivityBarIcons(ctx, winX, tabBarY + titleH + 8 * unit, actW, unit, accent);
  }

  // Status bar at bottom
  const statusBarH = Math.round(24 * unit);
  const sbY = winY + winH - statusBarH;

  // Bottom sliding Terminal drawer once Run is clicked
  const termOpen = easeOutCubic(isClicked ? Math.min(1, runProg * 4.5) : 0);
  const maxTermH = Math.round((winH - titleH - bcH - statusBarH) * (isPortrait ? 0.34 : 0.33));
  const termH = Math.round(maxTermH * termOpen);

  // Authentic REAL thin scrollbar (NO fake blocky minimap!)
  const editorTop = bcY + bcH + 6 * unit;
  const editorBottom = sbY - termH;
  const editorH = Math.max(40, editorBottom - editorTop);
  const baseLine = Math.max(1, Math.round(options.startLine || 1));
  const scrollRatio = Math.min(0.84, Math.max(0.05, baseLine / Math.max(baseLine + 160, 960)));
  const thumbH = Math.max(36 * unit, editorH * 0.2);
  const thumbY = editorTop + scrollRatio * (editorH - thumbH);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(winX + winW - 7 * unit, thumbY, 4 * unit, thumbH);

  // Code lines — compact, dense, crisp real IDE sizing!
  const codeLines = buildRealisticCodeLines(options, isPortrait);
  const maxLineNumStr = String(baseLine + codeLines.length);
  const gutterW = Math.max(44, 24 + maxLineNumStr.length * 9) * unit;
  const fontSize = Math.round((isPortrait ? 13.5 : 14.5) * unit);
  const lineH = Math.round(fontSize * 1.56);
  ctx.font = `400 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';

  const codeStartX = winX + actW + gutterW + 14 * unit;
  const codeStartY = editorTop + 14 * unit;

  const totalChars = codeLines.reduce((s, l) => s + countLineChars(l), 0);
  // Start with ~82% already written so screen immediately looks full & real, type the final call!
  const revealedTotal = Math.floor(totalChars * (0.82 + 0.18 * typingProg));
  let usedChars = 0;
  let caretX = codeStartX;
  let caretY = codeStartY;
  let activeLineNum = baseLine;
  let activeCol = 1;

  ctx.save();
  ctx.beginPath();
  ctx.rect(winX + actW, editorTop, winW - actW - 10 * unit, editorH);
  ctx.clip();

  codeLines.forEach((line, idx) => {
    const ly = codeStartY + idx * lineH;
    if (ly > editorBottom - 8 * unit) return;

    const lineNum = baseLine + idx;
    const len = countLineChars(line);
    const allowed = Math.max(0, revealedTotal - usedChars);
    const isActiveLine = allowed > 0 && allowed <= len && !isClicked;

    if (isActiveLine) {
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fillRect(winX + actW, ly - lineH * 0.5, winW - actW, lineH);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = isActiveLine ? '#c8c8d2' : '#585866';
    ctx.fillText(String(lineNum), winX + actW + gutterW - 6 * unit, ly);

    if (allowed > 0 || usedChars === 0) {
      ctx.textAlign = 'left';
      const endX = drawTokenLine(ctx, line, codeStartX, ly, allowed);
      if (allowed <= len) {
        caretX = endX + 1.5 * unit;
        caretY = ly;
        activeLineNum = lineNum;
        activeCol = allowed + 1;
      }
    }
    usedChars += len;
  });

  if (!isClicked && Math.sin(timeSec * 11) > -0.15) {
    ctx.fillStyle = accent;
    ctx.fillRect(caretX, caretY - fontSize * 0.56, 2 * unit, fontSize * 1.12);
  }
  ctx.restore();

  // Realistic bottom panel (PROBLEMS | OUTPUT | DEBUG CONSOLE | TERMINAL)
  if (termH > 6) {
    const termY = sbY - termH;
    ctx.fillStyle = bgTerm;
    ctx.fillRect(winX + actW, termY, winW - actW, termH);
    ctx.fillStyle = borderCol;
    ctx.fillRect(winX + actW, termY, winW - actW, 1);

    const tHeaderH = Math.round(28 * unit);
    ctx.font = `500 ${Math.round(10.5 * unit)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const panelTabs = ['PROBLEMS', 'OUTPUT', 'DEBUG CONSOLE', 'TERMINAL'];
    let px = winX + actW + 16 * unit;
    panelTabs.forEach((lbl, idx) => {
      const active = idx === 3;
      ctx.fillStyle = active ? '#f4f4f5' : '#6e6e7a';
      ctx.fillText(lbl, px, termY + tHeaderH / 2);
      const w = ctx.measureText(lbl).width;
      if (active) {
        ctx.fillStyle = accent;
        ctx.fillRect(px, termY + tHeaderH - 2, w, 1.5);
      }
      px += w + 20 * unit;
    });

    const tFont = Math.round((isPortrait ? 12.5 : 13) * unit);
    ctx.font = `400 ${tFont}px "JetBrains Mono", monospace`;
    const tx = winX + actW + 16 * unit;
    const tStep = Math.round(tFont * 1.62);
    let ty = termY + tHeaderH + 14 * unit;

    const logs: { p: number; text: string; color: string }[] = [
      {
        p: 0.0,
        text: `user@macbook ~/studio % python3 ${fileLabel} --line ${baseLine}`,
        color: '#e4e4e7',
      },
      {
        p: 0.14,
        text: `[audio] decoded "${options.songTitle}.mp3" (60.32s, 44100 Hz, stereo)`,
        color: '#94a3b8',
      },
      {
        p: 0.30,
        text: `[lyrics] loaded ${options.lyricCount} synced cues · offset=0.00s`,
        color: accent,
      },
      {
        p: 0.48,
        text: `[ascii] preloaded 16 B-roll frames · shader=pixel_matrix`,
        color: '#38bdf8',
      },
      {
        p: 0.68,
        text: `✓ ready — opening fullscreen output...`,
        color: '#fde047',
      },
    ];
    for (const row of logs) {
      if (runProg >= row.p && ty < sbY - 10 * unit) {
        ctx.fillStyle = row.color;
        ctx.fillText(row.text, tx, ty);
        ty += tStep;
      }
    }
  }

  // Real VS Code Status Bar
  ctx.fillStyle = isDracula
    ? '#191a21'
    : isGithub
      ? '#010409'
      : isHacker
        ? '#051520'
        : isMinimal
          ? '#1a1613'
          : isClicked
            ? '#166534'
            : '#007acc';
  ctx.fillRect(winX, sbY, winW, statusBarH);

  ctx.font = `400 ${Math.round(11 * unit)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#f8fafc';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(
    `main*   ⊗ 0   △ 0    ${isClicked ? 'Running build...' : 'Ready'}`,
    winX + 12 * unit,
    sbY + statusBarH / 2
  );

  ctx.textAlign = 'right';
  const rightInfo = isPortrait
    ? `Ln ${activeLineNum}, Col ${activeCol}`
    : `Ln ${activeLineNum}, Col ${activeCol}    Spaces: 4    UTF-8    ${getLangLabel(options.styleId)}`;
  ctx.fillText(rightInfo, winX + winW - 12 * unit, sbY + statusBarH / 2);

  ctx.restore();

  if (radius > 0) {
    drawRoundedRect(ctx, winX, winY, winW, winH, radius);
    ctx.lineWidth = 1;
    ctx.strokeStyle = borderCol;
    ctx.stroke();
  }

  if (clickRipple > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(runCx, runCy, (8 + clickRipple * 36) * unit, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = (1 - clickRipple) * 0.75;
    ctx.lineWidth = 2 * unit;
    ctx.stroke();
    ctx.restore();
  }

  const startMx = winX + winW * 0.45;
  const startMy = winY + winH * 0.65;
  const mx = startMx + (runCx - startMx) * cursorMove;
  const my = startMy + (runCy - startMy) * cursorMove;
  if (cursorMove > 0 && runProg < 0.72) {
    drawMouseCursor(ctx, mx, my, unit * 1.05, isPressed);
  }
}

function renderMacOsTerminal(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: CodeIntroOptions,
  unit: number,
  isPortrait: boolean,
  p: number,
  runProg: number,
  timeSec: number
) {
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, width, height);

  const padX = isPortrait ? 0 : Math.round(48 * unit);
  const padY = isPortrait ? Math.round(80 * unit) : Math.round(44 * unit);
  const winX = padX;
  const winY = padY;
  const winW = width - padX * 2;
  const winH = height - padY * 2;
  const radius = isPortrait ? 0 : Math.round(12 * unit);

  ctx.save();
  if (radius > 0) {
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 40 * unit;
    drawRoundedRect(ctx, winX, winY, winW, winH, radius);
    ctx.fillStyle = '#0c0f14';
    ctx.fill();
    ctx.clip();
  } else {
    ctx.fillStyle = '#0c0f14';
    ctx.fillRect(winX, winY, winW, winH);
  }

  const barH = Math.round(38 * unit);
  ctx.fillStyle = '#181c24';
  ctx.fillRect(winX, winY, winW, barH);
  ctx.fillStyle = '#272c38';
  ctx.fillRect(winX, winY + barH - 1, winW, 1);

  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(winX + (20 + idx * 18) * unit, winY + barH / 2, 5.5 * unit, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  ctx.font = `500 ${Math.round(12.5 * unit)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('dtl — ascii-studio — zsh — 132×38', winX + winW / 2, winY + barH / 2);

  const fontSize = Math.round((isPortrait ? 13.5 : 15) * unit);
  const lineH = Math.round(fontSize * 1.72);
  ctx.font = `400 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';

  const tx = winX + 24 * unit;
  let ty = winY + barH + 30 * unit;

  ctx.fillStyle = '#64748b';
  ctx.fillText(`Last login: Mon Dec 21 08:14:22 on ttys002`, tx, ty);
  ty += lineH * 1.1;

  const cmd = `python3 render_lyrics.py --audio "${options.songTitle}.mp3" --fps 60`;
  const typeFrac = Math.min(1, p / 0.44);
  const shownCmd = cmd.slice(0, Math.floor(cmd.length * typeFrac));

  const promptStr = 'dtl@mbp studio % ';
  ctx.fillStyle = '#4ade80';
  ctx.fillText(promptStr, tx, ty);
  const afterPromptX = tx + ctx.measureText(promptStr).width;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(shownCmd, afterPromptX, ty);

  if (p < 0.5 && Math.sin(timeSec * 12) > -0.1) {
    const cx = afterPromptX + ctx.measureText(shownCmd).width + 2 * unit;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx, ty - fontSize * 0.54, 7.5 * unit, fontSize * 1.08);
  }

  if (p >= 0.5) {
    ty += lineH * 1.15;
    const rows = [
      { t: 0.0, text: `[io]   reading audio stream: 44100Hz / 2ch / 60.32s`, color: '#94a3b8' },
      { t: 0.16, text: `[sync] verified ${options.lyricCount} lyric timestamps from LRC`, color: '#4ade80' },
      { t: 0.34, text: `[gpu]  compiled ASCII cell ramp (" .:-=+*#%@")`, color: '#38bdf8' },
      { t: 0.52, text: `[broll] preloaded 16 keyframe textures`, color: '#c084fc' },
    ];
    for (const r of rows) {
      if (runProg >= r.t) {
        ctx.fillStyle = r.color;
        ctx.fillText(r.text, tx, ty);
        ty += lineH;
      }
    }

    if (runProg >= 0.4) {
      const pct = Math.min(1, (runProg - 0.4) / 0.5);
      const blocks = 24;
      const filled = Math.round(pct * blocks);
      const bar = '█'.repeat(filled) + '░'.repeat(blocks - filled);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`rendering [${bar}] ${Math.round(pct * 100)}%`, tx, ty);
      ty += lineH * 1.15;
    }

    if (runProg >= 0.88) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('▶ launching fullscreen output...', tx, ty);
    }
  }

  ctx.restore();

  if (radius > 0) {
    drawRoundedRect(ctx, winX, winY, winW, winH, radius);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#272c38';
    ctx.stroke();
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function exportCodeIntroMp4(
  options: CodeIntroOptions,
  onProgress: (p: number) => void
): Promise<string> {
  const isPortrait = options.aspectRatio === '9:16';
  const width = isPortrait ? 1080 : 1920;
  const height = isPortrait ? 1920 : 1080;
  const fps = 30;
  const totalFrames = Math.ceil(options.duration * fps);
  const slug = options.styleId.replace(/[^a-z0-9-]+/gi, '-');
  const ratioSlug = options.aspectRatio.replace(':', 'x');

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Không khởi tạo được bộ vẽ canvas.');

  if (typeof VideoEncoder !== 'undefined') {
    const codecs = ['avc1.64002a', 'avc1.640028', 'avc1.4d002a', 'avc1.42001f'];
    let pickedVideo: VideoEncoderConfig | null = null;
    for (const codec of codecs) {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate: 7_500_000,
        framerate: fps,
      };
      try {
        const res = await VideoEncoder.isConfigSupported(cfg);
        if (res.supported) {
          pickedVideo = res.config ?? cfg;
          break;
        }
      } catch {
        // try next
      }
    }

    let pickedAudio: AudioEncoderConfig | null = null;
    const sampleRate = 48000;
    if (options.sfxEnabled && typeof AudioEncoder !== 'undefined') {
      const aCfg: AudioEncoderConfig = {
        codec: 'mp4a.40.2',
        sampleRate,
        numberOfChannels: 2,
        bitrate: 128_000,
      };
      try {
        const aRes = await AudioEncoder.isConfigSupported(aCfg);
        if (aRes.supported) pickedAudio = aRes.config ?? aCfg;
      } catch {
        pickedAudio = null;
      }
    }

    if (pickedVideo) {
      const target = new ArrayBufferTarget();
      const muxer = new Muxer({
        target,
        video: { codec: 'avc', width, height },
        audio: pickedAudio ? { codec: 'aac', numberOfChannels: 2, sampleRate } : undefined,
        fastStart: 'in-memory',
      });

      const videoEncoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (e) => {
          console.error('CodeIntro VideoEncoder error:', e);
        },
      });
      videoEncoder.configure(pickedVideo);

      if (pickedAudio) {
        const { left, right } = synthesizeIntroSfxPcm(options, sampleRate);
        const audioEncoder = new AudioEncoder({
          output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
          error: (e) => {
            console.error('CodeIntro AudioEncoder error:', e);
          },
        });
        audioEncoder.configure(pickedAudio);

        const chunkSize = 4096;
        for (let offset = 0; offset < left.length; offset += chunkSize) {
          const len = Math.min(chunkSize, left.length - offset);
          const planar = new Float32Array(len * 2);
          planar.set(left.subarray(offset, offset + len), 0);
          planar.set(right.subarray(offset, offset + len), len);
          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate,
            numberOfFrames: len,
            numberOfChannels: 2,
            timestamp: Math.round((offset * 1_000_000) / sampleRate),
            data: planar,
          });
          audioEncoder.encode(audioData);
          audioData.close();
          while (audioEncoder.encodeQueueSize > 20) {
            await new Promise((r) => setTimeout(r, 4));
          }
        }
        await audioEncoder.flush();
        audioEncoder.close();
      }

      const frameDurUs = Math.round(1_000_000 / fps);
      for (let i = 0; i < totalFrames; i++) {
        renderCodeIntroFrame(ctx, width, height, options, i / fps);
        const frame = new VideoFrame(canvas, {
          timestamp: Math.round((i * 1_000_000) / fps),
          duration: frameDurUs,
        });
        videoEncoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
        frame.close();

        while (videoEncoder.encodeQueueSize > 8) {
          await new Promise((r) => setTimeout(r, 6));
        }
        if (i % 4 === 0 || i === totalFrames - 1) {
          onProgress((i + 1) / totalFrames);
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      await videoEncoder.flush();
      videoEncoder.close();
      muxer.finalize();
      const filename = `intro-${slug}-L${options.startLine}-${ratioSlug}.mp4`;
      downloadBlob(new Blob([target.buffer], { type: 'video/mp4' }), filename);
      return filename;
    }
  }

  const stream = canvas.captureStream(fps);
  const mime = MediaRecorder.isTypeSupported('video/mp4')
    ? 'video/mp4'
    : 'video/webm;codecs=vp9';
  const ext = mime.includes('mp4') ? 'mp4' : 'webm';
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 7_500_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };
  const done = new Promise<void>((res) => {
    recorder.onstop = () => res();
  });
  recorder.start();
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = (performance.now() - start) / 1000;
      renderCodeIntroFrame(ctx, width, height, options, Math.min(options.duration, elapsed));
      onProgress(Math.min(1, elapsed / options.duration));
      if (elapsed >= options.duration) {
        recorder.stop();
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
  await done;
  stream.getTracks().forEach((tr) => tr.stop());
  const filename = `intro-${slug}-L${options.startLine}-${ratioSlug}.${ext}`;
  downloadBlob(new Blob(chunks, { type: mime }), filename);
  return filename;
}
