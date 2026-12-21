import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

export type CodeIntroStyleId =
  | 'vscode-python'
  | 'macos-terminal'
  | 'hacker-matrix'
  | 'minimal-editor';

export interface CodeIntroPreset {
  id: CodeIntroStyleId;
  title: string;
  subtitle: string;
  accent: string;
  defaultFile: string;
  previewBg: string;
}

export interface CodeIntroOptions {
  styleId: CodeIntroStyleId;
  aspectRatio: '16:9' | '9:16';
  duration: number; // 4..7 seconds
  filename: string;
  songTitle: string;
  lyricCount: number;
}

export const CODE_INTRO_PRESETS: CodeIntroPreset[] = [
  {
    id: 'vscode-python',
    title: '1. VS Code Dark+',
    subtitle: 'Bấm nút Run ▶ · Mở Terminal · Tối đen',
    accent: '#4ade80',
    defaultFile: 'hon_ca_may_troi.py',
    previewBg: 'linear-gradient(135deg, #1e1e1e 0%, #252526 60%, #0f172a 100%)',
  },
  {
    id: 'macos-terminal',
    title: '2. macOS Terminal',
    subtitle: 'Gõ lệnh zsh · Thanh chạy 100% · Tối đen',
    accent: '#38bdf8',
    defaultFile: 'render.sh',
    previewBg: 'linear-gradient(135deg, #0b0d12 0%, #1c1f26 60%, #05070a 100%)',
  },
  {
    id: 'hacker-matrix',
    title: '3. Cyberpunk IDE',
    subtitle: 'Mã neon xanh · Nhấn F5 · Nháy CRT tối đen',
    accent: '#22d3ee',
    defaultFile: 'ascii_engine.cpp',
    previewBg: 'linear-gradient(135deg, #020a0d 0%, #083344 55%, #000000 100%)',
  },
  {
    id: 'minimal-editor',
    title: '4. Trình soạn tối giản',
    subtitle: 'Tông ấm thơ mộng · Bấm Play · Mờ dần đen',
    accent: '#fbbf24',
    defaultFile: 'lyrics.ts',
    previewBg: 'linear-gradient(135deg, #141210 0%, #27221d 60%, #090807 100%)',
  },
];

interface Token {
  text: string;
  color: string;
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

function buildPythonLines(songTitle: string, lyricCount: number): Token[][] {
  const kw = '#c586c0';
  const fn = '#dcdcaa';
  const str = '#ce9178';
  const id = '#9cdcfe';
  const num = '#b5cea8';
  const p = '#d4d4d4';
  const cmt = '#6a9955';
  const cls = '#4ec9b0';
  return [
    [{ text: '# ASCII Lyric Video Renderer', color: cmt }],
    [
      { text: 'import ', color: kw },
      { text: 'ascii_engine ', color: id },
      { text: 'as ', color: kw },
      { text: 'ae', color: cls },
    ],
    [{ text: '', color: p }],
    [
      { text: 'song ', color: id },
      { text: '= ', color: p },
      { text: `"${songTitle}"`, color: str },
    ],
    [
      { text: 'lyrics ', color: id },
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
      { text: 'scene ', color: id },
      { text: '= ', color: p },
      { text: 'ae', color: cls },
      { text: '.', color: p },
      { text: 'Scene', color: cls },
      { text: '(', color: p },
    ],
    [
      { text: '    title', color: id },
      { text: '=', color: p },
      { text: 'song', color: id },
      { text: ',', color: p },
    ],
    [
      { text: '    fps', color: id },
      { text: '=', color: p },
      { text: '60', color: num },
      { text: ', ', color: p },
      { text: 'glow', color: id },
      { text: '=', color: p },
      { text: 'True', color: '#569cd6' },
      { text: ',', color: p },
    ],
    [
      { text: '    style', color: id },
      { text: '=', color: p },
      { text: '"pixel_matrix"', color: str },
      { text: ',', color: p },
    ],
    [{ text: ')', color: p }],
    [{ text: '', color: p }],
    [
      { text: 'scene', color: id },
      { text: '.', color: p },
      { text: 'play_and_render', color: fn },
      { text: '(', color: p },
      { text: 'lyrics', color: id },
      { text: ')', color: p },
    ],
  ];
}

function buildMinimalTsLines(songTitle: string, lyricCount: number): Token[][] {
  const kw = '#f59e0b';
  const fn = '#fde68a';
  const str = '#7dd3fc';
  const id = '#e7e5e4';
  const num = '#fda4af';
  const cmt = '#78716c';
  return [
    [{ text: '// Ready for playback', color: cmt }],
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

function buildCppHackerLines(songTitle: string): Token[][] {
  const kw = '#22d3ee';
  const fn = '#67e8f9';
  const str = '#a7f3d0';
  const id = '#cbd5e1';
  const cmt = '#475569';
  const num = '#38bdf8';
  return [
    [{ text: `// [SHADER] ${songTitle}`, color: cmt }],
    [
      { text: '#include ', color: kw },
      { text: '<ascii_core.hpp>', color: str },
    ],
    [{ text: '', color: id }],
    [
      { text: 'auto ', color: kw },
      { text: 'main', color: fn },
      { text: '() -> ', color: id },
      { text: 'int ', color: kw },
      { text: '{', color: id },
    ],
    [
      { text: '  Matrix ', color: kw },
      { text: 'fx(', color: id },
      { text: '1920', color: num },
      { text: ', ', color: id },
      { text: '1080', color: num },
      { text: ');', color: id },
    ],
    [
      { text: '  fx.', color: id },
      { text: 'bindAudio', color: fn },
      { text: '("track.mp3");', color: str },
    ],
    [
      { text: '  fx.', color: id },
      { text: 'loadBroll', color: fn },
      { text: '(true);', color: num },
    ],
    [
      { text: '  return ', color: kw },
      { text: 'fx.', color: id },
      { text: 'execute', color: fn },
      { text: '();', color: id },
    ],
    [{ text: '}', color: id }],
  ];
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

  // Timeline phases:
  // 0.00 - 0.38: Code typing / settling
  // 0.34 - 0.50: Mouse glides to Run button
  // 0.50 - 0.56: Click ripple on Run button
  // 0.54 - 0.86: Terminal runs & logs progress
  // 0.84 - 1.00: Smooth fade to pure pitch black (ready to stitch onto video!)
  const typingProg = Math.min(1, p / 0.36);
  const cursorMove = easeInOutCubic((p - 0.28) / 0.22);
  const clickStart = 0.50;
  const isClicked = p >= clickStart;
  const isPressed = p >= clickStart && p < clickStart + 0.05;
  const clickRipple = p >= clickStart && p < clickStart + 0.14 ? (p - clickStart) / 0.14 : 0;
  const runProg = Math.max(0, Math.min(1, (p - 0.53) / 0.29));
  const fadeBlack = easeInOutCubic((p - 0.84) / 0.14);

  // Clean outer dark desktop backdrop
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

  // Final crisp fade/cut to pure pitch black so the user's video emerges seamlessly!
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

  const bgMain = isHacker ? '#03080d' : isMinimal ? '#13110f' : '#1e1e1e';
  const bgBar = isHacker ? '#06131c' : isMinimal ? '#1a1714' : '#252526';
  const bgTerm = isHacker ? '#02060a' : isMinimal ? '#0e0d0b' : '#181818';
  const borderCol = isHacker ? '#0e7490' : isMinimal ? '#332d26' : '#32323a';
  const accent = isHacker ? '#22d3ee' : isMinimal ? '#fbbf24' : '#4ade80';

  // Subtle ambient vignette glow behind IDE window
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
    grad.addColorStop(1, 'rgba(0,0,0,0.92)');
  } else if (isMinimal) {
    grad.addColorStop(0, 'rgba(251,191,36,0.1)');
    grad.addColorStop(1, 'rgba(0,0,0,0.92)');
  } else {
    grad.addColorStop(0, 'rgba(56,189,248,0.11)');
    grad.addColorStop(1, 'rgba(0,0,0,0.9)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle scanline grid on hacker preset
  if (isHacker) {
    ctx.fillStyle = 'rgba(34,211,238,0.035)';
    for (let y = 0; y < height; y += Math.max(4, Math.round(6 * unit))) {
      ctx.fillRect(0, y, width, 1);
    }
  }

  // Window frame geometry
  const padX = isPortrait ? width * 0.055 : width * 0.085;
  const padY = isPortrait ? height * 0.14 : height * 0.095;
  const winX = padX;
  const winY = padY;
  const winW = width - padX * 2;
  const winH = height - padY * 2;
  const radius = Math.round(14 * unit);

  // Window drop shadow + body
  ctx.save();
  ctx.shadowColor = isHacker ? 'rgba(34,211,238,0.22)' : 'rgba(0,0,0,0.75)';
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

  // Traffic lights
  const dotY = winY + barH / 2;
  const dotR = 6.5 * unit;
  const dotColors = ['#ff5f56', '#ffbd2e', '#27c93f'];
  dotColors.forEach((c, idx) => {
    ctx.beginPath();
    ctx.arc(winX + (24 + idx * 21) * unit, dotY, dotR, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  // Active filename tab
  const fileLabel = options.filename.trim() || 'hon_ca_may_troi.py';
  ctx.font = `500 ${Math.round(15 * unit)}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = isHacker ? '#cffafe' : '#e4e4e7';
  ctx.fillText(fileLabel, winX + 94 * unit, dotY);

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
  ctx.fillStyle = isPressed
    ? accent
    : isClicked
      ? `${accent}33`
      : isHacker
        ? '#083344'
        : isMinimal
          ? '#2e271e'
          : '#163826';
  ctx.fill();
  ctx.lineWidth = 1.5 * unit;
  ctx.strokeStyle = isClicked ? accent : `${accent}88`;
  ctx.stroke();
  ctx.restore();

  // Play triangle + "Run"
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
  const codeLines = isHacker
    ? buildCppHackerLines(options.songTitle)
    : isMinimal
      ? buildMinimalTsLines(options.songTitle, options.lyricCount)
      : buildPythonLines(options.songTitle, options.lyricCount);

  const termOpen = easeOutCubic(isClicked ? Math.min(1, runProg * 4.5) : 0);
  const maxTermH = Math.round(winH * (isPortrait ? 0.34 : 0.36));
  const termH = Math.round(maxTermH * termOpen);

  const fontSize = Math.round((isPortrait ? 19 : 21) * unit);
  const lineH = Math.round(fontSize * 1.62);
  ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';

  const codeStartX = winX + (isPortrait ? 58 : 74) * unit;
  const codeStartY = winY + barH + 34 * unit;

  const totalChars = codeLines.reduce((s, l) => s + countLineChars(l), 0);
  // Start with first 70% already visible so viewers see rich code immediately, type the last 30%!
  const revealedTotal = Math.floor(totalChars * (0.68 + 0.32 * typingProg));
  let usedChars = 0;
  let caretX = codeStartX;
  let caretY = codeStartY;

  codeLines.forEach((line, idx) => {
    const ly = codeStartY + idx * lineH;
    if (ly > winY + winH - termH - 12 * unit) return;

    // Line number gutter
    ctx.textAlign = 'right';
    ctx.fillStyle = isHacker ? '#155e75' : isMinimal ? '#57534e' : '#52525b';
    ctx.fillText(String(idx + 1), codeStartX - 20 * unit, ly);

    // Highlight active last line gently
    const len = countLineChars(line);
    const allowed = Math.max(0, revealedTotal - usedChars);
    if (allowed > 0 || usedChars === 0) {
      ctx.textAlign = 'left';
      const endX = drawTokenLine(ctx, line, codeStartX, ly, allowed);
      if (allowed <= len) {
        caretX = endX + 2 * unit;
        caretY = ly;
      }
    }
    usedChars += len;
  });

  // Blinking typing cursor before click
  if (!isClicked && Math.sin(timeSec * 11) > -0.15) {
    ctx.fillStyle = accent;
    ctx.fillRect(caretX, caretY - fontSize * 0.55, 2.5 * unit, fontSize * 1.1);
  }

  // Bottom sliding Terminal drawer once Run is clicked
  if (termH > 6) {
    const termY = winY + winH - termH;
    ctx.fillStyle = bgTerm;
    ctx.fillRect(winX, termY, winW, termH);
    ctx.fillStyle = borderCol;
    ctx.fillRect(winX, termY, winW, 1.5);

    const tFont = Math.round((isPortrait ? 15 : 16.5) * unit);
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
      { p: 0.0, text: `> python3 ${fileLabel}`, color: '#e4e4e7' },
      { p: 0.16, text: `[OK] Audio & ${options.lyricCount} lyrics synced`, color: accent },
      { p: 0.36, text: `[OK] Loading B-Roll ASCII shaders...`, color: '#38bdf8' },
      { p: 0.58, text: `Launching canvas...`, color: '#fef08a' },
    ];
    for (const row of logs) {
      if (runProg >= row.p && ty < winY + winH - 18 * unit) {
        ctx.fillStyle = row.color;
        ctx.fillText(row.text, tx, ty);
        ty += tStep;
      }
    }

    // Mini crisp progress bar inside terminal
    if (runProg > 0.25 && ty < winY + winH - 16 * unit) {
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

  ctx.restore();

  // Window crisp outer border
  drawRoundedRect(ctx, winX, winY, winW, winH, radius);
  ctx.lineWidth = 1.5 * unit;
  ctx.strokeStyle = borderCol;
  ctx.stroke();

  // Click ripple effect on Run button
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

  // Animated mouse pointer gliding smoothly to Run button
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

  const fontSize = Math.round((isPortrait ? 19 : 21) * unit);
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
 * with automatic MediaRecorder fallback for older browsers.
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

  // Preferred path: Crisp H.264 MP4 via WebCodecs + mp4-muxer
  if (typeof VideoEncoder !== 'undefined') {
    const codecs = ['avc1.64002a', 'avc1.640028', 'avc1.4d002a', 'avc1.42001f'];
    let picked: VideoEncoderConfig | null = null;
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
          picked = res.config ?? cfg;
          break;
        }
      } catch {
        // try next
      }
    }

    if (picked) {
      const target = new ArrayBufferTarget();
      const muxer = new Muxer({
        target,
        video: { codec: 'avc', width, height },
        fastStart: 'in-memory',
      });
      const encoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (e) => {
          throw e;
        },
      });
      encoder.configure(picked);

      const frameDurUs = Math.round(1_000_000 / fps);
      for (let i = 0; i < totalFrames; i++) {
        renderCodeIntroFrame(ctx, width, height, options, i / fps);
        const frame = new VideoFrame(canvas, {
          timestamp: Math.round((i * 1_000_000) / fps),
          duration: frameDurUs,
        });
        encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
        frame.close();

        while (encoder.encodeQueueSize > 8) {
          await new Promise((r) => setTimeout(r, 6));
        }
        if (i % 4 === 0 || i === totalFrames - 1) {
          onProgress((i + 1) / totalFrames);
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      await encoder.flush();
      encoder.close();
      muxer.finalize();
      const filename = `intro-${slug}-${ratioSlug}.mp4`;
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
  const filename = `intro-${slug}-${ratioSlug}.${ext}`;
  downloadBlob(new Blob(chunks, { type: mime }), filename);
  return filename;
}
