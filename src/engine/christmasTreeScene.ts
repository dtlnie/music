import type { StudioProject } from '../types/studio';

const DEPTH_BUCKETS = 8;
const SHADE_STEPS = 4;

interface TreePoint {
  x: number;
  y: number;
  z: number;
  size: number;
  alpha: number;
  inicio: number;
  kind: 'snow' | 'trunk' | 'pine' | 'frost' | 'garland' | 'ornament' | 'light' | 'gift' | 'ribbon';
  phase: number;
  shades: [string, string, string, string]; // precomputed quantized rgb strings
  colorIdx: number; // ornament stamp index
  isCross: boolean; // tiny + sparkle via 2 fillRects (zero fillText!)
}

interface SnowFlake {
  x: number;
  y: number;
  speed: number;
  drift: number;
  size: number;
  alpha: number;
  phase: number;
}

interface SkyStar {
  x: number;
  y: number;
  size: number;
  alpha: number;
  phase: number;
}

interface Token {
  text: string;
  color: string;
  len: number;
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const n = parseInt(c, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function buildShades(r: number, g: number, b: number): [string, string, string, string] {
  const factors = [0.52, 0.72, 0.90, 1.06];
  return [
    `rgb(${Math.min(255, (r * factors[0]) | 0)},${Math.min(255, (g * factors[0]) | 0)},${Math.min(255, (b * factors[0]) | 0)})`,
    `rgb(${Math.min(255, (r * factors[1]) | 0)},${Math.min(255, (g * factors[1]) | 0)},${Math.min(255, (b * factors[1]) | 0)})`,
    `rgb(${Math.min(255, (r * factors[2]) | 0)},${Math.min(255, (g * factors[2]) | 0)},${Math.min(255, (b * factors[2]) | 0)})`,
    `rgb(${Math.min(255, (r * factors[3]) | 0)},${Math.min(255, (g * factors[3]) | 0)},${Math.min(255, (b * factors[3]) | 0)})`,
  ];
}

const ORNAMENT_HEX = ['#ff4d6d', '#ffd166', '#38bdf8', '#f472b6', '#fb923c', '#34d399', '#c084fc'];

// Realistic syntax-highlighted Python code scrolling smoothly alongside the tree
const PYTHON_CODE_LINES: string[] = [
  'import math',
  'import numpy as np',
  '',
  'TIERS = 22',
  'ROTATION_SPEED = 0.24',
  'ORNAMENT_COLORS = [',
  '    "#ff4d6d", "#ffd166", "#38bdf8",',
  '    "#f472b6", "#34d399", "#fb923c",',
  ']',
  'GIFT_PALETTES = [',
  '    ("#e11d48", "#fde047"), ("#2563eb", "#e0f2fe"),',
  '    ("#059669", "#fbbf24"), ("#7c3aed", "#f9a8d4"),',
  '    ("#ea580c", "#fef08a"), ("#0891b2", "#f8fafc"),',
  ']',
  '',
  'RNG = np.random.default_rng(2512)',
  'GLYPHS = np.array([".", "+", "*", "o", "·", "✦", "#"])',
  '',
  'def tao_cay_thong():',
  '    diem = []',
  '',
  '    def them(x, y, z, mau, bat_dau, loai="pine"):',
  '        xyz = np.stack((x, y, z), axis=-1).reshape(-1, 3)',
  '        col = np.broadcast_to(mau, xyz.shape)',
  '        t0 = np.broadcast_to(bat_dau, (xyz.shape[0],))',
  '        diem.append((xyz, col, t0, loai))',
  '',
  '    # Mat dat tuyet tron duoi chan cay',
  '    a = RNG.uniform(0, np.tau, 780)',
  '    rad = 1.42 * np.sqrt(RNG.random(780))',
  '    them(rad * np.cos(a), np.zeros_like(rad),',
  '         rad * np.sin(a), rgb("#c8ddf5"),',
  '         0.12 + (rad / 1.42) * 0.85, "snow")',
  '',
  '    # Than cay go am',
  '    h_t = np.linspace(0.0, 0.36, 16)',
  '    for y0 in h_t:',
  '        ang = RNG.uniform(0, 6.283, 12)',
  '        rr = 0.08 + (0.36 - y0) * 0.1',
  '        them(rr * np.cos(ang), y0, rr * np.sin(ang),',
  '             rgb("#8d5b3c"), 0.5 + y0 * 1.3, "trunk")',
  '',
  '    # 22 tang canh thong xoe deu & phu tuyet',
  '    for tang in range(TIERS):',
  '        h = tang / (TIERS - 1)',
  '        so_nhanh = round(6 + (1 - h) * 12)',
  '        y_base = 0.23 + h * 1.66',
  '        chieu_dai = (1.08 * (1 - h * 0.87)) + 0.07',
  '        for j in range(so_nhanh):',
  '            goc = j * 6.283 / so_nhanh + tang * 0.62',
  '            u = np.linspace(0.0, 1.0, 16)',
  '            d = u * chieu_dai',
  '            cong = -0.175 * (u ** 1.6) * (1 - h * 0.45)',
  '            x = d * np.cos(goc)',
  '            z = d * np.sin(goc)',
  '            y = y_base + cong + RNG.normal(0, 0.015, u.size)',
  '            la = mix_rgb("#0f5132", "#34d399", 0.35 + h * 0.5)',
  '            t_hien = 0.48 + h * 3.1 + u * 0.26',
  '            them(x, y, z, la, t_hien, "pine")',
  '            if np.any(u > 0.72):',
  '                them(x[u > 0.72], y[u > 0.72] + 0.012,',
  '                     z[u > 0.72], rgb("#e0f2fe"),',
  '                     t_hien[u > 0.72] + 0.12, "frost")',
  '',
  '    # 4 day kim tuyen & den nhay da sac quan quanh cay',
  '    for k in range(4):',
  '        u = np.linspace(0.0, 1.0, 150)',
  '        theta = u * 6.283 * 4.35 + k * (np.pi / 2)',
  '        r = (1.06 * (1 - u * 0.88) + 0.04) * 1.04',
  '        y = 0.22 + u * 1.62 + np.sin(u * 40) * 0.02',
  '        mau = rgb(ORNAMENT_COLORS[k % len(ORNAMENT_COLORS)])',
  '        them(r * np.cos(theta), y, r * np.sin(theta),',
  '             mau, 1.25 + u * 2.85, "garland")',
  '',
  '    # Qua chau lap lanh du mau sac',
  '    for i in range(40):',
  '        u = RNG.uniform(0.05, 0.87)',
  '        goc = RNG.uniform(0, 6.283)',
  '        r = (1.06 * (1 - u * 0.87) + 0.05) * 0.94',
  '        y = 0.22 + u * 1.62',
  '        cx, cz = r * np.cos(goc), r * np.sin(goc)',
  '        mau = rgb(ORNAMENT_COLORS[i % len(ORNAMENT_COLORS)])',
  '        them(cx, y, cz, mau, 1.55 + u * 2.6, "ornament")',
  '',
  '    # Den dom dom vang am nhap nhay tren tan la',
  '    for _ in range(150):',
  '        u = RNG.random() ** 0.88',
  '        goc = RNG.uniform(0, 6.283)',
  '        r = (1.05 * (1 - u * 0.88) + 0.05) * RNG.uniform(0.45, 1.05)',
  '        them(r * np.cos(goc), 0.22 + u * 1.68,',
  '             r * np.sin(goc), rgb("#fff4c4"),',
  '             1.7 + u * 2.5, "light")',
  '',
  '    # 6 hop qua 3D that no duoi goc cay',
  '    for i, (hop, no) in enumerate(GIFT_PALETTES):',
  '        goc = i * (6.283 / 6) + 0.35',
  '        dist = RNG.uniform(0.76, 1.04)',
  '        cx, cz = dist * np.cos(goc), dist * np.sin(goc)',
  '        w = RNG.uniform(0.24, 0.32)',
  '        h = RNG.uniform(0.19, 0.28)',
  '        ve_hop_qua(cx, cz, w, h, rgb(hop), rgb(no),',
  '                   bat_dau=1.6 + i * 0.22)',
  '',
  '    return sap_xep_theo_chieu_sau(diem)',
  '',
  'def chieu_3d(x, y, z, goc_quay, cx, cy, scale):',
  '    c, s = math.cos(goc_quay), math.sin(goc_quay)',
  '    rx = x * c + z * s',
  '    rz = -x * s + z * c',
  '    nghieng = 0.16',
  '    ry = (y - 0.90) * math.cos(nghieng) - rz * math.sin(nghieng)',
  '    pz = (y - 0.90) * math.sin(nghieng) + rz * math.cos(nghieng)',
  '    he_so = 1.92 / max(0.8, 4.65 + pz)',
  '    return cx + rx * scale * he_so, cy - ry * scale * he_so, pz',
  '',
  'def ve_ngoi_sao_dinh(ctx, sx, sy, t):',
  '    if t < 3.45:',
  '        return',
  '    bloom = min(1.0, (t - 3.45) / 0.85)',
  '    glow = 0.92 + 0.08 * math.sin(t * 3.6)',
  '    draw_star_5(ctx, sx, sy, r=24 * bloom * glow,',
  '                color="#ffe57f", core="#ffffff")',
  '',
  'def ve_tuyet_roi(ctx, w, h, copos, t):',
  '    for c in copos:',
  '        x = (c.x + math.sin(t * 0.72 + c.phase) * c.drift) % 1 * w',
  '        y = (c.y + t * c.speed) % 1 * h',
  '        draw_flake(ctx, x, y, c.size, c.alpha)',
  '',
  'class GiangSinhScene:',
  '    def __init__(self):',
  '        self.diem = tao_cay_thong()',
  '        self.copos = khoi_tao_tuyet(95)',
  '',
  '    def render(self, ctx, t, duration):',
  '        ve_bau_troi_dem(ctx)',
  '        ve_mat_trang(ctx)',
  '        goc = t * ROTATION_SPEED',
  '        for p in self.diem:',
  '            if t < p.bat_dau:',
  '                continue',
  '            px, py, pz = chieu_3d(p.x, p.y, p.z, goc)',
  '            ve_hat(ctx, px, py, p.mau, p.size)',
  '        ve_ngoi_sao_dinh(ctx, apex_x, apex_y, t)',
  '        ve_tuyet_roi(ctx, w, h, self.copos, t)',
  '',
  'if __name__ == "__main__":',
  '    # "Giang sinh chang giong giang sinh..."',
  '    scene = GiangSinhScene()',
  '    run_loop(scene, fps=60)',
];

const KEYWORDS = new Set([
  'import', 'from', 'def', 'class', 'for', 'in', 'if', 'else', 'elif',
  'return', 'continue', 'and', 'or', 'not', 'True', 'False', 'None',
]);

function tokenizePython(line: string): Token[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#')) {
    return [{ text: line, color: '#6b7a94', len: line.length }];
  }
  const tokens: Token[] = [];
  const regex = /(#.*$)|("[^"]*"|'[^']*')|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)|(\s+|.)/g;
  let m: RegExpExecArray | null;
  let prevWord = '';
  while ((m = regex.exec(line)) !== null) {
    const val = m[0];
    let color = '#94a3b8';
    if (m[1]) {
      color = '#6b7a94';
    } else if (m[2]) {
      color = '#86efac';
    } else if (m[3]) {
      color = '#fbbf24';
    } else if (m[4]) {
      if (KEYWORDS.has(val)) {
        color = '#f472b6';
      } else if (prevWord === 'def' || prevWord === 'class') {
        color = '#38bdf8';
      } else if (val === 'self' || val === 'np' || val === 'math' || val === 'ctx') {
        color = '#c084fc';
      } else {
        color = '#e2e8f0';
      }
      prevWord = val;
    } else if (val.trim()) {
      prevWord = val;
    }
    tokens.push({ text: val, color, len: val.length });
  }
  return tokens;
}

function makeGlowStamp(rgb: [number, number, number], size: number, coreWhite: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gCtx = c.getContext('2d')!;
  const half = size / 2;
  const grad = gCtx.createRadialGradient(half, half, 0, half, half, half);
  if (coreWhite) {
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.22, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.95)`);
    grad.addColorStop(0.55, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.25)`);
    grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  } else {
    grad.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.95)`);
    grad.addColorStop(0.55, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.35)`);
    grad.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
  }
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, size, size);
  return c;
}

function makeOrnamentStamp(hex: string): HTMLCanvasElement {
  const size = 32;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gCtx = c.getContext('2d')!;
  const half = size / 2;
  const [r, g, b] = hexToRgb(hex);

  // Soft outer halo
  const halo = gCtx.createRadialGradient(half, half, half * 0.25, half, half, half);
  halo.addColorStop(0, `rgba(${r},${g},${b},0.48)`);
  halo.addColorStop(1, `rgba(${r},${g},${b},0)`);
  gCtx.fillStyle = halo;
  gCtx.fillRect(0, 0, size, size);

  // Crisp glossy bauble sphere
  const rad = half * 0.48;
  gCtx.fillStyle = `rgb(${r},${g},${b})`;
  gCtx.beginPath();
  gCtx.arc(half, half, rad, 0, Math.PI * 2);
  gCtx.fill();

  // Bright specular highlight dot
  gCtx.fillStyle = 'rgba(255,255,255,0.88)';
  gCtx.beginPath();
  gCtx.arc(half - rad * 0.32, half - rad * 0.32, rad * 0.30, 0, Math.PI * 2);
  gCtx.fill();
  return c;
}

export class ChristmasTreeScene {
  private points: TreePoint[] = [];
  private snowflakes: SnowFlake[] = [];
  private stars: SkyStar[] = [];
  private tokenizedLines: Token[][] = [];

  // Reusable zero-allocation depth-bucket arrays for O(N) back-to-front ordering
  private bucketPx: Float32Array[] = [];
  private bucketPy: Float32Array[] = [];
  private bucketIdx: Int32Array[] = [];
  private bucketVis: Float32Array[] = [];
  private bucketLen: Int32Array = new Int32Array(DEPTH_BUCKETS);

  // Pre-baked GPU-fast sprite stamps & cached static sky/moon backdrop
  private warmLightStamp: HTMLCanvasElement;
  private coolLightStamp: HTMLCanvasElement;
  private pinkLightStamp: HTMLCanvasElement;
  private ornamentStamps: HTMLCanvasElement[] = [];
  private snowStamp: HTMLCanvasElement;
  private skyCache: HTMLCanvasElement;
  private skyCacheKey = '';
  private charWidthCache = new Map<string, number>();

  constructor() {
    this.warmLightStamp = makeGlowStamp([255, 232, 152], 24, true);
    this.coolLightStamp = makeGlowStamp([186, 230, 253], 24, true);
    this.pinkLightStamp = makeGlowStamp([255, 192, 224], 24, true);
    this.ornamentStamps = ORNAMENT_HEX.map(makeOrnamentStamp);
    this.snowStamp = makeGlowStamp([232, 242, 255], 16, false);
    this.skyCache = document.createElement('canvas');

    this.buildTree();
    this.buildAtmosphere();
    this.tokenizedLines = PYTHON_CODE_LINES.map(tokenizePython);

    const n = this.points.length;
    for (let b = 0; b < DEPTH_BUCKETS; b++) {
      this.bucketPx.push(new Float32Array(n));
      this.bucketPy.push(new Float32Array(n));
      this.bucketIdx.push(new Int32Array(n));
      this.bucketVis.push(new Float32Array(n));
    }
  }

  private buildAtmosphere() {
    const rng = makeRng(90210);
    this.stars = Array.from({ length: 90 }, () => ({
      x: rng(),
      y: rng() * 0.72,
      size: 0.9 + rng() * 1.4,
      alpha: 0.35 + rng() * 0.6,
      phase: rng() * Math.PI * 2,
    }));
    this.snowflakes = Array.from({ length: 92 }, () => ({
      x: rng(),
      y: rng(),
      speed: 0.032 + rng() * 0.068,
      drift: 0.012 + rng() * 0.025,
      size: 2.0 + rng() * 4.4,
      alpha: 0.3 + rng() * 0.58,
      phase: rng() * Math.PI * 2,
    }));
  }

  private buildTree() {
    const rng = makeRng(25122026);
    const pts: TreePoint[] = [];

    // 1. Circular snowy ground disc under the tree
    for (let i = 0; i < 650; i++) {
      const a = rng() * Math.PI * 2;
      const rad = 1.42 * Math.sqrt(rng());
      const bright = 0.68 + rng() * 0.32;
      const r = Math.round(178 * bright + 40);
      const g = Math.round(202 * bright + 40);
      const b = Math.round(234 * bright + 21);
      pts.push({
        x: Math.cos(a) * rad,
        y: (rng() - 0.5) * 0.022,
        z: Math.sin(a) * rad,
        size: 1.5 + rng() * 1.4,
        alpha: 0.68,
        inicio: 0.12 + (rad / 1.42) * 0.85,
        kind: 'snow',
        phase: rng() * 6.283,
        shades: buildShades(r, g, b),
        colorIdx: 0,
        isCross: rng() < 0.08,
      });
    }

    // 2. Warm wooden trunk
    for (let i = 0; i < 110; i++) {
      const y0 = rng() * 0.36;
      const a = rng() * Math.PI * 2;
      const rr = 0.075 + (0.36 - y0) * 0.11;
      pts.push({
        x: Math.cos(a) * rr,
        y: y0,
        z: Math.sin(a) * rr,
        size: 2.2 + rng() * 1.0,
        alpha: 0.92,
        inicio: 0.5 + y0 * 1.3,
        kind: 'trunk',
        phase: rng() * 6.283,
        shades: buildShades(146, 94, 58),
        colorIdx: 0,
        isCross: false,
      });
    }

    // 3. 22 lush drooping pine bough tiers (emerald/jade/mint + frosty white tips!)
    const pinePalette: [number, number, number][] = [
      [18, 118, 72],
      [26, 148, 92],
      [38, 178, 112],
      [52, 202, 134],
    ];
    const frostShades = buildShades(226, 242, 255);
    const pineShades = pinePalette.map(([r, g, b]) => buildShades(r, g, b));

    const tiers = 22;
    for (let tIdx = 0; tIdx < tiers; tIdx++) {
      const h = tIdx / (tiers - 1);
      const yBase = 0.23 + h * 1.66;
      const branches = Math.round(6 + (1 - h) * 12);
      const maxLen = 1.08 * (1 - h * 0.87) + 0.07;

      for (let b = 0; b < branches; b++) {
        const ang = (b * Math.PI * 2) / branches + tIdx * 0.62 + (rng() - 0.5) * 0.18;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const perpX = -sinA;
        const perpZ = cosA;
        const steps = Math.max(7, Math.round(9 + (1 - h) * 9));
        const lenVar = maxLen * (0.86 + rng() * 0.22);

        for (let s = 0; s < steps; s++) {
          const u = s / (steps - 1);
          const dist = u * lenVar;
          const droop = -0.175 * Math.pow(u, 1.6) * (1 - h * 0.45);
          const spread = (u * 0.16 + 0.015) * (1 - h * 0.38);
          const side = (rng() - 0.5) * 2 * spread;

          const px = cosA * dist + perpX * side;
          const pz = sinA * dist + perpZ * side;
          const py = yBase + droop + (rng() - 0.5) * 0.036;

          const isFrost = u > 0.72 && rng() < 0.46;
          const palIdx = Math.min(3, Math.floor(h * 2.5 + u * 1.6));

          pts.push({
            x: px,
            y: py,
            z: pz,
            size: isFrost ? 2.1 + rng() * 0.9 : 2.1 + rng() * 1.1,
            alpha: isFrost ? 0.92 : 0.86,
            inicio: 0.48 + h * 3.1 + u * 0.26,
            kind: isFrost ? 'frost' : 'pine',
            phase: rng() * 6.283,
            shades: isFrost ? frostShades : pineShades[palIdx],
            colorIdx: 0,
            isCross: isFrost && rng() < 0.32,
          });
        }
      }
    }

    // 4. Four vibrant spiral garlands winding around the tree
    const garlandShades = [
      buildShades(255, 214, 92),  // warm gold
      buildShades(255, 86, 114),  // ruby red
      buildShades(96, 210, 255),  // ice cyan
      buildShades(244, 130, 215), // rose magenta
    ];
    for (let k = 0; k < 4; k++) {
      const count = 130;
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const theta = u * Math.PI * 2 * 4.35 + k * (Math.PI / 2);
        const rad = (1.06 * (1 - u * 0.88) + 0.04) * 1.04;
        const y = 0.22 + u * 1.62 + Math.sin(u * 40) * 0.02;
        pts.push({
          x: Math.cos(theta) * rad,
          y,
          z: Math.sin(theta) * rad,
          size: 3.1 + rng() * 0.9,
          alpha: 0.96,
          inicio: 1.25 + u * 2.85,
          kind: 'garland',
          phase: rng() * 6.283,
          shades: garlandShades[k],
          colorIdx: k,
          isCross: false,
        });
      }
    }

    // 5. Lush glowing ornaments (baubles) around outer boughs (pre-baked stamps!)
    for (let i = 0; i < 40; i++) {
      const u = 0.05 + Math.pow(rng(), 0.92) * 0.82;
      const ang = (i * 2.39996 + rng() * 0.25) % (Math.PI * 2);
      const rad = (1.06 * (1 - u * 0.87) + 0.05) * (0.88 + rng() * 0.14);
      const ox = Math.cos(ang) * rad;
      const oz = Math.sin(ang) * rad;
      const oy = 0.22 + u * 1.62;
      const colorIdx = i % ORNAMENT_HEX.length;
      const [or, og, ob] = hexToRgb(ORNAMENT_HEX[colorIdx]);
      pts.push({
        x: ox,
        y: oy,
        z: oz,
        size: 11.5 + rng() * 4.5,
        alpha: 0.98,
        inicio: 1.55 + u * 2.6,
        kind: 'ornament',
        phase: rng() * 6.283,
        shades: buildShades(or, og, ob),
        colorIdx,
        isCross: false,
      });
    }

    // 6. Warm golden fairy lights twinkling throughout the branches (pre-baked glow stamps!)
    for (let i = 0; i < 145; i++) {
      const u = Math.pow(rng(), 0.88) * 0.96;
      const ang = rng() * Math.PI * 2;
      const rad = (1.05 * (1 - u * 0.88) + 0.05) * (0.45 + rng() * 0.6);
      const pick = rng();
      const colorIdx = pick < 0.68 ? 0 : pick < 0.84 ? 1 : 2;
      pts.push({
        x: Math.cos(ang) * rad,
        y: 0.22 + u * 1.68,
        z: Math.sin(ang) * rad,
        size: 10 + rng() * 6,
        alpha: 0.96,
        inicio: 1.7 + u * 2.5,
        kind: 'light',
        phase: rng() * 6.283,
        shades: buildShades(255, 240, 180),
        colorIdx,
        isCross: false,
      });
    }

    // 7. Six colorful 3D ribbon-wrapped gift boxes around the base (clean crisp grid!)
    const gifts: { box: string; ribbon: string; w: number; h: number; d: number; dist: number; ang: number }[] = [
      { box: '#e11d48', ribbon: '#fde047', w: 0.30, h: 0.22, d: 0.28, dist: 0.78, ang: 0.35 },
      { box: '#2563eb', ribbon: '#e0f2fe', w: 0.26, h: 0.28, d: 0.24, dist: 0.96, ang: 1.38 },
      { box: '#059669', ribbon: '#fbbf24', w: 0.32, h: 0.19, d: 0.26, dist: 0.84, ang: 2.42 },
      { box: '#7c3aed', ribbon: '#f9a8d4', w: 0.24, h: 0.25, d: 0.24, dist: 1.02, ang: 3.45 },
      { box: '#ea580c', ribbon: '#fef08a', w: 0.29, h: 0.21, d: 0.25, dist: 0.80, ang: 4.48 },
      { box: '#0891b2', ribbon: '#f8fafc', w: 0.25, h: 0.24, d: 0.23, dist: 0.98, ang: 5.45 },
    ];

    gifts.forEach((g, gi) => {
      const cx = Math.cos(g.ang) * g.dist;
      const cz = Math.sin(g.ang) * g.dist;
      const rot = g.ang + 0.4;
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      const boxShades = buildShades(...hexToRgb(g.box));
      const ribShades = buildShades(...hexToRgb(g.ribbon));
      const inicio = 1.6 + gi * 0.22;

      const pushLocal = (lx: number, ly: number, lz: number, isRibbon: boolean) => {
        const wx = cx + lx * cr - lz * sr;
        const wz = cz + lx * sr + lz * cr;
        pts.push({
          x: wx,
          y: ly,
          z: wz,
          size: isRibbon ? 3.2 : 2.9,
          alpha: isRibbon ? 0.98 : 0.92,
          inicio,
          kind: isRibbon ? 'ribbon' : 'gift',
          phase: 0,
          shades: isRibbon ? ribShades : boxShades,
          colorIdx: 0,
          isCross: false,
        });
      };

      const hw = g.w / 2;
      const hd = g.d / 2;
      const nx = 5;
      const ny = 4;
      for (let ix = 0; ix <= nx; ix++) {
        for (let iy = 0; iy <= ny; iy++) {
          const u = -hw + (ix / nx) * g.w;
          const v = (iy / ny) * g.h;
          const rib = Math.abs(u) < g.w * 0.16;
          pushLocal(u, v, hd, rib);
          pushLocal(u, v, -hd, rib);
        }
      }
      for (let iz = 0; iz <= nx; iz++) {
        for (let iy = 0; iy <= ny; iy++) {
          const u = -hd + (iz / nx) * g.d;
          const v = (iy / ny) * g.h;
          const rib = Math.abs(u) < g.d * 0.16;
          pushLocal(hw, v, u, rib);
          pushLocal(-hw, v, u, rib);
        }
      }
      for (let ix = 0; ix <= nx; ix++) {
        for (let iz = 0; iz <= nx; iz++) {
          const ux = -hw + (ix / nx) * g.w;
          const uz = -hd + (iz / nx) * g.d;
          const rib = Math.abs(ux) < g.w * 0.16 || Math.abs(uz) < g.d * 0.16;
          pushLocal(ux, g.h, uz, rib);
        }
      }
      for (let s = 0; s < 18; s++) {
        const a = (s / 18) * Math.PI * 2;
        const loopX = Math.sin(a) * g.w * 0.34;
        const loopY = g.h + Math.abs(Math.sin(a * 2)) * 0.068;
        const loopZ = Math.sin(a) * Math.cos(a) * g.d * 0.24;
        pushLocal(loopX, loopY, loopZ, true);
      }
    });

    this.points = pts;
  }

  private ensureSkyCache(
    width: number,
    height: number,
    scaleRef: number,
    isPortrait: boolean,
    treeCx: number,
    treeCy: number,
    treeScale: number
  ) {
    const key = `${width}x${height}_${Math.round(treeCx)}_${Math.round(treeCy)}_${Math.round(treeScale)}`;
    if (this.skyCacheKey === key) return;

    this.skyCache.width = width;
    this.skyCache.height = height;
    const sCtx = this.skyCache.getContext('2d')!;

    // Deep midnight sky gradient
    const sky = sCtx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#02050e');
    sky.addColorStop(0.42, '#071226');
    sky.addColorStop(0.78, '#0c1c36');
    sky.addColorStop(1, '#050b16');
    sCtx.fillStyle = sky;
    sCtx.fillRect(0, 0, width, height);

    // Glowing winter moon
    const moonX = isPortrait ? width * 0.80 : width * 0.11;
    const moonY = isPortrait ? height * 0.11 : height * 0.15;
    const moonR = (isPortrait ? 34 : 38) * scaleRef;

    const moonHalo = sCtx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 3.8);
    moonHalo.addColorStop(0, 'rgba(219, 234, 254, 0.34)');
    moonHalo.addColorStop(0.35, 'rgba(147, 197, 253, 0.11)');
    moonHalo.addColorStop(1, 'rgba(15, 23, 42, 0)');
    sCtx.fillStyle = moonHalo;
    sCtx.beginPath();
    sCtx.arc(moonX, moonY, moonR * 3.8, 0, Math.PI * 2);
    sCtx.fill();

    const moonDisc = sCtx.createRadialGradient(
      moonX - moonR * 0.24, moonY - moonR * 0.22, moonR * 0.1,
      moonX, moonY, moonR
    );
    moonDisc.addColorStop(0, '#ffffff');
    moonDisc.addColorStop(0.7, '#dbeafe');
    moonDisc.addColorStop(1, '#93c5fd');
    sCtx.fillStyle = moonDisc;
    sCtx.beginPath();
    sCtx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    sCtx.fill();

    // Soft ambient emerald nebula behind tree
    const treeAura = sCtx.createRadialGradient(
      treeCx, treeCy + treeScale * 0.04, 10,
      treeCx, treeCy + treeScale * 0.04, treeScale * 0.72
    );
    treeAura.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
    treeAura.addColorStop(0.5, 'rgba(14, 116, 144, 0.07)');
    treeAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sCtx.fillStyle = treeAura;
    sCtx.beginPath();
    sCtx.arc(treeCx, treeCy + treeScale * 0.04, treeScale * 0.72, 0, Math.PI * 2);
    sCtx.fill();

    this.skyCacheKey = key;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    project: StudioProject,
    currentTime: number,
    _isPreview: boolean
  ) {
    const scaleRef = Math.min(width, height) / 720;
    const t = currentTime * Math.max(0.4, project.motion.sceneSpeed);
    const isPortrait = height > width;

    const treeCx = isPortrait
      ? width * (0.5 + project.image.offsetX / 100)
      : width * (0.255 + project.image.offsetX / 100);
    const treeCy = isPortrait
      ? height * (0.41 + project.image.offsetY / 100)
      : height * (0.55 + project.image.offsetY / 100);
    const treeScale = (isPortrait ? height * 0.52 : height * 0.92) * project.image.zoom;

    // 1. Cached midnight sky + glowing moon + tree nebula (single fast blit!)
    this.ensureSkyCache(width, height, scaleRef, isPortrait, treeCx, treeCy, treeScale);
    ctx.drawImage(this.skyCache, 0, 0);

    // 2. Twinkling background stars (single fillStyle, fast fillRect)
    ctx.fillStyle = '#e2ecff';
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i];
      const twinkle = 0.45 + 0.55 * (Math.sin(t * 2.1 + st.phase) * 0.5 + 0.5);
      ctx.globalAlpha = st.alpha * twinkle;
      const sz = st.size * scaleRef;
      ctx.fillRect(st.x * width, st.y * height, sz, sz);
    }
    ctx.globalAlpha = 1;

    // 3. O(N) zero-allocation 3D projection into 8 depth buckets (NO .slice(), NO .sort()!)
    const yaw = t * 0.24;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const tilt = 0.16;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const focal = 1.92;
    const camDist = 4.65;
    const minDepth = -1.6;
    const invDepthSpan = DEPTH_BUCKETS / 3.2;

    this.bucketLen.fill(0);
    const pts = this.points;
    const totalPts = pts.length;

    for (let i = 0; i < totalPts; i++) {
      const p = pts[i];
      const age = currentTime - p.inicio;
      if (age <= 0) continue;
      const vis = age >= 0.55 ? 1 : age / 0.55;
      const lift = vis < 1 ? (1 - vis) * 0.08 : 0;

      const rx = p.x * cosY + p.z * sinY;
      const rz = -p.x * sinY + p.z * cosY;
      const pyLocal = p.y - 0.90 - lift;
      const ry = pyLocal * cosT - rz * sinT;
      const pz = pyLocal * sinT + rz * cosT;

      const persp = focal / (camDist + pz);
      let b = ((pz - minDepth) * invDepthSpan) | 0;
      if (b < 0) b = 0;
      else if (b >= DEPTH_BUCKETS) b = DEPTH_BUCKETS - 1;

      const pos = this.bucketLen[b]++;
      this.bucketPx[b][pos] = treeCx + rx * treeScale * persp;
      this.bucketPy[b][pos] = treeCy - ry * treeScale * persp;
      this.bucketIdx[b][pos] = i;
      this.bucketVis[b][pos] = vis;
    }

    // 4. Render back-to-front with ZERO fillText, ZERO arc(), ZERO string allocations!
    let lastFill = '';
    let lastAlphaBucket = -1;

    for (let b = DEPTH_BUCKETS - 1; b >= 0; b--) {
      const count = this.bucketLen[b];
      if (count === 0) continue;
      const bpx = this.bucketPx[b];
      const bpy = this.bucketPy[b];
      const bidx = this.bucketIdx[b];
      const bvis = this.bucketVis[b];
      const shadeIdx = Math.min(SHADE_STEPS - 1, Math.floor(((DEPTH_BUCKETS - 1 - b) / DEPTH_BUCKETS) * SHADE_STEPS));
      const depthScale = (0.74 + (DEPTH_BUCKETS - 1 - b) * 0.055) * scaleRef;

      for (let j = 0; j < count; j++) {
        const p = pts[bidx[j]];
        const px = bpx[j];
        const py = bpy[j];
        const vis = bvis[j];

        if (p.kind === 'light') {
          const tw = 0.5 + 0.5 * (Math.sin(t * 4.0 + p.phase) * 0.5 + 0.5);
          const a = Math.min(1, p.alpha * vis * (0.55 + 0.45 * tw));
          const aBucket = (a * 10) | 0;
          if (aBucket !== lastAlphaBucket) {
            ctx.globalAlpha = aBucket * 0.1;
            lastAlphaBucket = aBucket;
          }
          const stamp = p.colorIdx === 0 ? this.warmLightStamp : p.colorIdx === 1 ? this.coolLightStamp : this.pinkLightStamp;
          const sz = p.size * depthScale;
          ctx.drawImage(stamp, px - sz * 0.5, py - sz * 0.5, sz, sz);
          continue;
        }

        if (p.kind === 'ornament') {
          const aBucket = (vis * 10) | 0;
          if (aBucket !== lastAlphaBucket) {
            ctx.globalAlpha = aBucket * 0.1;
            lastAlphaBucket = aBucket;
          }
          const sz = p.size * depthScale;
          ctx.drawImage(this.ornamentStamps[p.colorIdx], px - sz * 0.5, py - sz * 0.5, sz, sz);
          continue;
        }

        const fill = p.shades[shadeIdx];
        if (fill !== lastFill) {
          ctx.fillStyle = fill;
          lastFill = fill;
        }
        const aBucket = ((p.alpha * vis) * 10) | 0;
        if (aBucket !== lastAlphaBucket) {
          ctx.globalAlpha = aBucket * 0.1;
          lastAlphaBucket = aBucket;
        }

        const sz = p.size * depthScale;
        const hs = sz * 0.5;
        ctx.fillRect(px - hs, py - hs, sz, sz);
        if (p.isCross) {
          ctx.fillRect(px - sz * 0.95, py - sz * 0.22, sz * 1.9, sz * 0.44);
          ctx.fillRect(px - sz * 0.22, py - sz * 0.95, sz * 0.44, sz * 1.9);
        }
      }
    }
    ctx.globalAlpha = 1;

    // 5. Radiant Golden 5-Pointed Apex Star
    if (currentTime > 3.45) {
      const starAge = currentTime - 3.45;
      const starPop = Math.min(1, starAge / 0.85);
      const easePop = 1 - Math.pow(1 - starPop, 3);
      const apexLocalY = 1.94 - 0.90;
      const ry = apexLocalY * cosT;
      const pz = apexLocalY * sinT;
      const persp = focal / Math.max(0.8, camDist + pz);
      const sx = treeCx;
      const sy = treeCy - ry * treeScale * persp;
      const pulse = 0.92 + 0.08 * Math.sin(t * 3.6);
      const outerR = Math.max(12, treeScale * 0.082 * easePop * pulse);

      ctx.save();
      const sg = ctx.createRadialGradient(sx, sy, outerR * 0.1, sx, sy, outerR * 3.4);
      sg.addColorStop(0, 'rgba(255, 250, 210, 0.95)');
      sg.addColorStop(0.28, 'rgba(253, 224, 71, 0.55)');
      sg.addColorStop(0.62, 'rgba(250, 204, 21, 0.14)');
      sg.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx - outerR * 3.4, sy - outerR * 3.4, outerR * 6.8, outerR * 6.8);

      ctx.fillStyle = 'rgba(255, 251, 220, 0.65)';
      const rayThick = Math.max(1.2, 2.0 * scaleRef);
      ctx.fillRect(sx - outerR * 2.1, sy - rayThick * 0.5, outerR * 4.2, rayThick);
      ctx.fillRect(sx - rayThick * 0.5, sy - outerR * 1.8, rayThick, outerR * 3.6);

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? outerR : outerR * 0.42;
        const vx = sx + Math.cos(ang) * rad;
        const vy = sy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = (i % 2 === 0 ? outerR : outerR * 0.42) * 0.56;
        const vx = sx + Math.cos(ang) * rad;
        const vy = sy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 6. Soft drifting falling snowflakes via pre-baked sprite stamp (zero arc() calls!)
    for (let i = 0; i < this.snowflakes.length; i++) {
      const f = this.snowflakes[i];
      const fx = ((f.x + Math.sin(t * 0.72 + f.phase) * f.drift) % 1 + 1) % 1 * width;
      const fy = ((f.y + t * f.speed) % 1 + 1) % 1 * height;
      const sz = f.size * scaleRef * 1.9;
      ctx.globalAlpha = f.alpha;
      ctx.drawImage(this.snowStamp, fx - sz * 0.5, fy - sz * 0.5, sz, sz);
    }
    ctx.globalAlpha = 1;

    // 7. Slowly scrolling syntax-highlighted Python code panel (zero measureText in loop!)
    if (project.codePanel !== false) {
      this.drawScrollingCodePanel(ctx, width, height, project, currentTime, scaleRef, isPortrait);
    }
  }

  private drawScrollingCodePanel(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    project: StudioProject,
    currentTime: number,
    scaleRef: number,
    isPortrait: boolean
  ) {
    const px = isPortrait ? Math.round(w * 0.03) : Math.round(w * 0.505);
    const py = isPortrait ? Math.round(h * 0.71) : Math.round(h * 0.50);
    const pw = isPortrait ? Math.round(w * 0.94) : Math.round(w * 0.465);
    const ph = isPortrait ? Math.round(h * 0.265) : Math.round(h * 0.455);
    const radius = Math.round(10 * scaleRef);
    const headerH = Math.round(28 * scaleRef);

    ctx.save();

    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, radius);
    ctx.fillStyle = 'rgba(7, 12, 22, 0.82)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, 1.2 * scaleRef);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.stroke();
    ctx.clip();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(px, py, pw, headerH);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.fillRect(px, py + headerH, pw, 1);

    const headerFont = Math.max(10, Math.round(12 * scaleRef));
    ctx.font = `500 ${headerFont}px "IBM Plex Mono", "JetBrains Mono", monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('CayThong_Noel.py', px + Math.round(14 * scaleRef), py + headerH / 2);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('running · 60 fps', px + pw - Math.round(14 * scaleRef), py + headerH / 2);
    ctx.fillStyle = '#4ade80';
    const dotR = Math.max(2.6, 3.2 * scaleRef);
    const dotX = px + pw - Math.round(14 * scaleRef) - headerFont * 10.6;
    ctx.beginPath();
    ctx.arc(dotX, py + headerH / 2, dotR, 0, Math.PI * 2);
    ctx.fill();

    const bodyX = px + Math.round(10 * scaleRef);
    const bodyY = py + headerH + Math.round(6 * scaleRef);
    const bodyW = pw - Math.round(20 * scaleRef);
    const bodyH = ph - headerH - Math.round(12 * scaleRef);

    ctx.beginPath();
    ctx.rect(px + 2, py + headerH + 1, pw - 4, ph - headerH - 4);
    ctx.clip();

    const codeFontPx = Math.max(9.5, (isPortrait ? 10.8 : 12.2) * scaleRef);
    const fontKey = `${codeFontPx.toFixed(1)}`;
    ctx.font = `500 ${fontKey}px "IBM Plex Mono", "JetBrains Mono", monospace`;
    let charW = this.charWidthCache.get(fontKey);
    if (!charW) {
      charW = ctx.measureText('M').width;
      this.charWidthCache.set(fontKey, charW);
    }

    const lineH = codeFontPx * 1.56;
    const visibleLines = bodyH / lineH;
    const totalLines = this.tokenizedLines.length;
    const maxScroll = Math.max(0, totalLines - visibleLines + 2);
    const dur = Math.max(10, project.duration);
    const scrollProgress = Math.max(0, Math.min(1, currentTime / dur));
    const scrollLine = scrollProgress * maxScroll;

    const firstIdx = Math.max(0, Math.floor(scrollLine) - 1);
    const lastIdx = Math.min(totalLines - 1, Math.ceil(scrollLine + visibleLines) + 1);
    const gutterW = Math.round(30 * scaleRef);
    const maxCols = Math.floor((bodyW - gutterW) / charW) + 2;

    ctx.textBaseline = 'middle';

    for (let i = firstIdx; i <= lastIdx; i++) {
      const ly = bodyY + (i - scrollLine + 0.5) * lineH;
      const edgeFadeTop = Math.max(0, Math.min(1, (ly - bodyY) / (lineH * 1.1)));
      const edgeFadeBot = Math.max(0, Math.min(1, (bodyY + bodyH - ly) / (lineH * 1.1)));
      const rowAlpha = Math.min(edgeFadeTop, edgeFadeBot);
      if (rowAlpha <= 0.05) continue;

      ctx.globalAlpha = rowAlpha * 0.55;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#64748b';
      ctx.fillText(String(i + 1), bodyX + gutterW - Math.round(8 * scaleRef), ly);

      ctx.globalAlpha = rowAlpha * 0.96;
      ctx.textAlign = 'left';
      let col = 0;
      const tokens = this.tokenizedLines[i];
      for (let ti = 0; ti < tokens.length; ti++) {
        const tok = tokens[ti];
        if (tok.len > 0 && tok.text.trim().length > 0) {
          ctx.fillStyle = tok.color;
          ctx.fillText(tok.text, bodyX + gutterW + col * charW, ly);
        }
        col += tok.len;
        if (col > maxCols) break;
      }
    }

    ctx.restore();
  }
}
