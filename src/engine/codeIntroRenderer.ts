import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

export type CodeIntroStyleId =
  | 'vscode-python'
  | 'macos-terminal'
  | 'hacker-matrix'
  | 'minimal-editor'
  | 'vscode-dracula'
  | 'github-midnight';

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
  startLine: number; // e.g. 1, 142, 298, 420, 864
  sfxEnabled: boolean;
}

export const LINE_NUMBER_PRESETS = [1, 142, 298, 420, 864] as const;

export const CODE_INTRO_PRESETS: CodeIntroPreset[] = [
  {
    id: 'vscode-python',
    title: '1. VS Code Dark+',
    subtitle: 'Python · Bấm Run ▶ · Terminal',
    accent: '#4ade80',
    defaultFile: 'hon_ca_may_troi.py',
    defaultStartLine: 298,
    previewBg: 'linear-gradient(135deg, #1e1e1e 0%, #252526 60%, #0f172a 100%)',
  },
  {
    id: 'macos-terminal',
    title: '2. macOS Terminal',
    subtitle: 'zsh · Gõ lệnh · Thanh chạy 100%',
    accent: '#38bdf8',
    defaultFile: 'render.sh',
    defaultStartLine: 1,
    previewBg: 'linear-gradient(135deg, #0b0d12 0%, #1c1f26 60%, #05070a 100%)',
  },
  {
    id: 'hacker-matrix',
    title: '3. Cyberpunk IDE',
    subtitle: 'C++ Shader · Nhấn F5 · CRT',
    accent: '#22d3ee',
    defaultFile: 'ascii_engine.cpp',
    defaultStartLine: 420,
    previewBg: 'linear-gradient(135deg, #020a0d 0%, #083344 55%, #000000 100%)',
  },
  {
    id: 'minimal-editor',
    title: '4. Trình soạn tối giản',
    subtitle: 'TypeScript · Tông ấm · Bấm Play',
    accent: '#fbbf24',
    defaultFile: 'lyrics.ts',
    defaultStartLine: 142,
    previewBg: 'linear-gradient(135deg, #141210 0%, #27221d 60%, #090807 100%)',
  },
  {
    id: 'vscode-dracula',
    title: '5. Dracula Pro',
    subtitle: 'TSX · Tím hồng neon · Bấm Run',
    accent: '#c084fc',
    defaultFile: 'Visualizer.tsx',
    defaultStartLine: 356,
    previewBg: 'linear-gradient(135deg, #1b1726 0%, #282a36 60%, #110d1b 100%)',
  },
  {
    id: 'github-midnight',
    title: '6. GitHub Dark',
    subtitle: 'GLSL/Node · Xanh đêm · Chuyên nghiệp',
    accent: '#58a6ff',
    defaultFile: 'pipeline.mjs',
    defaultStartLine: 864,
    previewBg: 'linear-gradient(135deg, #0d1117 0%, #161b22 60%, #05070a 100%)',
  },
];

interface Token {
  text: string;
  color: string;
}

export interface IntroSfxEvent {
  time: number; // seconds
  kind: 'key' | 'space' | 'enter' | 'click-down' | 'click-up' | 'boot';
  seed: number;
}

/**
 * Deterministic timeline of mechanical keyboard clicks, mouse click, and launch chime
 * synced identically between live preview and exported MP4 audio track!
 */
export function buildIntroSfxEvents(options: CodeIntroOptions): IntroSfxEvent[] {
  if (!options.sfxEnabled) return [];
  const dur = Math.max(3, options.duration);
  const events: IntroSfxEvent[] = [];

  if (options.styleId === 'macos-terminal') {
    const cmd = `npm run play -- "${options.songTitle}"`;
    const typeEnd = dur * 0.44;
    for (let i = 0; i < cmd.length; i++) {
      const ch = cmd[i];
      const jitter = ((Math.sin(i * 19.37) * 0.5) * 0.012);
      const t = Math.max(0.08, (i / Math.max(1, cmd.length)) * typeEnd + jitter);
      events.push({
        time: t,
        kind: ch === ' ' ? 'space' : 'key',
        seed: i + 1,
      });
    }
    // Enter key right when command finishes typing
    events.push({ time: dur * 0.495, kind: 'enter', seed: 99 });
    events.push({ time: dur * 0.525, kind: 'boot', seed: 123 });
  } else {
    // IDE typing of final ~30% characters from 0.02 -> 0.36 of duration
    const keyCount = Math.max(14, Math.min(26, Math.round(dur * 4.6)));
    const typeEnd = dur * 0.36;
    for (let i = 0; i < keyCount; i++) {
      const frac = i / keyCount;
      const jitter = Math.sin(i * 27.91) * 0.016;
      const t = Math.max(0.06, 0.06 + frac * (typeEnd - 0.08) + jitter);
      events.push({
        time: t,
        kind: i % 6 === 0 ? 'space' : 'key',
        seed: i + 7,
      });
    }
    // Mouse click down + up right on the Run button at p = 0.50
    const clickT = dur * 0.5;
    events.push({ time: clickT, kind: 'click-down', seed: 201 });
    events.push({ time: clickT + 0.068, kind: 'click-up', seed: 202 });
    // Soft terminal launch chime
    events.push({ time: clickT + 0.14, kind: 'boot', seed: 303 });
  }

  return events.sort((a, b) => a.time - b.time);
}

/**
 * Deterministic PRNG for realistic noise bursts in offline audio synthesis.
 */
function seededNoise(n: number): number {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Renders mechanical keyboard, mouse click, and soft startup chime into stereo Float32 PCM buffers
 * for embedding straight into the exported MP4 via WebCodecs AudioEncoder.
 */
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

    // Slight stereo pan based on seed so typing feels spatially alive
    const pan =
      ev.kind === 'click-down' || ev.kind === 'click-up'
        ? 0.28 // Run button is top-right
        : ((seededNoise(ev.seed * 3.1) * 0.22));
    const gainL = Math.cos(((pan + 1) * Math.PI) / 4);
    const gainR = Math.sin(((pan + 1) * Math.PI) / 4);

    if (ev.kind === 'key' || ev.kind === 'space' || ev.kind === 'enter') {
      const pitchShift = 0.88 + (seededNoise(ev.seed * 5.7) * 0.5 + 0.5) * 0.26;
      const bodyHz =
        ev.kind === 'space' ? 145 * pitchShift : ev.kind === 'enter' ? 165 * pitchShift : 210 * pitchShift;
      const durSec = ev.kind === 'space' ? 0.055 : ev.kind === 'enter' ? 0.065 : 0.042;
      const len = Math.floor(durSec * sampleRate);
      const amp = ev.kind === 'enter' ? 0.42 : ev.kind === 'space' ? 0.34 : 0.28;
      let lp = 0;

      for (let i = 0; i < len && startIdx + i < totalSamples; i++) {
        const dt = i / sampleRate;
        const clickEnv = Math.exp(-dt * 210); // crisp switch snap
        const thockEnv = Math.exp(-dt * 75); // keycap bottom-out body
        const rawNoise = seededNoise(ev.seed * 1000 + i);
        // Simple high-mid bandpass-like shaping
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
      // Subtle modern IDE two-note confirmation chime
      const len = Math.floor(0.38 * sampleRate);
      const freqs = [523.25, 783.99]; // C5 -> G5
      for (let i = 0; i < len && startIdx + i < totalSamples; i++) {
        const dt = i / sampleRate;
        const env = Math.min(1, dt * 60) * Math.exp(-dt * 9);
        const n1 = Math.sin(2 * Math.PI * freqs[0] * dt);
        const n2 = dt > 0.06 ? Math.sin(2 * Math.PI * freqs[1] * (dt - 0.06)) * Math.exp(-(dt - 0.06) * 8) : 0;
        const s = (n1 * env * 0.14 + n2 * 0.13);
        left[startIdx + i] += s * 0.85;
        right[startIdx + i] += s * 0.85;
      }
    }
  }

  // Soft limiter so combined hits never clip
  for (let i = 0; i < totalSamples; i++) {
    left[i] = Math.max(-0.92, Math.min(0.92, left[i]));
    right[i] = Math.max(-0.92, Math.min(0.92, right[i]));
  }
  return { left, right, sampleRate };
}

/**
 * Triggers a single live Web Audio SFX hit for real-time modal preview.
 */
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
    filter.frequency.value = kind === 'space' ? 1400 : kind === 'enter' ? 1700 : 2100 + Math.random() * 900;
    filter.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(kind === 'enter' ? 0.28 : 0.2, now);
    noise.connect(filter).connect(g).connect(ctx.destination);
    noise.start(now);

    // Subtle keycap thock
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
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 24);
  ctx.lineTo(6.5, 18.5);
  ctx.lineTo(11.5, 28);
  ctx.lineTo(15, 26);
  ctx.lineTo(10, 16.5);
  ctx.lineTo(18, 16);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.6;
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

function buildCodeLines(options: CodeIntroOptions): Token[][] {
  const { styleId, songTitle, lyricCount, startLine } = options;
  const deepContext = startLine > 20;

  if (styleId === 'vscode-dracula') {
    const kw = '#ff79c6';
    const fn = '#50fa7b';
    const str = '#f1fa8c';
    const id = '#f8f8f2';
    const num = '#bd93f9';
    const cmt = '#6272a4';
    const cls = '#8be9fd';
    return [
      [{ text: deepContext ? '    return (' : '// Render stage hook', color: cmt }],
      [
        { text: '    <', color: id },
        { text: 'AsciiCanvas', color: cls },
        { text: ' song=', color: fn },
        { text: `{`, color: id },
        { text: `"${songTitle}"`, color: str },
        { text: '}', color: id },
      ],
      [
        { text: '      lyrics=', color: fn },
        { text: '{', color: id },
        { text: 'cues', color: id },
        { text: '.', color: id },
        { text: 'slice', color: cls },
        { text: '(', color: id },
        { text: '0', color: num },
        { text: ', ', color: id },
        { text: `${lyricCount}`, color: num },
        { text: ')}', color: id },
      ],
      [
        { text: '      brollMode=', color: fn },
        { text: '{true}', color: num },
      ],
      [
        { text: '      strokeWidth=', color: fn },
        { text: '{5.0}', color: num },
      ],
      [
        { text: '      fps=', color: fn },
        { text: '{60}', color: num },
        { text: ' />', color: id },
      ],
      [{ text: '  );', color: id }],
      [{ text: '', color: id }],
      [
        { text: '  export ', color: kw },
        { text: 'default ', color: kw },
        { text: 'launch', color: fn },
        { text: '();', color: id },
      ],
    ];
  }

  if (styleId === 'github-midnight') {
    const kw = '#ff7b72';
    const fn = '#d2a8ff';
    const str = '#a5d6ff';
    const id = '#c9d1d9';
    const num = '#79c0ff';
    const cmt = '#8b949e';
    return [
      [{ text: deepContext ? '  // Final pipeline pass before muxing' : '// Video render pipeline', color: cmt }],
      [
        { text: '  await ', color: kw },
        { text: 'encoder.', color: id },
        { text: 'attachAudio', color: fn },
        { text: '("track.mp3");', color: str },
      ],
      [
        { text: '  await ', color: kw },
        { text: 'encoder.', color: id },
        { text: 'bindTitle', color: fn },
        { text: `("${songTitle}");`, color: str },
      ],
      [
        { text: '  encoder.', color: id },
        { text: 'setCueCount', color: fn },
        { text: `(${lyricCount});`, color: num },
      ],
      [
        { text: '  encoder.', color: id },
        { text: 'enableBRoll', color: fn },
        { text: '(true);', color: num },
      ],
      [{ text: '', color: id }],
      [
        { text: '  return ', color: kw },
        { text: 'encoder.', color: id },
        { text: 'finalizeMp4', color: fn },
        { text: '({', color: id },
      ],
      [
        { text: '    width: ', color: id },
        { text: '1920', color: num },
        { text: ', height: ', color: id },
        { text: '1080', color: num },
        { text: ',', color: id },
      ],
      [{ text: '  });', color: id }],
    ];
  }

  if (styleId === 'hacker-matrix') {
    const kw = '#22d3ee';
    const fn = '#67e8f9';
    const str = '#a7f3d0';
    const id = '#cbd5e1';
    const cmt = '#475569';
    const num = '#38bdf8';
    return [
      [{ text: `// [SHADER] ${songTitle}`, color: cmt }],
      [
        { text: deepContext ? '  if (frame_idx >= 0) {' : '#include ', color: kw },
        { text: deepContext ? '' : '<ascii_core.hpp>', color: str },
      ],
      [
        { text: '    Matrix ', color: kw },
        { text: 'fx(', color: id },
        { text: '1920', color: num },
        { text: ', ', color: id },
        { text: '1080', color: num },
        { text: ');', color: id },
      ],
      [
        { text: '    fx.', color: id },
        { text: 'bindAudio', color: fn },
        { text: '("track.mp3");', color: str },
      ],
      [
        { text: '    fx.', color: id },
        { text: 'loadCues', color: fn },
        { text: `(${lyricCount});`, color: num },
      ],
      [
        { text: '    fx.', color: id },
        { text: 'setGlow', color: fn },
        { text: '(true);', color: num },
      ],
      [
        { text: '    return ', color: kw },
        { text: 'fx.', color: id },
        { text: 'execute', color: fn },
        { text: '();', color: id },
      ],
      [{ text: deepContext ? '  }' : '}', color: id }],
    ];
  }

  if (styleId === 'minimal-editor') {
    const kw = '#f59e0b';
    const fn = '#fde68a';
    const str = '#7dd3fc';
    const id = '#e7e5e4';
    const num = '#fda4af';
    const cmt = '#78716c';
    return [
      [{ text: deepContext ? '// Ready for final sequence' : '// Ready for playback', color: cmt }],
      [
        { text: 'const ', color: kw },
        { text: 'project ', color: id },
        { text: '= {', color: id },
      ],
      [
        { text: '  title: ', color: id },
        { text: `"${songTitle}"`, color: str },
        { text: ',', color: id },
      ],
      [
        { text: '  scenes: ', color: id },
        { text: `${lyricCount}`, color: num },
        { text: ',', color: id },
      ],
      [
        { text: '  mode: ', color: id },
        { text: '"ascii-broll"', color: str },
        { text: ',', color: id },
      ],
      [
        { text: '  outline: ', color: id },
        { text: '"#000000"', color: str },
        { text: ',', color: id },
      ],
      [{ text: '};', color: id }],
      [{ text: '', color: id }],
      [
        { text: 'await ', color: kw },
        { text: 'startShow', color: fn },
        { text: '(project);', color: id },
      ],
    ];
  }

  // Default: vscode-python
  const kw = '#c586c0';
  const fn = '#dcdcaa';
  const str = '#ce9178';
  const id = '#9cdcfe';
  const num = '#b5cea8';
  const p = '#d4d4d4';
  const cmt = '#6a9955';
  const cls = '#4ec9b0';
  return [
    [{ text: deepContext ? '    # Export & launch scene' : '# ASCII Lyric Video Renderer', color: cmt }],
    [
      { text: deepContext ? '    song ' : 'song ', color: id },
      { text: '= ', color: p },
      { text: `"${songTitle}"`, color: str },
    ],
    [
      { text: deepContext ? '    lyrics ' : 'lyrics ', color: id },
      { text: '= ', color: p },
      { text: 'ae', color: cls },
      { text: '.', color: p },
      { text: 'load_synced', color: fn },
      { text: '(', color: p },
      { text: `${lyricCount}`, color: num },
      { text: ', ', color: p },
      { text: 'broll', color: id },
      { text: '=', color: p },
      { text: 'True', color: '#569cd6' },
      { text: ')', color: p },
    ],
    [{ text: '', color: p }],
    [
      { text: deepContext ? '    scene ' : 'scene ', color: id },
      { text: '= ', color: p },
      { text: 'ae', color: cls },
      { text: '.', color: p },
      { text: 'Scene', color: cls },
      { text: '(', color: p },
    ],
    [
      { text: deepContext ? '        title' : '    title', color: id },
      { text: '=', color: p },
      { text: 'song', color: id },
      { text: ',', color: p },
    ],
    [
      { text: deepContext ? '        fps' : '    fps', color: id },
      { text: '=', color: p },
      { text: '60', color: num },
      { text: ', ', color: p },
      { text: 'glow', color: id },
      { text: '=', color: p },
      { text: 'True', color: '#569cd6' },
      { text: ',', color: p },
    ],
    [
      { text: deepContext ? '        style' : '    style', color: id },
      { text: '=', color: p },
      { text: '"pixel_matrix"', color: str },
      { text: ',', color: p },
    ],
    [{ text: deepContext ? '    )' : ')', color: p }],
    [{ text: '', color: p }],
    [
      { text: deepContext ? '    scene' : 'scene', color: id },
      { text: '.', color: p },
      { text: 'play_and_render', color: fn },
      { text: '(', color: p },
      { text: 'lyrics', color: id },
      { text: ')', color: p },
    ],
  ];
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
    ? '#03080d'
    : isMinimal
      ? '#13110f'
      : isDracula
        ? '#282a36'
        : isGithub
          ? '#0d1117'
          : '#1e1e1e';
  const bgBar = isHacker
    ? '#06131c'
    : isMinimal
      ? '#1a1714'
      : isDracula
        ? '#21222c'
        : isGithub
          ? '#161b22'
          : '#252526';
  const bgTerm = isHacker
    ? '#02060a'
    : isMinimal
      ? '#0e0d0b'
      : isDracula
        ? '#1d1e27'
        : isGithub
          ? '#090d12'
          : '#181818';
  const borderCol = isHacker
    ? '#0e7490'
    : isMinimal
      ? '#332d26'
      : isDracula
        ? '#44475a'
        : isGithub
          ? '#30363d'
          : '#32323a';
  const accent = isHacker
    ? '#22d3ee'
    : isMinimal
      ? '#fbbf24'
      : isDracula
        ? '#c084fc'
        : isGithub
          ? '#58a6ff'
          : '#4ade80';

  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    unit * 40,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72
  );
  if (isHacker) {
    grad.addColorStop(0, 'rgba(6,182,212,0.16)');
  } else if (isDracula) {
    grad.addColorStop(0, 'rgba(192,132,252,0.14)');
  } else if (isMinimal) {
    grad.addColorStop(0, 'rgba(251,191,36,0.1)');
  } else if (isGithub) {
    grad.addColorStop(0, 'rgba(88,166,255,0.12)');
  } else {
    grad.addColorStop(0, 'rgba(56,189,248,0.11)');
  }
  grad.addColorStop(1, 'rgba(0,0,0,0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (isHacker) {
    ctx.fillStyle = 'rgba(34,211,238,0.035)';
    for (let y = 0; y < height; y += Math.max(4, Math.round(6 * unit))) {
      ctx.fillRect(0, y, width, 1);
    }
  }

  const padX = isPortrait ? width * 0.05 : width * 0.08;
  const padY = isPortrait ? height * 0.13 : height * 0.09;
  const winX = padX;
  const winY = padY;
  const winW = width - padX * 2;
  const winH = height - padY * 2;
  const radius = Math.round(14 * unit);

  ctx.save();
  ctx.shadowColor = isHacker ? 'rgba(34,211,238,0.22)' : isDracula ? 'rgba(192,132,252,0.18)' : 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 46 * unit;
  drawRoundedRect(ctx, winX, winY, winW, winH, radius);
  ctx.fillStyle = bgMain;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, winX, winY, winW, winH, radius);
  ctx.clip();

  // Top title/tab bar
  const barH = Math.round((isPortrait ? 60 : 52) * unit);
  ctx.fillStyle = bgBar;
  ctx.fillRect(winX, winY, winW, barH);
  ctx.fillStyle = borderCol;
  ctx.fillRect(winX, winY + barH - 1, winW, 1);

  const dotY = winY + barH / 2;
  const dotR = 6.5 * unit;
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(winX + (24 + idx * 21) * unit, dotY, dotR, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  const fileLabel = options.filename.trim() || 'hon_ca_may_troi.py';
  ctx.font = `500 ${Math.round(15 * unit)}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = isHacker ? '#cffafe' : '#e4e4e7';
  ctx.fillText(fileLabel, winX + 94 * unit, dotY);

  // Subtle breadcrumb showing line count when deep inside file
  const baseLine = Math.max(1, Math.round(options.startLine || 1));
  if (!isPortrait && baseLine > 1) {
    ctx.fillStyle = '#71717a';
    ctx.font = `400 ${Math.round(12.5 * unit)}px "JetBrains Mono", monospace`;
    ctx.fillText(`·  src / render / ${fileLabel}`, winX + 94 * unit + ctx.measureText(fileLabel).width + 20 * unit, dotY);
  }

  // Run Button (top-right inside header)
  const runW = Math.round((isPortrait ? 112 : 118) * unit);
  const runH = Math.round(32 * unit);
  const runX = winX + winW - runW - 18 * unit;
  const runY = winY + (barH - runH) / 2;
  const runCx = runX + runW / 2;
  const runCy = runY + runH / 2;

  ctx.save();
  if (isPressed || isClicked) {
    ctx.shadowColor = accent;
    ctx.shadowBlur = isPressed ? 24 * unit : 12 * unit;
  }
  drawRoundedRect(ctx, runX, runY, runW, runH, 7 * unit);
  ctx.fillStyle = isPressed ? accent : isClicked ? `${accent}33` : `${accent}1e`;
  ctx.fill();
  ctx.lineWidth = 1.5 * unit;
  ctx.strokeStyle = isClicked ? accent : `${accent}88`;
  ctx.stroke();
  ctx.restore();

  const triSize = 6 * unit;
  const triX = runCx - 22 * unit;
  ctx.beginPath();
  ctx.moveTo(triX, runCy - triSize);
  ctx.lineTo(triX, runCy + triSize);
  ctx.lineTo(triX + triSize * 1.55, runCy);
  ctx.closePath();
  ctx.fillStyle = isPressed ? '#06100a' : accent;
  ctx.fill();

  ctx.font = `600 ${Math.round(14 * unit)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = isPressed ? '#06100a' : '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(isHacker ? 'RUN F5' : isMinimal ? 'Play' : 'Run', triX + 16 * unit, runCy + 0.5);

  // Code lines area
  const codeLines = buildCodeLines(options);
  const termOpen = easeOutCubic(isClicked ? Math.min(1, runProg * 4.5) : 0);
  const statusBarH = Math.round(28 * unit);
  const maxTermH = Math.round((winH - statusBarH) * (isPortrait ? 0.34 : 0.36));
  const termH = Math.round(maxTermH * termOpen);

  // Subtle right-side minimap when scrolled deep (landscape)
  const minimapW = !isPortrait && baseLine > 20 ? Math.round(62 * unit) : 0;
  if (minimapW > 0) {
    const mmX = winX + winW - minimapW;
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(mmX, winY + barH, minimapW, winH - barH - termH - statusBarH);
    const totalMock = 900;
    const scrollFrac = Math.min(0.84, Math.max(0.08, baseLine / Math.max(baseLine + 120, totalMock)));
    const vpY = winY + barH + scrollFrac * (winH - barH - termH - statusBarH);
    const vpH = Math.max(26 * unit, (winH - barH - termH - statusBarH) * 0.16);
    ctx.fillStyle = `${accent}24`;
    ctx.fillRect(mmX, vpY, minimapW, vpH);
    for (let i = 0; i < 42; i++) {
      const ly = winY + barH + 10 * unit + i * 11 * unit;
      if (ly > winY + winH - termH - statusBarH - 8 * unit) break;
      const w = (18 + ((i * 37) % 34)) * unit;
      ctx.fillStyle = ly >= vpY && ly <= vpY + vpH ? `${accent}aa` : 'rgba(255,255,255,0.12)';
      ctx.fillRect(mmX + 8 * unit, ly, w, 2.5 * unit);
    }
    // Crisp scrollbar thumb
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(winX + winW - 5 * unit, vpY, 3.5 * unit, vpH);
  }

  const maxLineNumStr = String(baseLine + codeLines.length);
  const gutterPad = Math.max(66, 44 + maxLineNumStr.length * 12) * unit;
  const fontSize = Math.round((isPortrait ? 18.5 : 20.5) * unit);
  const lineH = Math.round(fontSize * 1.62);
  ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';

  const codeStartX = winX + (isPortrait ? gutterPad * 0.88 : gutterPad);
  const codeStartY = winY + barH + 34 * unit;

  const totalChars = codeLines.reduce((s, l) => s + countLineChars(l), 0);
  const revealedTotal = Math.floor(totalChars * (0.68 + 0.32 * typingProg));
  let usedChars = 0;
  let caretX = codeStartX;
  let caretY = codeStartY;
  let activeLineNum = baseLine;
  let activeCol = 1;

  codeLines.forEach((line, idx) => {
    const ly = codeStartY + idx * lineH;
    if (ly > winY + winH - termH - statusBarH - 12 * unit) return;

    const lineNum = baseLine + idx;
    const len = countLineChars(line);
    const allowed = Math.max(0, revealedTotal - usedChars);

    // Subtle current-line highlight band
    if (allowed > 0 && allowed <= len && !isClicked) {
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fillRect(winX, ly - lineH * 0.5, winW - minimapW, lineH);
    }

    // Line number gutter
    ctx.textAlign = 'right';
    const isActiveLine = allowed > 0 && allowed <= len && !isClicked;
    ctx.fillStyle = isActiveLine
      ? accent
      : isHacker
        ? '#155e75'
        : isMinimal
          ? '#67615a'
          : '#5c6370';
    ctx.fillText(String(lineNum), codeStartX - 20 * unit, ly);

    if (allowed > 0 || usedChars === 0) {
      ctx.textAlign = 'left';
      const endX = drawTokenLine(ctx, line, codeStartX, ly, allowed);
      if (allowed <= len) {
        caretX = endX + 2 * unit;
        caretY = ly;
        activeLineNum = lineNum;
        activeCol = allowed + 1;
      }
    }
    usedChars += len;
  });

  if (!isClicked && Math.sin(timeSec * 11) > -0.15) {
    ctx.fillStyle = accent;
    ctx.fillRect(caretX, caretY - fontSize * 0.55, 2.5 * unit, fontSize * 1.1);
  }

  // Bottom sliding Terminal drawer once Run is clicked
  if (termH > 6) {
    const termY = winY + winH - statusBarH - termH;
    ctx.fillStyle = bgTerm;
    ctx.fillRect(winX, termY, winW, termH);
    ctx.fillStyle = borderCol;
    ctx.fillRect(winX, termY, winW, 1.5);

    const tFont = Math.round((isPortrait ? 14.5 : 16) * unit);
    ctx.font = `500 ${tFont}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const tx = winX + 26 * unit;
    const tStep = Math.round(tFont * 1.72);
    let ty = termY + 26 * unit;

    ctx.fillStyle = '#71717a';
    ctx.fillText('TERMINAL', tx, ty);
    ty += tStep;

    const logs: { p: number; text: string; color: string }[] = [
      { p: 0.0, text: `> run ${fileLabel} --line=${baseLine}`, color: '#e4e4e7' },
      { p: 0.16, text: `[OK] Audio & ${options.lyricCount} lyrics synced`, color: accent },
      { p: 0.36, text: `[OK] Loading B-Roll ASCII shaders...`, color: '#38bdf8' },
      { p: 0.58, text: `Launching canvas...`, color: '#fef08a' },
    ];
    for (const row of logs) {
      if (runProg >= row.p && ty < winY + winH - statusBarH - 18 * unit) {
        ctx.fillStyle = row.color;
        ctx.fillText(row.text, tx, ty);
        ty += tStep;
      }
    }

    if (runProg > 0.25 && ty < winY + winH - statusBarH - 16 * unit) {
      const pct = Math.min(1, (runProg - 0.25) / 0.65);
      const bw = Math.min(winW - 60 * unit, 380 * unit);
      const bh = 8 * unit;
      drawRoundedRect(ctx, tx, ty - bh / 2, bw, bh, 4 * unit);
      ctx.fillStyle = '#27272a';
      ctx.fill();
      drawRoundedRect(ctx, tx, ty - bh / 2, bw * pct, bh, 4 * unit);
      ctx.fillStyle = accent;
      ctx.fill();
    }
  }

  // Authentic IDE Status Bar at very bottom (shows Ln 304, Col 22!)
  const sbY = winY + winH - statusBarH;
  ctx.fillStyle = isDracula ? '#191a21' : isGithub ? '#010409' : isHacker ? '#051520' : '#007acc';
  if (!isHacker && !isDracula && !isGithub && !isMinimal) {
    ctx.fillStyle = isClicked ? '#166534' : '#007acc';
  }
  if (isMinimal) ctx.fillStyle = '#1d1916';
  ctx.fillRect(winX, sbY, winW, statusBarH);

  ctx.font = `500 ${Math.round(12 * unit)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = isMinimal ? '#d6d3d1' : '#f8fafc';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`main*   ${isClicked ? 'Running...' : 'Ready'}`, winX + 16 * unit, sbY + statusBarH / 2);

  ctx.textAlign = 'right';
  const rightInfo = isPortrait
    ? `Ln ${activeLineNum}, Col ${activeCol}`
    : `Ln ${activeLineNum}, Col ${activeCol}    UTF-8    ${getLangLabel(options.styleId)}`;
  ctx.fillText(rightInfo, winX + winW - 16 * unit, sbY + statusBarH / 2);

  ctx.restore();

  drawRoundedRect(ctx, winX, winY, winW, winH, radius);
  ctx.lineWidth = 1.5 * unit;
  ctx.strokeStyle = borderCol;
  ctx.stroke();

  if (clickRipple > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(runCx, runCy, (10 + clickRipple * 52) * unit, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = (1 - clickRipple) * 0.8;
    ctx.lineWidth = 3 * unit;
    ctx.stroke();
    ctx.restore();
  }

  const startMx = winX + winW * 0.42;
  const startMy = winY + winH * 0.68;
  const mx = startMx + (runCx - startMx) * cursorMove;
  const my = startMy + (runCy - startMy) * cursorMove;
  if (cursorMove > 0 && runProg < 0.72) {
    drawMouseCursor(ctx, mx, my, unit * 1.15, isPressed);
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
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    30 * unit,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72
  );
  grad.addColorStop(0, 'rgba(56,189,248,0.12)');
  grad.addColorStop(1, 'rgba(0,0,0,0.95)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const padX = isPortrait ? width * 0.06 : width * 0.11;
  const padY = isPortrait ? height * 0.2 : height * 0.14;
  const winX = padX;
  const winY = padY;
  const winW = width - padX * 2;
  const winH = height - padY * 2;
  const radius = Math.round(14 * unit);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 44 * unit;
  drawRoundedRect(ctx, winX, winY, winW, winH, radius);
  ctx.fillStyle = '#0d1016';
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, winX, winY, winW, winH, radius);
  ctx.clip();

  const barH = Math.round(46 * unit);
  ctx.fillStyle = '#181c24';
  ctx.fillRect(winX, winY, winW, barH);
  ctx.fillStyle = '#272c38';
  ctx.fillRect(winX, winY + barH - 1, winW, 1);

  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(winX + (24 + idx * 20) * unit, winY + barH / 2, 6.2 * unit, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  ctx.font = `500 ${Math.round(14 * unit)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('ascii-studio — zsh — 120×34', winX + winW / 2, winY + barH / 2);

  const fontSize = Math.round((isPortrait ? 18.5 : 20.5) * unit);
  const lineH = Math.round(fontSize * 1.85);
  ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';

  const tx = winX + 30 * unit;
  let ty = winY + barH + 44 * unit;

  const cmd = `npm run play -- "${options.songTitle}"`;
  const typeFrac = Math.min(1, p / 0.44);
  const shownCmd = cmd.slice(0, Math.floor(cmd.length * typeFrac));

  const promptStr = '~/studio % ';
  ctx.fillStyle = '#4ade80';
  ctx.fillText(promptStr, tx, ty);
  const afterPromptX = tx + ctx.measureText(promptStr).width;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(shownCmd, afterPromptX, ty);

  if (p < 0.5 && Math.sin(timeSec * 12) > -0.1) {
    const cx = afterPromptX + ctx.measureText(shownCmd).width + 3 * unit;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx, ty - fontSize * 0.52, 9 * unit, fontSize * 1.05);
  }

  if (p >= 0.5) {
    ty += lineH * 1.15;
    const rows = [
      { t: 0.0, text: `> Loading ${options.filename || 'render.sh'}...`, color: '#94a3b8' },
      { t: 0.2, text: `✓ Synced ${options.lyricCount} lyric cues`, color: '#4ade80' },
      { t: 0.42, text: `✓ Built ASCII matrix pipeline`, color: '#38bdf8' },
    ];
    for (const r of rows) {
      if (runProg >= r.t) {
        ctx.fillStyle = r.color;
        ctx.fillText(r.text, tx, ty);
        ty += lineH;
      }
    }

    if (runProg >= 0.35) {
      const pct = Math.min(1, (runProg - 0.35) / 0.55);
      const blocks = 16;
      const filled = Math.round(pct * blocks);
      const bar = '█'.repeat(filled) + '░'.repeat(blocks - filled);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`[${bar}] ${Math.round(pct * 100)}%`, tx, ty);
      ty += lineH * 1.15;
    }

    if (runProg >= 0.88) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('▶ Starting video...', tx, ty);
    }
  }

  ctx.restore();

  drawRoundedRect(ctx, winX, winY, winW, winH, radius);
  ctx.lineWidth = 1.5 * unit;
  ctx.strokeStyle = '#272c38';
  ctx.stroke();
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Exports a crisp 1080p Code-Run Intro clip directly as MP4 via WebCodecs + mp4-muxer,
 * embedding synthesized mechanical keyboard & mouse click SFX cleanly inside the AAC track!
 */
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

    // Check AAC support if SFX enabled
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
        audio: pickedAudio
          ? { codec: 'aac', numberOfChannels: 2, sampleRate }
          : undefined,
        fastStart: 'in-memory',
      });

      const videoEncoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (e) => {
          console.error('CodeIntro VideoEncoder error:', e);
        },
      });
      videoEncoder.configure(pickedVideo);

      // Embed crisp mechanical keyboard + click SFX track continuously (zero mid-stream flush!)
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

  // Fallback: MediaRecorder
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
