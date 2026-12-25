import type { BuiltinSceneId } from '../types/studio';

function easeOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - c, 3);
}

function drawButterfly(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  intro: number,
  outro: number,
  beat: number
) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.5;
  const scale = Math.min(w, h) * 0.42 * (0.94 + beat * 0.08);
  const open = easeOutCubic(intro);
  const flap = Math.sin(t * 2.55) * 0.34 + 0.66;
  const wingSpread = (0.28 + 0.72 * open) * flap;
  const hoverY = Math.sin(t * 1.4) * scale * 0.06;
  const tilt = Math.sin(t * 0.85) * 0.08;

  ctx.save();
  ctx.translate(cx, cy + hoverY);
  ctx.rotate(tilt);

  const drawWingSide = (dir: 1 | -1) => {
    ctx.save();
    ctx.scale(dir * wingSpread, 1 - Math.sin(t * 2.55) * 0.04);

    // Upper wing
    const upGrad = ctx.createRadialGradient(scale * 0.32, -scale * 0.32, scale * 0.04, scale * 0.45, -scale * 0.35, scale * 0.92);
    upGrad.addColorStop(0, '#e0f7ff');
    upGrad.addColorStop(0.24, '#38bdf8');
    upGrad.addColorStop(0.62, '#0284c7');
    upGrad.addColorStop(0.88, '#0c4a6e');
    upGrad.addColorStop(1, '#082f49');

    ctx.beginPath();
    ctx.moveTo(0, -scale * 0.08);
    ctx.bezierCurveTo(scale * 0.16, -scale * 0.52, scale * 0.72, -scale * 0.96, scale * 1.05, -scale * 0.64);
    ctx.bezierCurveTo(scale * 1.18, -scale * 0.42, scale * 0.98, 0.02, scale * 0.66, scale * 0.16);
    ctx.bezierCurveTo(scale * 0.42, scale * 0.24, scale * 0.12, scale * 0.12, 0, scale * 0.04);
    ctx.closePath();
    ctx.fillStyle = upGrad;
    ctx.fill();

    // Lower wing
    const loGrad = ctx.createRadialGradient(scale * 0.24, scale * 0.36, scale * 0.04, scale * 0.35, scale * 0.44, scale * 0.72);
    loGrad.addColorStop(0, '#bae6fd');
    loGrad.addColorStop(0.35, '#0ea5e9');
    loGrad.addColorStop(0.75, '#0369a1');
    loGrad.addColorStop(1, '#07243b');

    ctx.beginPath();
    ctx.moveTo(0, scale * 0.04);
    ctx.bezierCurveTo(scale * 0.28, scale * 0.08, scale * 0.72, scale * 0.22, scale * 0.74, scale * 0.54);
    ctx.bezierCurveTo(scale * 0.74, scale * 0.88, scale * 0.36, scale * 0.98, scale * 0.14, scale * 0.76);
    ctx.bezierCurveTo(scale * 0.02, scale * 0.62, 0, scale * 0.34, 0, scale * 0.04);
    ctx.closePath();
    ctx.fillStyle = loGrad;
    ctx.fill();

    // Inner bright veins
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.62)';
    ctx.lineWidth = Math.max(1.8, scale * 0.018);
    const veins = [
      [0.04, -0.05, 0.52, -0.42, 0.96, -0.58],
      [0.04, -0.02, 0.5, -0.22, 0.96, -0.28],
      [0.04, 0.02, 0.46, 0.0, 0.78, 0.02],
      [0.04, 0.1, 0.38, 0.32, 0.66, 0.5],
      [0.04, 0.15, 0.28, 0.48, 0.42, 0.78],
    ];
    for (const [x1, y1, cx1, cy1, x2, y2] of veins) {
      ctx.beginPath();
      ctx.moveTo(scale * x1, scale * y1);
      ctx.quadraticCurveTo(scale * cx1, scale * cy1, scale * x2, scale * y2);
      ctx.stroke();
    }

    // Outer white luminous border rim spots
    ctx.fillStyle = '#e0f2fe';
    const spots = [
      [0.98, -0.54, 0.045], [0.99, -0.34, 0.04], [0.9, -0.14, 0.036],
      [0.74, 0.05, 0.032], [0.66, 0.44, 0.036], [0.62, 0.64, 0.04],
      [0.44, 0.8, 0.038], [0.24, 0.76, 0.032],
    ];
    for (const [sx, sy, sr] of spots) {
      ctx.beginPath();
      ctx.arc(scale * sx, scale * sy, scale * sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner bright glow core on wing
    const coreGrad = ctx.createRadialGradient(scale * 0.42, -scale * 0.26, 0, scale * 0.42, -scale * 0.26, scale * 0.34);
    coreGrad.addColorStop(0, `rgba(186, 230, 253, ${0.42 + beat * 0.25})`);
    coreGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(scale * 0.42, -scale * 0.26, scale * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  drawWingSide(-1);
  drawWingSide(1);

  // Golden segmented body
  const bodyGrad = ctx.createLinearGradient(0, -scale * 0.42, 0, scale * 0.56);
  bodyGrad.addColorStop(0, '#fde68a');
  bodyGrad.addColorStop(0.3, '#f59e0b');
  bodyGrad.addColorStop(0.75, '#b45309');
  bodyGrad.addColorStop(1, '#78350f');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, scale * 0.06, scale * 0.065, scale * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(0, -scale * 0.34, scale * 0.065, 0, Math.PI * 2);
  ctx.fill();

  // Antennae
  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = Math.max(1.8, scale * 0.016);
  ctx.beginPath();
  ctx.moveTo(-scale * 0.02, -scale * 0.38);
  ctx.quadraticCurveTo(-scale * 0.14, -scale * 0.62, -scale * 0.26, -scale * 0.72);
  ctx.moveTo(scale * 0.02, -scale * 0.38);
  ctx.quadraticCurveTo(scale * 0.14, -scale * 0.62, scale * 0.26, -scale * 0.72);
  ctx.stroke();

  if (outro > 0.01) {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.85, outro * 0.7)})`;
    ctx.fillRect(-w, -h, w * 2, h * 2);
  }
  ctx.restore();
}

function drawFlower(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  intro: number,
  outro: number,
  beat: number
) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.46;
  const scale = Math.min(w, h) * 0.38;
  const bloomOpen = easeOutCubic(intro) * (1 - outro * 0.72);
  const sway = Math.sin(t * 1.15) * 0.06;
  const pulse = 1 + beat * 0.07 + Math.sin(t * 1.9) * 0.025;

  ctx.save();
  ctx.translate(cx, cy + scale * 0.08);
  ctx.rotate(sway);

  // Curved green stem
  const stemGrad = ctx.createLinearGradient(0, scale * 0.2, 0, scale * 1.1);
  stemGrad.addColorStop(0, '#4ade80');
  stemGrad.addColorStop(0.5, '#16a34a');
  stemGrad.addColorStop(1, '#064e3b');
  ctx.strokeStyle = stemGrad;
  ctx.lineWidth = Math.max(8, scale * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, scale * 0.22);
  ctx.quadraticCurveTo(-scale * 0.06, scale * 0.65, scale * 0.04, scale * 1.15);
  ctx.stroke();

  // Stem leaves
  const drawLeaf = (dir: 1 | -1, yOff: number, ang: number) => {
    ctx.save();
    ctx.translate(0, yOff);
    ctx.rotate(ang);
    const lGrad = ctx.createLinearGradient(0, 0, dir * scale * 0.62, -scale * 0.2);
    lGrad.addColorStop(0, '#15803d');
    lGrad.addColorStop(0.65, '#4ade80');
    lGrad.addColorStop(1, '#bbf7d0');
    ctx.fillStyle = lGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * scale * 0.3, -scale * 0.34, dir * scale * 0.65, -scale * 0.18);
    ctx.quadraticCurveTo(dir * scale * 0.34, scale * 0.16, 0, 0);
    ctx.fill();
    ctx.restore();
  };
  drawLeaf(-1, scale * 0.68, -0.35 + Math.sin(t * 1.4) * 0.04);
  drawLeaf(1, scale * 0.56, 0.25 + Math.cos(t * 1.2) * 0.04);

  // Flower head petals (6 layered lily-like petals)
  ctx.save();
  ctx.scale(pulse, pulse);

  const petalCount = 7;
  for (let i = 0; i < petalCount; i++) {
    const baseAngle = (i / petalCount) * Math.PI * 2 - Math.PI / 2;
    const folded = baseAngle * bloomOpen + -Math.PI / 2 * (1 - bloomOpen);
    const length = scale * (0.64 + 0.32 * bloomOpen) * (i % 2 === 0 ? 1.0 : 0.88);
    const width = scale * (0.16 + 0.22 * bloomOpen);

    ctx.save();
    ctx.rotate(folded);

    const pGrad = ctx.createLinearGradient(0, 0, length, 0);
    pGrad.addColorStop(0, '#881337');
    pGrad.addColorStop(0.28, '#e11d48');
    pGrad.addColorStop(0.65, '#fb7185');
    pGrad.addColorStop(0.92, '#ffe4e6');
    pGrad.addColorStop(1, '#fff1f2');
    ctx.fillStyle = pGrad;

    ctx.beginPath();
    ctx.moveTo(-scale * 0.05, 0);
    ctx.bezierCurveTo(length * 0.25, -width * 1.15, length * 0.72, -width * 0.9, length, 0);
    ctx.bezierCurveTo(length * 0.72, width * 0.9, length * 0.25, width * 1.15, -scale * 0.05, 0);
    ctx.closePath();
    ctx.fill();

    // Inner bright ridge
    ctx.strokeStyle = 'rgba(255, 241, 242, 0.75)';
    ctx.lineWidth = Math.max(1.5, scale * 0.018);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length * 0.82, 0);
    ctx.stroke();

    ctx.restore();
  }

  // Luminous flower core glow
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, scale * 0.34);
  core.addColorStop(0, '#fef08a');
  core.addColorStop(0.35, '#fb923c');
  core.addColorStop(0.7, 'rgba(225, 29, 72, 0.4)');
  core.addColorStop(1, 'rgba(225, 29, 72, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, scale * 0.34, 0, Math.PI * 2);
  ctx.fill();

  // Golden stamens
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + t * 0.15;
    const len = scale * (0.14 + 0.12 * bloomOpen);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = Math.max(1.5, scale * 0.014);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * len, Math.sin(a) * len, scale * 0.028, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

function drawKitsune(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  _intro: number,
  outro: number,
  beat: number
) {
  // Deep night sky
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#090512');
  bg.addColorStop(0.55, '#110b1f');
  bg.addColorStop(0.78, '#0c1f3d');
  bg.addColorStop(1, '#040a18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Shimmering water reflection
  const waterY = h * 0.78;
  const waterGrad = ctx.createLinearGradient(0, waterY, 0, h);
  waterGrad.addColorStop(0, '#0d2b57');
  waterGrad.addColorStop(0.35, '#1d4ed8');
  waterGrad.addColorStop(0.85, '#07142b');
  waterGrad.addColorStop(1, '#02060f');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterY, w, h - waterY);

  // Water ripples
  ctx.fillStyle = 'rgba(147, 197, 253, 0.25)';
  for (let i = 0; i < 24; i++) {
    const ry = waterY + (i / 24) * (h - waterY);
    const rx = ((Math.sin(i * 12.4 + t * 0.9) * 0.5 + 0.5) * w * 0.75) + w * 0.1;
    const rw = 40 + Math.sin(t * 1.8 + i) * 28;
    ctx.fillRect(rx - rw / 2, ry, rw, 2 + (i % 3));
  }

  // Overhanging Sakura tree trunk & canopy
  ctx.strokeStyle = '#3b2429';
  ctx.lineWidth = Math.max(12, w * 0.025);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.08, waterY + 6);
  ctx.quadraticCurveTo(w * 0.12, h * 0.42, w * 0.42, h * 0.28);
  ctx.stroke();
  ctx.lineWidth = Math.max(7, w * 0.012);
  ctx.beginPath();
  ctx.moveTo(w * 0.22, h * 0.36);
  ctx.quadraticCurveTo(w * 0.55, h * 0.18, w * 0.78, h * 0.34);
  ctx.stroke();

  // Layered pink sakura clusters
  const drawBlossomCluster = (cx: number, cy: number, r: number, hueTone: number) => {
    const swayX = Math.sin(t * 0.8 + cy * 0.01) * 5;
    const g = ctx.createRadialGradient(cx + swayX, cy, r * 0.1, cx + swayX, cy, r);
    if (hueTone === 0) {
      g.addColorStop(0, '#ffe4e6');
      g.addColorStop(0.55, '#f9a8d4');
      g.addColorStop(1, 'rgba(190, 24, 93, 0)');
    } else {
      g.addColorStop(0, '#fce7f3');
      g.addColorStop(0.55, '#c084fc');
      g.addColorStop(1, 'rgba(88, 28, 135, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx + swayX, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  const clusters: [number, number, number, number][] = [
    [0.08, 0.22, 0.16, 0], [0.22, 0.16, 0.18, 0], [0.36, 0.15, 0.19, 1],
    [0.48, 0.21, 0.17, 0], [0.6, 0.24, 0.18, 0], [0.72, 0.32, 0.15, 1],
    [0.18, 0.34, 0.14, 1], [0.32, 0.31, 0.15, 0], [0.54, 0.36, 0.14, 0],
    [0.04, 0.42, 0.13, 0], [0.68, 0.46, 0.13, 0],
  ];
  for (const [fx, fy, fr, ht] of clusters) {
    drawBlossomCluster(w * fx, h * fy, Math.min(w, h) * fr * 1.45, ht);
  }

  // Nine-tailed Fox (fades gracefully on outro revealing sakura tree!)
  const foxAlpha = Math.max(0, 1 - outro * 1.2);
  if (foxAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = foxAlpha;
    const fx = w * 0.4;
    const fy = waterY + 2;
    const fs = Math.min(w, h) * 0.31;
    const breath = Math.sin(t * 2.2) * fs * 0.018 + beat * fs * 0.015;

    // 9 fluffy curving tails behind the fox
    for (let i = -4; i <= 4; i++) {
      const swayTail = Math.sin(t * 1.15 + i * 0.65) * 0.07;
      const angle = i * 0.26 + swayTail;
      const len = fs * (1.28 - Math.abs(i) * 0.07);
      const spread = Math.abs(i) * 0.24 + 0.16;
      ctx.save();
      ctx.translate(fx, fy - fs * 0.15);
      ctx.rotate(angle);
      const tGrad = ctx.createLinearGradient(0, 0, Math.sin(angle) * len * 0.3, -len);
      tGrad.addColorStop(0, '#cbd5e1');
      tGrad.addColorStop(0.55, '#f8fafc');
      tGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.moveTo(-fs * 0.11, 0);
      ctx.bezierCurveTo(-fs * (0.28 + spread * 0.25), -len * 0.45, -fs * 0.2, -len * 0.85, 0, -len);
      ctx.bezierCurveTo(fs * 0.2, -len * 0.85, fs * (0.28 + spread * 0.25), -len * 0.45, fs * 0.11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Fox seated body
    const bGrad = ctx.createLinearGradient(fx, fy - fs * 0.9, fx, fy);
    bGrad.addColorStop(0, '#ffffff');
    bGrad.addColorStop(0.6, '#e2e8f0');
    bGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.ellipse(fx, fy - fs * 0.38 + breath, fs * 0.36, fs * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy neck chest fur
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(fx, fy - fs * 0.62 + breath, fs * 0.28, fs * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front paws
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.ellipse(fx - fs * 0.11, fy - fs * 0.06, fs * 0.08, fs * 0.1, 0, 0, Math.PI * 2);
    ctx.ellipse(fx + fs * 0.11, fy - fs * 0.06, fs * 0.08, fs * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    const hx = fx;
    const hy = fy - fs * 0.88 + breath * 1.1;
    // Ears
    const drawEar = (dir: 1 | -1) => {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(hx + dir * fs * 0.09, hy - fs * 0.16);
      ctx.lineTo(hx + dir * fs * 0.28, hy - fs * 0.52);
      ctx.lineTo(hx + dir * fs * 0.24, hy - fs * 0.04);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.moveTo(hx + dir * fs * 0.13, hy - fs * 0.16);
      ctx.lineTo(hx + dir * fs * 0.24, hy - fs * 0.4);
      ctx.lineTo(hx + dir * fs * 0.21, hy - fs * 0.1);
      ctx.closePath();
      ctx.fill();
    };
    drawEar(-1);
    drawEar(1);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(hx, hy + fs * 0.22);
    ctx.bezierCurveTo(hx - fs * 0.24, hy + fs * 0.12, hx - fs * 0.3, hy - fs * 0.24, hx, hy - fs * 0.26);
    ctx.bezierCurveTo(hx + fs * 0.3, hy - fs * 0.24, hx + fs * 0.24, hy + fs * 0.12, hx, hy + fs * 0.22);
    ctx.fill();

    // Blinking golden amber eyes (matches opening_lid in video 3!)
    const blinkCycle = t % 4.4;
    const lid = blinkCycle > 4.15 ? 0.12 : 1;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(hx - fs * 0.11, hy - fs * 0.04, fs * 0.055, fs * 0.028 * lid, 0.2, 0, Math.PI * 2);
    ctx.ellipse(hx + fs * 0.11, hy - fs * 0.04, fs * 0.055, fs * 0.028 * lid, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Nose & pink forehead mark
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(hx, hy + fs * 0.14, fs * 0.026, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(hx, hy - fs * 0.13, fs * 0.02, fs * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawCats(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  _intro: number,
  _outro: number,
  beat: number
) {
  // Deep starry indigo night sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, '#060a1f');
  sky.addColorStop(0.55, '#121b42');
  sky.addColorStop(1, '#262d5a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Full glowing yellow moon
  const mx = w * 0.2;
  const my = h * 0.28;
  const mr = Math.min(w, h) * 0.115 * (1 + beat * 0.04);
  const halo = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 2.5);
  halo.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
  halo.addColorStop(0.5, 'rgba(253, 224, 71, 0.14)');
  halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(mx, my, mr * 2.5, 0, Math.PI * 2);
  ctx.fill();

  const moonGrad = ctx.createRadialGradient(mx - mr * 0.2, my - mr * 0.2, mr * 0.1, mx, my, mr);
  moonGrad.addColorStop(0, '#fef9c3');
  moonGrad.addColorStop(0.8, '#fde047');
  moonGrad.addColorStop(1, '#eab308');
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();

  // Drifting stylized clouds
  const drawCloud = (baseX: number, y: number, cw: number, ch: number, speed: number) => {
    const x = ((baseX + t * speed) % (w + cw * 1.4)) - cw * 0.4;
    const cg = ctx.createLinearGradient(x, y - ch, x, y + ch);
    cg.addColorStop(0, '#e0e7ff');
    cg.addColorStop(0.55, '#a5b4fc');
    cg.addColorStop(1, '#4338ca');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, cw * 0.5, ch * 0.46, 0, 0, Math.PI * 2);
    ctx.ellipse(x - cw * 0.3, y + ch * 0.16, cw * 0.32, ch * 0.36, 0, 0, Math.PI * 2);
    ctx.ellipse(x + cw * 0.32, y + ch * 0.14, cw * 0.36, ch * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(w * 0.65, h * 0.22, w * 0.34, h * 0.1, 8);
  drawCloud(w * 0.42, h * 0.48, w * 0.22, h * 0.06, 5);

  // Rolling night meadow hill
  const grass = ctx.createLinearGradient(0, h * 0.62, 0, h);
  grass.addColorStop(0, '#14532d');
  grass.addColorStop(0.55, '#0f3f24');
  grass.addColorStop(1, '#052013');
  ctx.fillStyle = grass;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.68);
  ctx.quadraticCurveTo(w * 0.5, h * 0.58, w, h * 0.7);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Two cute silhouette cats sitting closely
  const drawCat = (x: number, y: number, s: number, fill: string, rim: string, swayDir: number) => {
    const bob = Math.sin(t * 1.4 + swayDir) * s * 0.02;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.fillStyle = fill;
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(2, s * 0.03);

    // Body
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.44, s * 0.32, s * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.beginPath();
    ctx.arc(0, -s * 0.94, s * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ears
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * s * 0.06, -s * 1.12);
      ctx.lineTo(dir * s * 0.24, -s * 1.36);
      ctx.lineTo(dir * s * 0.22, -s * 0.98);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Tail swaying gently
    const tailTip = Math.sin(t * 1.8 + swayDir) * s * 0.14;
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(8, s * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(swayDir * s * 0.22, -s * 0.14);
    ctx.quadraticCurveTo(swayDir * s * 0.56, -s * 0.28, swayDir * s * 0.42 + tailTip, -s * 0.64);
    ctx.stroke();

    ctx.restore();
  };

  const catSize = Math.min(w, h) * 0.24;
  drawCat(w * 0.58, h * 0.88, catSize, '#111827', '#94a3b8', -1);
  drawCat(w * 0.72, h * 0.88, catSize, '#f5f0e1', '#fef9c3', 1);

  // Colorful foreground wildflowers swaying gently
  const flowerColors = ['#f472b6', '#fde047', '#fb7185', '#a78bfa', '#ffffff', '#fb923c'];
  for (let i = 0; i < 42; i++) {
    const fx = (i / 41) * w;
    const fy = h * (0.76 + (Math.sin(i * 3.7) * 0.5 + 0.5) * 0.22);
    const swayX = Math.sin(t * 1.6 + i) * 5;
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(fx, fy + 24);
    ctx.lineTo(fx + swayX, fy);
    ctx.stroke();

    ctx.fillStyle = flowerColors[i % flowerColors.length];
    ctx.beginPath();
    ctx.arc(fx + swayX, fy, 6 + (i % 4) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSunset(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  _intro: number,
  _outro: number,
  beat: number
) {
  // Warm golden-hour sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
  sky.addColorStop(0, '#3b5998');
  sky.addColorStop(0.28, '#9370a8');
  sky.addColorStop(0.55, '#f59e0b');
  sky.addColorStop(0.84, '#fde68a');
  sky.addColorStop(1, '#fffbeb');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Glowing sunset sun at center horizon
  const sx = w * 0.5;
  const sy = h * 0.54;
  const sr = Math.min(w, h) * 0.145 * (1 + beat * 0.05);
  const sunGlow = ctx.createRadialGradient(sx, sy, sr * 0.3, sx, sy, sr * 3.4);
  sunGlow.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
  sunGlow.addColorStop(0.32, 'rgba(253, 224, 71, 0.55)');
  sunGlow.addColorStop(0.68, 'rgba(251, 146, 60, 0.2)');
  sunGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sx, sy, sr * 3.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fefce8';
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();

  // Drifting warm clouds
  const clouds: [number, number, number, number, number][] = [
    [0.2, 0.26, 0.34, 0.09, 6],
    [0.78, 0.2, 0.38, 0.11, 5],
    [0.52, 0.36, 0.26, 0.06, 4],
    [0.12, 0.42, 0.24, 0.06, 7],
  ];
  for (const [cxF, cyF, cwF, chF, spd] of clouds) {
    const cx = ((cxF * w + t * spd) % (w + w * cwF)) - w * cwF * 0.5;
    const cy = cyF * h;
    const g = ctx.createLinearGradient(cx, cy - chF * h, cx, cy + chF * h);
    g.addColorStop(0, '#c084fc');
    g.addColorStop(0.55, '#fda4af');
    g.addColorStop(1, '#fef08a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * cwF * 0.5, h * chF * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant purple mountains
  ctx.fillStyle = '#583f6b';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.68);
  ctx.quadraticCurveTo(w * 0.22, h * 0.55, w * 0.44, h * 0.67);
  ctx.quadraticCurveTo(w * 0.72, h * 0.56, w, h * 0.66);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Green grassy meadow
  const meadow = ctx.createLinearGradient(0, h * 0.64, 0, h);
  meadow.addColorStop(0, '#3f6212');
  meadow.addColorStop(0.5, '#1e4618');
  meadow.addColorStop(1, '#0d260b');
  ctx.fillStyle = meadow;
  ctx.fillRect(0, h * 0.65, w, h * 0.35);

  // Small bicycle silhouette on left
  const bx = w * 0.14;
  const by = h * 0.79;
  const br = Math.min(w, h) * 0.045;
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(bx - br * 1.4, by, br, 0, Math.PI * 2);
  ctx.arc(bx + br * 1.4, by, br, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bx - br * 1.4, by);
  ctx.lineTo(bx - br * 0.2, by - br * 1.2);
  ctx.lineTo(bx + br * 0.8, by - br * 1.2);
  ctx.lineTo(bx + br * 1.4, by);
  ctx.stroke();

  // Boy sitting left & Girl sitting right facing sunset
  const drawPerson = (x: number, y: number, s: number, shirt: string, hair: string, isGirl: boolean) => {
    const bob = Math.sin(t * 1.2 + (isGirl ? 1 : 0)) * s * 0.02;
    ctx.save();
    ctx.translate(x, y + bob);
    // Shoulders / torso
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.38, s * 0.28, s * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hair
    ctx.fillStyle = hair;
    if (isGirl) {
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.72, s * 0.22, s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, -s * 0.9, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const ps = Math.min(w, h) * 0.21;
  drawPerson(w * 0.27, h * 0.85, ps, '#e0f2fe', '#18181b', false);
  drawPerson(w * 0.74, h * 0.85, ps, '#fefce8', '#1c1917', true);

  // Foreground flowers
  const colors = ['#f472b6', '#fde047', '#fb7185', '#ffffff', '#c084fc'];
  for (let i = 0; i < 46; i++) {
    const fx = (i / 45) * w;
    const fy = h * (0.76 + (Math.cos(i * 4.1) * 0.5 + 0.5) * 0.22);
    const sxOff = Math.sin(t * 1.5 + i * 0.7) * 4;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(fx + sxOff, fy, 5 + (i % 4) * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAngel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  intro: number,
  _outro: number,
  beat: number
) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.48;
  const cy = h * 0.54;
  const s = Math.min(w, h) * 0.4;
  const open = easeOutCubic(intro);
  const floatY = Math.sin(t * 1.25) * s * 0.04;
  const wingBreath = Math.sin(t * 1.65) * 0.045 + beat * 0.03;

  ctx.save();
  ctx.translate(cx, cy + floatY);

  // Glowing halo above bowed head
  ctx.save();
  ctx.translate(-s * 0.36, -s * 0.56);
  ctx.rotate(-0.18);
  const hGlow = ctx.createRadialGradient(0, 0, s * 0.05, 0, 0, s * 0.38);
  hGlow.addColorStop(0, 'rgba(255,255,255,0.65)');
  hGlow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGlow;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.38, s * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(4, s * 0.045);
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.25, s * 0.065, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Grand feathered wing fanning right
  ctx.save();
  ctx.translate(-s * 0.08, -s * 0.04);
  ctx.scale(0.6 + 0.4 * open, 0.72 + 0.28 * open);
  ctx.rotate(-0.08 + wingBreath);

  const featherCount = 13;
  for (let i = 0; i < featherCount; i++) {
    const fFrac = i / (featherCount - 1);
    const angle = -0.68 + fFrac * 1.38;
    const len = s * (1.28 - fFrac * 0.42);
    const thick = s * (0.14 - fFrac * 0.025);

    ctx.save();
    ctx.rotate(angle);
    const fGrad = ctx.createLinearGradient(0, 0, len, 0);
    fGrad.addColorStop(0, '#52525b');
    fGrad.addColorStop(0.32, '#d4d4d8');
    fGrad.addColorStop(0.76, '#fafafa');
    fGrad.addColorStop(1, '#71717a');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.35, -thick, len * 0.78, -thick * 0.72, len, 0);
    ctx.bezierCurveTo(len * 0.78, thick * 0.72, len * 0.35, thick, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Sculptural kneeling angel silhouette
  const bodyGrad = ctx.createLinearGradient(-s * 0.55, -s * 0.35, s * 0.15, s * 0.72);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.45, '#d4d4d8');
  bodyGrad.addColorStop(0.85, '#71717a');
  bodyGrad.addColorStop(1, '#3f3f46');
  ctx.fillStyle = bodyGrad;

  // Back & shoulders
  ctx.beginPath();
  ctx.moveTo(-s * 0.46, -s * 0.18);
  ctx.bezierCurveTo(-s * 0.18, -s * 0.52, s * 0.16, -s * 0.25, s * 0.08, s * 0.22);
  ctx.bezierCurveTo(s * 0.02, s * 0.56, -s * 0.18, s * 0.72, -s * 0.62, s * 0.68);
  ctx.bezierCurveTo(-s * 0.72, s * 0.42, -s * 0.58, s * 0.1, -s * 0.46, -s * 0.18);
  ctx.closePath();
  ctx.fill();

  // Bowed head
  ctx.fillStyle = '#e4e4e7';
  ctx.beginPath();
  ctx.arc(-s * 0.38, -s * 0.3, s * 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Subtle rim highlight along shoulders
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(3, s * 0.022);
  ctx.beginPath();
  ctx.moveTo(-s * 0.44, -s * 0.16);
  ctx.quadraticCurveTo(-s * 0.16, -s * 0.46, s * 0.06, -s * 0.1);
  ctx.stroke();

  ctx.restore();
}

function drawLoveStars(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  intro: number,
  outro: number,
  beat: number
) {
  // Deep indigo → plum → dusk rose cosmic sky
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#040512');
  sky.addColorStop(0.45, '#110c2b');
  sky.addColorStop(0.76, '#2a153d');
  sky.addColorStop(1, '#090716');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Glowing horizon mirror water
  const horizonY = h * 0.78;
  const waterGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  waterGrad.addColorStop(0, '#1e1b4b');
  waterGrad.addColorStop(0.4, '#0c1d3e');
  waterGrad.addColorStop(1, '#03040a');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Drifting glowing clouds ("yêu hơn cả mây trời")
  const cloudBands: [number, number, number, number, number, string][] = [
    [0.18, 0.24, 0.34, 0.08, 7, 'rgba(192,132,252,0.34)'],
    [0.72, 0.18, 0.36, 0.09, 5, 'rgba(125,211,252,0.28)'],
    [0.45, 0.64, 0.42, 0.08, 9, 'rgba(251,113,133,0.3)'],
    [0.85, 0.56, 0.3, 0.07, 6, 'rgba(244,114,182,0.26)'],
  ];
  for (const [cxF, cyF, cwF, chF, spd, col] of cloudBands) {
    const cx = ((cxF * w + t * spd) % (w + w * cwF)) - w * cwF * 0.5;
    const cy = cyF * h;
    const g = ctx.createRadialGradient(cx, cy, w * 0.02, cx, cy, w * cwF * 0.55);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * cwF * 0.55, h * chF * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crescent Moon in upper left corner
  const mx = w * 0.18;
  const my = h * 0.22;
  const mr = Math.min(w, h) * 0.09;
  const mHalo = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 2.8);
  mHalo.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
  mHalo.addColorStop(0.5, 'rgba(186, 230, 253, 0.14)');
  mHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mHalo;
  ctx.beginPath();
  ctx.arc(mx, my, mr * 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#090920';
  ctx.beginPath();
  ctx.arc(mx + mr * 0.36, my - mr * 0.14, mr * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Center-left beating luminous Heart + Orbiting Light Ribbons
  const hx = w * 0.42;
  const hy = h * 0.46 + Math.sin(t * 1.8) * h * 0.025;
  const open = easeOutCubic(intro) * (1 - outro * 0.55);
  const pulse = (0.94 + beat * 0.16 + Math.sin(t * 4.4) * 0.04) * open;
  const hs = Math.min(w, h) * 0.22 * pulse;

  // Audio-reactive halo rings radiating out from heart
  for (let i = 0; i < 3; i++) {
    const phase = ((t * 0.55 + i / 3) % 1);
    const rad = hs * (1.2 + phase * 1.45 + beat * 0.25);
    ctx.strokeStyle = i % 2 === 0
      ? `rgba(244, 114, 182, ${(1 - phase) * 0.42})`
      : `rgba(103, 232, 249, ${(1 - phase) * 0.36})`;
    ctx.lineWidth = Math.max(2, (1 - phase) * 5);
    ctx.beginPath();
    ctx.arc(hx, hy, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Orbiting cosmic ribbon ring (back half)
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-0.26 + Math.sin(t * 0.6) * 0.05);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
  ctx.lineWidth = Math.max(3, hs * 0.06);
  ctx.beginPath();
  ctx.ellipse(0, 0, hs * 1.65, hs * 0.46, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Glowing Heart Shape
  const hGlow = ctx.createRadialGradient(0, 0, hs * 0.08, 0, 0, hs * 1.4);
  hGlow.addColorStop(0, 'rgba(255, 228, 230, 0.95)');
  hGlow.addColorStop(0.35, 'rgba(251, 113, 133, 0.65)');
  hGlow.addColorStop(0.7, 'rgba(192, 132, 252, 0.24)');
  hGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hGlow;
  ctx.beginPath();
  ctx.arc(0, 0, hs * 1.4, 0, Math.PI * 2);
  ctx.fill();

  const heartGrad = ctx.createLinearGradient(-hs, -hs, hs, hs);
  heartGrad.addColorStop(0, '#fff1f2');
  heartGrad.addColorStop(0.3, '#fb7185');
  heartGrad.addColorStop(0.7, '#ec4899');
  heartGrad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = heartGrad;
  ctx.beginPath();
  ctx.moveTo(0, hs * 0.86);
  ctx.bezierCurveTo(-hs * 1.32, hs * 0.12, -hs * 1.2, -hs * 1.05, 0, -hs * 0.34);
  ctx.bezierCurveTo(hs * 1.2, -hs * 1.05, hs * 1.32, hs * 0.12, 0, hs * 0.86);
  ctx.closePath();
  ctx.fill();

  // Orbiting ribbon front half + bright comet head
  ctx.strokeStyle = 'rgba(249, 168, 212, 0.92)';
  ctx.lineWidth = Math.max(3, hs * 0.065);
  ctx.beginPath();
  ctx.ellipse(0, 0, hs * 1.65, hs * 0.46, 0, 0, Math.PI);
  ctx.stroke();

  const orbA = t * 1.65;
  const ox = Math.cos(orbA) * hs * 1.65;
  const oy = Math.sin(orbA) * hs * 0.46;
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(ox, oy, Math.max(4, hs * 0.12), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Audio-reactive glowing wave bars reflecting on horizon
  const barCount = 34;
  const barGap = w / barCount;
  for (let i = 0; i < barCount; i++) {
    const wave = Math.abs(Math.sin(t * 3.8 + i * 0.45)) * 0.6 + Math.abs(Math.cos(t * 2.1 - i * 0.28)) * 0.4;
    const bh = (8 + wave * (22 + beat * 46)) * (h / 420);
    const bx = i * barGap + barGap * 0.5;
    const col = i % 2 === 0 ? 'rgba(103, 232, 249, 0.72)' : 'rgba(249, 168, 212, 0.72)';
    ctx.fillStyle = col;
    ctx.fillRect(bx - barGap * 0.22, horizonY - bh, barGap * 0.44, bh);
    ctx.globalAlpha = 0.45;
    ctx.fillRect(bx - barGap * 0.22, horizonY, barGap * 0.44, bh * 0.62);
    ctx.globalAlpha = 1;
  }

  // Heart reflection shimmer on water
  const refGrad = ctx.createRadialGradient(hx, horizonY + (h - horizonY) * 0.3, 4, hx, horizonY + (h - horizonY) * 0.3, w * 0.24);
  refGrad.addColorStop(0, `rgba(251, 113, 133, ${0.42 + beat * 0.2})`);
  refGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = refGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);
}

export function drawProceduralScene(
  ctx: CanvasRenderingContext2D,
  sceneId: BuiltinSceneId,
  width: number,
  height: number,
  time: number,
  intro: number,
  outro: number,
  beat: number
) {
  switch (sceneId) {
    case 'butterfly':
      drawButterfly(ctx, width, height, time, intro, outro, beat);
      break;
    case 'flower':
      drawFlower(ctx, width, height, time, intro, outro, beat);
      break;
    case 'kitsune':
      drawKitsune(ctx, width, height, time, intro, outro, beat);
      break;
    case 'cats':
      drawCats(ctx, width, height, time, intro, outro, beat);
      break;
    case 'sunset':
      drawSunset(ctx, width, height, time, intro, outro, beat);
      break;
    case 'angel':
      drawAngel(ctx, width, height, time, intro, outro, beat);
      break;
    case 'lovestars':
      drawLoveStars(ctx, width, height, time, intro, outro, beat);
      break;
    case 'christmas-tree':
      ctx.fillStyle = '#040814';
      ctx.fillRect(0, 0, width, height);
      break;
  }
}
