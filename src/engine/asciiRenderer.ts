import type { LyricLine, StudioProject } from '../types/studio';
import { ChristmasTreeScene } from './christmasTreeScene';
import { drawProceduralScene } from './proceduralScenes';

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  rot: number;
  rotSpd: number;
  alpha: number;
}

export class AsciiStudioEngine {
  private offscreen: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;
  private sampleCanvas: HTMLCanvasElement;
  private sampleCtx: CanvasRenderingContext2D;
  private asciiLayer: HTMLCanvasElement;
  private asciiCtx: CanvasRenderingContext2D;
  private glowLayer: HTMLCanvasElement;
  private glowCtx: CanvasRenderingContext2D;
  private lyricLayer: HTMLCanvasElement;
  private lyricCtx: CanvasRenderingContext2D;
  private lyricSampleCanvas: HTMLCanvasElement;
  private lyricSampleCtx: CanvasRenderingContext2D;
  private scanPatternCanvas: HTMLCanvasElement;
  private scanPattern: CanvasPattern | null = null;

  private particles: AmbientParticle[] = [];
  private customImg: HTMLImageElement | null = null;
  private customImgUrl: string | null = null;

  // Cache pre-filtered static uploaded image so we don't recompute CSS filters every frame
  private filteredCache: HTMLCanvasElement;
  private filteredCtx: CanvasRenderingContext2D;
  private filteredCacheKey = '';

  // Preloaded B-roll image & filtered-frame caches for zero-flicker lyric-synced cuts
  private brollImages = new Map<string, HTMLImageElement>();
  private brollFiltered = new Map<string, { key: string; canvas: HTMLCanvasElement }>();
  private sortedLinesCacheRef: LyricLine[] | null = null;
  private sortedLinesCache: LyricLine[] = [];

  // Cached feathered body/wing split canvases for smooth wing-flapping sprite animation
  private wingCacheKey = '';
  private wingBodyCanvas: HTMLCanvasElement;
  private wingLeftCanvas: HTMLCanvasElement;
  private wingRightCanvas: HTMLCanvasElement;
  private wingComposeCanvas: HTMLCanvasElement;
  private wingComposeCtx: CanvasRenderingContext2D;
  private christmasTreeScene = new ChristmasTreeScene();

  constructor() {
    this.offscreen = document.createElement('canvas');
    this.offCtx = this.offscreen.getContext('2d', { willReadFrequently: true })!;
    this.sampleCanvas = document.createElement('canvas');
    this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true })!;
    this.asciiLayer = document.createElement('canvas');
    this.asciiCtx = this.asciiLayer.getContext('2d')!;
    this.glowLayer = document.createElement('canvas');
    this.glowCtx = this.glowLayer.getContext('2d')!;
    this.lyricLayer = document.createElement('canvas');
    this.lyricCtx = this.lyricLayer.getContext('2d')!;
    this.lyricSampleCanvas = document.createElement('canvas');
    this.lyricSampleCtx = this.lyricSampleCanvas.getContext('2d', { willReadFrequently: true })!;
    this.filteredCache = document.createElement('canvas');
    this.filteredCtx = this.filteredCache.getContext('2d')!;

    this.scanPatternCanvas = document.createElement('canvas');
    this.scanPatternCanvas.width = 4;
    this.scanPatternCanvas.height = 3;
    const spCtx = this.scanPatternCanvas.getContext('2d')!;
    spCtx.fillStyle = '#000000';
    spCtx.fillRect(0, 0, 4, 1);

    this.wingBodyCanvas = document.createElement('canvas');
    this.wingLeftCanvas = document.createElement('canvas');
    this.wingRightCanvas = document.createElement('canvas');
    this.wingComposeCanvas = document.createElement('canvas');
    this.wingComposeCtx = this.wingComposeCanvas.getContext('2d')!;

    this.seedParticles(120);
  }

  private seedParticles(count: number) {
    this.particles = Array.from({ length: count }, (_, i) => {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = s1 - Math.floor(s1);
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const r2 = s2 - Math.floor(s2);
      const s3 = Math.sin(i * 39.425) * 43758.5453;
      const r3 = s3 - Math.floor(s3);
      return {
        x: r1,
        y: r2,
        vx: (r3 - 0.5) * 0.04,
        vy: 0.03 + r3 * 0.07,
        size: 0.55 + r1 * 1.15,
        phase: r2 * Math.PI * 2,
        rot: r3 * Math.PI * 2,
        rotSpd: (r1 - 0.5) * 2.2,
        alpha: 0.35 + r2 * 0.65,
      };
    });
  }

  public setCustomImage(url: string | null) {
    if (url === this.customImgUrl) return;
    this.customImgUrl = url;
    this.filteredCacheKey = '';
    if (!url) {
      this.customImg = null;
      return;
    }
    const img = new Image();
    if (/^https?:\/\//i.test(url)) {
      try {
        if (new URL(url).origin !== window.location.origin) {
          img.crossOrigin = 'anonymous';
        }
      } catch {
        // Ignore malformed URLs
      }
    }
    img.onload = () => {
      this.customImg = img;
      this.filteredCacheKey = '';
    };
    img.src = url;
  }

  public preloadImages(urls: (string | undefined | null)[]) {
    for (const url of urls) {
      if (!url || this.brollImages.has(url)) continue;
      const img = new Image();
      if (/^https?:\/\//i.test(url)) {
        try {
          if (new URL(url).origin !== window.location.origin) {
            img.crossOrigin = 'anonymous';
          }
        } catch {
          // Ignore malformed URLs
        }
      }
      img.onload = () => {
        this.brollFiltered.delete(url);
      };
      img.src = url;
      this.brollImages.set(url, img);
    }
  }

  private getFilteredBRoll(
    url: string,
    img: HTMLImageElement,
    offW: number,
    offH: number,
    filterStr: string
  ): HTMLCanvasElement {
    const key = `${offW}x${offH}_${filterStr}`;
    const existing = this.brollFiltered.get(url);
    if (existing && existing.key === key) return existing.canvas;

    const c = existing?.canvas ?? document.createElement('canvas');
    c.width = offW;
    c.height = offH;
    const fCtx = c.getContext('2d')!;
    fCtx.save();
    fCtx.clearRect(0, 0, offW, offH);
    fCtx.filter = filterStr;
    const ir = img.width / img.height;
    const cr = offW / offH;
    // Use cover for matching wide shots, contain for mismatched portraits so faces/wings never crop
    const useCover = Math.abs(ir - cr) < 0.45;
    let dw = offW;
    let dh = offH;
    if (useCover ? ir > cr : ir < cr) {
      dh = offH;
      dw = dh * ir;
    } else {
      dw = offW;
      dh = dw / ir;
    }
    fCtx.drawImage(img, (offW - dw) / 2, (offH - dh) / 2, dw, dh);
    fCtx.restore();
    this.brollFiltered.set(url, { key, canvas: c });
    return c;
  }

  private drawBRollShot(
    targetCtx: CanvasRenderingContext2D,
    offW: number,
    offH: number,
    url: string,
    progress: number, // 0..1 within line
    effect: LyricLine['effect'],
    alpha: number,
    baseZoom: number,
    tx: number,
    ty: number,
    flipX: boolean,
    flipY: boolean,
    filterStr: string,
    beat: number,
    t: number
  ): boolean {
    if (!this.brollImages.has(url)) {
      this.preloadImages([url]);
      return false;
    }
    const img = this.brollImages.get(url);
    if (!img || !img.complete || img.naturalWidth === 0) return false;

    const filtered = this.getFilteredBRoll(url, img, offW, offH, filterStr);
    const p = Math.max(0, Math.min(1, progress));
    const easeP = p * p * (3 - 2 * p);

    let sZoom = 1.04;
    let sTx = 0;
    let sTy = 0;
    let sRot = 0;
    switch (effect ?? 'zoom-in') {
      case 'zoom-in':
        sZoom = 1.02 + easeP * 0.14 + beat * 0.04;
        break;
      case 'zoom-out':
        sZoom = 1.18 - easeP * 0.14 + beat * 0.04;
        break;
      case 'pan-left':
        sZoom = 1.1 + beat * 0.03;
        sTx = (0.5 - easeP) * offW * 0.08;
        break;
      case 'pan-right':
        sZoom = 1.1 + beat * 0.03;
        sTx = (easeP - 0.5) * offW * 0.08;
        break;
      case 'float':
        sZoom = 1.05 + Math.sin(t * 1.4) * 0.025 + beat * 0.04;
        sTy = Math.sin(t * 1.2) * offH * 0.02;
        sRot = Math.sin(t * 0.9) * 0.018;
        break;
    }

    targetCtx.save();
    targetCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
    targetCtx.translate(offW / 2 + tx + sTx, offH / 2 + ty + sTy);
    targetCtx.rotate(sRot);
    targetCtx.scale((flipX ? -1 : 1) * baseZoom * sZoom, (flipY ? -1 : 1) * baseZoom * sZoom);
    targetCtx.translate(-offW / 2, -offH / 2);
    targetCtx.drawImage(filtered, 0, 0);
    targetCtx.restore();
    return true;
  }

  private ensureWingLayers(
    spriteUrl: string,
    img: HTMLImageElement,
    filterStr: string,
    isPreview: boolean
  ): boolean {
    const maxDim = isPreview ? 480 : 900;
    const key = `${spriteUrl}_${filterStr}_${maxDim}`;
    if (this.wingCacheKey === key && this.wingBodyCanvas.width > 0) return true;

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (natW <= 0 || natH <= 0) return false;

    const cap = Math.min(1, maxDim / Math.max(natW, natH));
    const sw = Math.max(128, Math.round(natW * cap));
    const sh = Math.max(128, Math.round(natH * cap));

    const buildMask = (pts: [number, number][]): HTMLCanvasElement => {
      const m = document.createElement('canvas');
      m.width = sw;
      m.height = sh;
      const mCtx = m.getContext('2d')!;
      mCtx.clearRect(0, 0, sw, sh);
      mCtx.filter = `blur(${Math.max(4, Math.round(sw * 0.011))}px)`;
      mCtx.fillStyle = '#ffffff';
      mCtx.beginPath();
      pts.forEach(([px, py], idx) => {
        if (idx === 0) mCtx.moveTo(px * sw, py * sh);
        else mCtx.lineTo(px * sw, py * sh);
      });
      mCtx.closePath();
      mCtx.fill();
      return m;
    };

    // Surgical feathered wing masks matching the falling angel engraving shoulders
    const leftMask = buildMask([
      [0.0, 0.0],
      [0.34, 0.0],
      [0.34, 0.34],
      [0.41, 0.50],
      [0.46, 0.60],
      [0.49, 0.68],
      [0.38, 0.65],
      [0.27, 0.57],
      [0.14, 0.53],
      [0.0, 0.50],
    ]);
    const rightMask = buildMask([
      [0.67, 0.14],
      [1.0, 0.14],
      [1.0, 0.72],
      [0.60, 0.72],
      [0.64, 0.60],
      [0.71, 0.52],
      [0.74, 0.40],
      [0.67, 0.24],
    ]);

    const bakeLayer = (target: HTMLCanvasElement, mode: 'left' | 'right' | 'body') => {
      target.width = sw;
      target.height = sh;
      const lCtx = target.getContext('2d')!;
      lCtx.clearRect(0, 0, sw, sh);
      lCtx.save();
      lCtx.filter = filterStr;
      lCtx.drawImage(img, 0, 0, sw, sh);
      lCtx.restore();

      if (mode === 'left') {
        lCtx.globalCompositeOperation = 'destination-in';
        lCtx.drawImage(leftMask, 0, 0);
      } else if (mode === 'right') {
        lCtx.globalCompositeOperation = 'destination-in';
        lCtx.drawImage(rightMask, 0, 0);
      } else {
        lCtx.globalCompositeOperation = 'destination-out';
        lCtx.drawImage(leftMask, 0, 0);
        lCtx.drawImage(rightMask, 0, 0);
      }
      lCtx.globalCompositeOperation = 'source-over';
    };

    bakeLayer(this.wingLeftCanvas, 'left');
    bakeLayer(this.wingRightCanvas, 'right');
    bakeLayer(this.wingBodyCanvas, 'body');
    this.wingComposeCanvas.width = sw;
    this.wingComposeCanvas.height = sh;
    this.wingCacheKey = key;
    return true;
  }

  private drawFlappingAngelScene(
    targetCtx: CanvasRenderingContext2D,
    offW: number,
    offH: number,
    bgUrl: string,
    spriteUrl: string,
    project: StudioProject,
    filterStr: string,
    beat: number,
    t: number,
    isPreview: boolean
  ): {
    ax: number;
    ay: number;
    size: number;
    rot: number;
    flipX: boolean;
    flipY: boolean;
  } | null {
    this.preloadImages([bgUrl, spriteUrl]);
    const bgImg = this.brollImages.get(bgUrl);
    const spImg = this.brollImages.get(spriteUrl);
    if (!bgImg || !bgImg.complete || bgImg.naturalWidth === 0) return null;
    if (!spImg || !spImg.complete || spImg.naturalWidth === 0) return null;

    // 1. Extended widescreen cloud/sky background toned low so pure ASCII clouds stay subtle & moody beneath the bright angel
    const bgFiltered = this.getFilteredBRoll(bgUrl, bgImg, offW, offH, 'brightness(0.58) contrast(1.22) saturate(0.2)');
    const bgZoom = 1.03 + Math.sin(t * 0.12) * 0.01;
    const bgDx = Math.sin(t * 0.07) * offW * 0.01;
    const bgDy = Math.cos(t * 0.09) * offH * 0.005;
    targetCtx.save();
    targetCtx.translate(offW / 2 + bgDx, offH / 2 + bgDy);
    targetCtx.scale(bgZoom, bgZoom);
    targetCtx.translate(-offW / 2, -offH / 2);
    targetCtx.drawImage(bgFiltered, 0, 0);
    targetCtx.restore();

    // 2. Compose gentle wing-flapping angel cleanly in local sprite space (NO audio shake unless user toggles audioReactive!)
    if (!this.ensureWingLayers(spriteUrl, spImg, filterStr, isPreview)) return null;
    const sw = this.wingComposeCanvas.width;
    const sh = this.wingComposeCanvas.height;
    const cCtx = this.wingComposeCtx;
    cCtx.clearRect(0, 0, sw, sh);

    // Pure calm slow wingbeat (~5.8s cycle, gentle ±3.8° sweep, zero beat jitter)
    const flap = Math.sin(t * 1.08);
    const flapLag = Math.sin(t * 1.08 - 0.3);
    const wingAngle = flap * 0.068;
    const wingScaleX = 1 + flapLag * 0.032;
    const wingScaleY = 1 - flap * 0.018;

    cCtx.save();
    cCtx.globalCompositeOperation = 'lighter';

    // Body core (center)
    cCtx.drawImage(this.wingBodyCanvas, 0, 0);

    // Left wing pivoting at left shoulder blade
    const lx = sw * 0.465;
    const ly = sh * 0.635;
    cCtx.save();
    cCtx.translate(lx, ly);
    cCtx.rotate(-wingAngle);
    cCtx.scale(wingScaleX, wingScaleY);
    cCtx.translate(-lx, -ly);
    cCtx.drawImage(this.wingLeftCanvas, 0, 0);
    cCtx.restore();

    // Right wing pivoting at right shoulder blade
    const rx = sw * 0.64;
    const ry = sh * 0.635;
    cCtx.save();
    cCtx.translate(rx, ry);
    cCtx.rotate(wingAngle);
    cCtx.scale(wingScaleX, wingScaleY);
    cCtx.translate(-rx, -ry);
    cCtx.drawImage(this.wingRightCanvas, 0, 0);
    cCtx.restore();

    cCtx.restore();

    // 3. Draw falling angel onto left side of extended sky (screen blend removes pure black; converted strictly to ASCII!)
    const normBobY = Math.sin(t * 0.68) * 0.01 + flap * 0.005;
    const normBobX = Math.cos(t * 0.42) * 0.004;
    const bodyRot = Math.sin(t * 0.5) * 0.012 + flap * 0.006;
    const beatScale = project.motion.audioReactive ? beat * 0.012 : 0;
    const sizeFactor = 0.98 * project.image.zoom * (1 + project.motion.breathStrength * Math.sin(t * 0.85) * 0.008 + beatScale);
    const drawSize = offH * sizeFactor;
    const normX = 0.5 + project.image.offsetX / 100 + normBobX;
    const normY = 0.44 + project.image.offsetY / 100 + normBobY;

    const params = {
      ax: normX,
      ay: normY,
      size: sizeFactor,
      rot: bodyRot,
      flipX: project.image.flipX,
      flipY: project.image.flipY,
    };

    targetCtx.save();
    targetCtx.globalCompositeOperation = 'screen';
    targetCtx.translate(offW * normX, offH * normY);
    targetCtx.rotate(bodyRot);
    targetCtx.scale(project.image.flipX ? -1 : 1, project.image.flipY ? -1 : 1);
    targetCtx.drawImage(this.wingComposeCanvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    targetCtx.restore();

    return params;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    project: StudioProject,
    currentTime: number,
    audioEnergy: number, // 0..1
    isPreview = false
  ) {
    const scaleRef = Math.min(width, height) / 720;
    const t = currentTime * project.motion.sceneSpeed;
    const beat = project.motion.audioReactive ? audioEnergy : 0;

    // Intro / Outro lifecycle progress (0..1)
    let intro = 1;
    if (project.motion.introEnabled && project.motion.introDuration > 0.05) {
      intro = Math.min(1, Math.max(0, currentTime / project.motion.introDuration));
    }
    let outro = 0;
    if (project.motion.outroEnabled && project.motion.outroDuration > 0.05) {
      const rem = project.duration - currentTime;
      outro = rem < project.motion.outroDuration
        ? Math.min(1, Math.max(0, 1 - rem / project.motion.outroDuration))
        : 0;
    }

    // 1. Base background
    ctx.save();
    ctx.fillStyle = project.image.bgColor;
    ctx.fillRect(0, 0, width, height);

    // Direct razor-sharp full-color 3D particle Christmas tree + scrolling Python code panel
    if (project.sourceMode === 'preset' && project.presetId === 'christmas-tree') {
      this.christmasTreeScene.render(ctx, width, height, project, currentTime, isPreview);

      if (project.image.vignette > 0.01) {
        const vig = ctx.createRadialGradient(
          width / 2, height / 2, Math.min(width, height) * 0.36,
          width / 2, height / 2, Math.max(width, height) * 0.78
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, `rgba(0,0,0,${(project.image.vignette * 0.75).toFixed(2)})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, width, height);
      }

      if (project.lyrics.enabled) {
        this.drawLyrics(ctx, width, height, project, currentTime, scaleRef, isPreview);
      }

      // Universal Cinematic Fade-In from Pure Black
      const blackFadeDur = project.motion.introEnabled
        ? Math.max(0.8, Math.min(2.0, project.motion.introDuration * 0.75))
        : 0.8;
      if (currentTime < blackFadeDur) {
        const p = Math.max(0, Math.min(1, currentTime / blackFadeDur));
        const blackAlpha = Math.pow(1 - p, 2.0);
        if (blackAlpha > 0.005) {
          ctx.fillStyle = `rgba(0,0,0,${blackAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
        }
      }
      if (outro > 0.005) {
        ctx.fillStyle = `rgba(0,0,0,${Math.pow(outro, 1.8).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }

      ctx.restore();
      return;
    }

    // 2. Render source image or procedural scene to offscreen canvas (crisper on export!)
    const offW = isPreview
      ? Math.min(420, width)
      : project.image.bgOpacity > 0.05
        ? Math.min(1280, width)
        : Math.min(720, width);
    const offH = Math.round((offW * height) / width);
    if (this.offscreen.width !== offW || this.offscreen.height !== offH) {
      this.offscreen.width = offW;
      this.offscreen.height = offH;
    }
    this.offCtx.clearRect(0, 0, offW, offH);

    // Build filter string
    const blurPx = project.image.blur > 0 ? ` blur(${project.image.blur}px)` : '';
    const inv = project.image.invert ? ' invert(1)' : '';
    const hasFilter =
      Math.abs(project.image.brightness - 1) > 0.01 ||
      Math.abs(project.image.contrast - 1) > 0.01 ||
      Math.abs(project.image.saturation - 1) > 0.01 ||
      project.image.blur > 0 ||
      project.image.invert;
    const filterStr = hasFilter
      ? `brightness(${project.image.brightness}) contrast(${project.image.contrast}) saturate(${project.image.saturation})${blurPx}${inv}`
      : 'none';

    const pMotion = project.motion.photoMotion ?? 'none';
    let animZoom = 1;
    let animTx = 0;
    let animTy = 0;
    let animRot = 0;
    if (pMotion === 'float') {
      animTy = Math.sin(t * 1.15) * offH * 0.022;
      animTx = Math.cos(t * 0.7) * offW * 0.01;
      animRot = Math.sin(t * 0.85) * 0.028;
      animZoom = 1 + Math.sin(t * 1.6) * 0.022 + beat * 0.045;
    } else if (pMotion === 'kenburns') {
      const kPhase = Math.sin(t * 0.22) * 0.5 + 0.5;
      animZoom = 1.0 + kPhase * 0.14;
      animTx = Math.sin(t * 0.25) * offW * 0.024;
      animTy = Math.cos(t * 0.19) * offH * 0.016;
    } else if (pMotion === 'sway') {
      animTx = Math.sin(t * 0.85) * offW * 0.018;
      animRot = Math.sin(t * 0.65) * 0.018;
      animZoom = 1 + beat * 0.03;
    }

    const zoom = project.image.zoom * animZoom * (1 + project.motion.breathStrength * Math.sin(t * 1.4) * 0.015 + beat * 0.025);
    const tx = (project.image.offsetX / 100) * offW + animTx;
    const ty = (project.image.offsetY / 100) * offH + animTy;

    // Check if B-roll mode has an active per-line image
    let renderedBRoll = false;
    if (project.brollEnabled && project.lines.length > 0) {
      if (this.sortedLinesCacheRef !== project.lines) {
        this.sortedLinesCacheRef = project.lines;
        this.sortedLinesCache = [...project.lines].sort((a, b) => a.time - b.time);
      }
      const sorted = this.sortedLinesCache;
      let activeIdx = -1;
      for (let i = 0; i < sorted.length; i++) {
        if (currentTime >= sorted[i].time) activeIdx = i;
        else break;
      }

      // Intro shot before first lyric: show first line's image gently if available
      if (activeIdx === -1) {
        const firstWithImg = sorted.find((l) => l.imageUrl);
        if (firstWithImg?.imageUrl) {
          renderedBRoll = this.drawBRollShot(
            this.offCtx,
            offW,
            offH,
            firstWithImg.imageUrl,
            0,
            firstWithImg.effect ?? 'float',
            1,
            project.image.zoom,
            tx,
            ty,
            project.image.flipX,
            project.image.flipY,
            filterStr,
            beat,
            t
          );
        }
      } else {
        const curLine = sorted[activeIdx];
        const nextTime = sorted[activeIdx + 1]?.time ?? project.duration;
        const shotDur = Math.max(0.8, nextTime - curLine.time);
        const age = currentTime - curLine.time;
        const lineProg = Math.min(1, Math.max(0, age / shotDur));
        const fadeDur = 0.42;

        // Find most recent line with an imageUrl at or before activeIdx
        let curImgIdx = activeIdx;
        while (curImgIdx >= 0 && !sorted[curImgIdx].imageUrl) curImgIdx--;

        if (curImgIdx >= 0 && sorted[curImgIdx].imageUrl) {
          const curShot = sorted[curImgIdx];
          const shotAge = currentTime - curShot.time;
          // Crossfade from previous distinct B-roll shot
          let prevImgIdx = curImgIdx - 1;
          while (prevImgIdx >= 0 && !sorted[prevImgIdx].imageUrl) prevImgIdx--;
          const prevShot = prevImgIdx >= 0 ? sorted[prevImgIdx] : null;
          const xfade =
            prevShot && prevShot.imageUrl !== curShot.imageUrl && shotAge < fadeDur
              ? Math.max(0, Math.min(1, shotAge / fadeDur))
              : 1;
          const easedXfade = xfade * xfade * (3 - 2 * xfade);

          if (prevShot?.imageUrl && easedXfade < 1) {
            this.drawBRollShot(
              this.offCtx,
              offW,
              offH,
              prevShot.imageUrl,
              1,
              prevShot.effect ?? 'zoom-out',
              1 - easedXfade,
              project.image.zoom,
              tx,
              ty,
              project.image.flipX,
              project.image.flipY,
              filterStr,
              beat,
              t
            );
          }

          renderedBRoll = this.drawBRollShot(
            this.offCtx,
            offW,
            offH,
            curShot.imageUrl!,
            lineProg,
            curShot.effect,
            easedXfade,
            project.image.zoom,
            tx,
            ty,
            project.image.flipX,
            project.image.flipY,
            filterStr,
            beat,
            t
          );
        }
      }
    }

    // Check if layered extended-background + flapping sprite scene is active
    let renderedLayered = false;
    if (project.extendedBgUrl && project.spriteUrl) {
      renderedLayered =
        this.drawFlappingAngelScene(
          this.offCtx,
          offW,
          offH,
          project.extendedBgUrl,
          project.spriteUrl,
          project,
          filterStr,
          beat,
          t,
          isPreview
        ) !== null;
    }

    if (renderedBRoll || renderedLayered) {
      // B-roll or layered animated sprite scene already drawn onto offCtx
    } else if (project.sourceMode === 'image' && this.customImg) {
      // Cache filtered static image at native aspect resolution (capped at 1080px) so heavy zoom stays razor-sharp
      const cacheKey = `${this.customImgUrl?.slice(0, 64)}_${filterStr}`;
      const natW = this.customImg.naturalWidth || this.customImg.width;
      const natH = this.customImg.naturalHeight || this.customImg.height;
      if (this.filteredCacheKey !== cacheKey && natW > 0 && natH > 0) {
        const capScale = Math.min(1, 1080 / Math.max(natW, natH));
        const cw = Math.max(64, Math.round(natW * capScale));
        const ch = Math.max(64, Math.round(natH * capScale));
        this.filteredCache.width = cw;
        this.filteredCache.height = ch;
        this.filteredCtx.save();
        this.filteredCtx.clearRect(0, 0, cw, ch);
        this.filteredCtx.filter = filterStr;
        this.filteredCtx.drawImage(this.customImg, 0, 0, cw, ch);
        this.filteredCtx.restore();
        this.filteredCacheKey = cacheKey;
      }

      const ir = natW / Math.max(1, natH);
      const cr = offW / offH;
      let dw = offW;
      let dh = offH;
      // Fit whole subject cleanly without clipping wings or faces before applying zoom
      if (ir > cr) {
        dw = offW;
        dh = dw / ir;
      } else {
        dh = offH;
        dw = dh * ir;
      }

      this.offCtx.save();
      this.offCtx.translate(offW / 2 + tx, offH / 2 + ty);
      this.offCtx.rotate(animRot);
      this.offCtx.scale((project.image.flipX ? -1 : 1) * zoom, (project.image.flipY ? -1 : 1) * zoom);
      this.offCtx.drawImage(this.filteredCache, -dw / 2, -dh / 2, dw, dh);
      this.offCtx.restore();
    } else {
      this.offCtx.save();
      this.offCtx.translate(offW / 2 + tx, offH / 2 + ty);
      this.offCtx.scale((project.image.flipX ? -1 : 1) * zoom, (project.image.flipY ? -1 : 1) * zoom);
      this.offCtx.translate(-offW / 2, -offH / 2);
      if (hasFilter && !isPreview) {
        this.offCtx.filter = filterStr;
      }
      drawProceduralScene(this.offCtx, project.presetId, offW, offH, t, intro, outro, beat);
      this.offCtx.restore();
    }

    // Optional soft original image blend behind ASCII
    if (project.image.bgOpacity > 0.005) {
      ctx.save();
      ctx.globalAlpha = project.image.bgOpacity * (1 - outro * 0.65) * Math.min(1, intro * 1.4);
      ctx.drawImage(this.offscreen, 0, 0, width, height);
      ctx.restore();
    }

    // 3. Downsample offscreen canvas into ASCII cell grid
    // Keep glyphs crisp and evenly matched to preview so H.264/VP9 compression stays razor sharp
    const effectiveMinCell = isPreview ? 6.8 * scaleRef : 5.6 * scaleRef;
    const cellPx = Math.max(effectiveMinCell, project.ascii.cellSize * scaleRef * project.ascii.density);
    const cols = Math.max(12, Math.floor(width / cellPx));
    const rows = Math.max(8, Math.floor(height / (cellPx * 1.08)));

    if (this.sampleCanvas.width !== cols || this.sampleCanvas.height !== rows) {
      this.sampleCanvas.width = cols;
      this.sampleCanvas.height = rows;
    }
    this.sampleCtx.clearRect(0, 0, cols, rows);
    this.sampleCtx.drawImage(this.offscreen, 0, 0, cols, rows);
    const imgData = this.sampleCtx.getImageData(0, 0, cols, rows).data;

    // 4. Draw ASCII / Dots / Blocks / Bars matrix onto dedicated asciiLayer (NO per-cell shadowBlur!)
    if (this.asciiLayer.width !== width || this.asciiLayer.height !== height) {
      this.asciiLayer.width = width;
      this.asciiLayer.height = height;
    }
    const aCtx = this.asciiCtx;
    aCtx.clearRect(0, 0, width, height);

    const stepX = width / cols;
    const stepY = height / rows;
    const chars = project.ascii.charset.length > 0 ? project.ascii.charset : ' .:-=+*#%@';
    const charLen = chars.length;
    const fontPx = Math.max(5, cellPx * project.ascii.glyphScale * 1.15);
    aCtx.font = `600 ${fontPx.toFixed(1)}px ${project.ascii.fontFamily}`;
    aCtx.textAlign = 'center';
    aCtx.textBaseline = 'middle';

    const p1 = hexToRgb(project.ascii.tintPrimary);
    const p2 = hexToRgb(project.ascii.tintSecondary);
    const assembleFactor = Math.pow(1 - intro, 2);
    const dissolveFactor = Math.pow(outro, 1.8);
    const gamma = Math.max(0.25, project.image.gamma);
    const threshold = project.image.threshold;
    const style = project.ascii.renderStyle;
    const colorMode = project.ascii.colorMode;
    const jitter = project.ascii.jitter;
    const doColorAdjust = hasFilter && isPreview && project.sourceMode === 'preset';
    const bri = project.image.brightness;
    const con = project.image.contrast;
    const sat = project.image.saturation;
    const invFlag = project.image.invert;
    let lastFill = '';

    for (let r = 0; r < rows; r++) {
      const basePy = (r + 0.5) * stepY;
      for (let c = 0; c < cols; c++) {
        const idx = (r * cols + c) * 4;
        let rr = imgData[idx];
        let gg = imgData[idx + 1];
        let bb = imgData[idx + 2];

        // Fast per-cell brightness/contrast/sat/invert math for presets during 60fps preview
        if (doColorAdjust) {
          rr = (rr * bri - 128) * con + 128;
          gg = (gg * bri - 128) * con + 128;
          bb = (bb * bri - 128) * con + 128;
          if (Math.abs(sat - 1) > 0.01) {
            const gVal = 0.299 * rr + 0.587 * gg + 0.114 * bb;
            rr = gVal + (rr - gVal) * sat;
            gg = gVal + (gg - gVal) * sat;
            bb = gVal + (bb - gVal) * sat;
          }
          if (invFlag) {
            rr = 255 - rr;
            gg = 255 - gg;
            bb = 255 - bb;
          }
          rr = rr < 0 ? 0 : rr > 255 ? 255 : rr;
          gg = gg < 0 ? 0 : gg > 255 ? 255 : gg;
          bb = bb < 0 ? 0 : bb > 255 ? 255 : bb;
        }

        const lumRaw = (0.299 * rr + 0.587 * gg + 0.114 * bb) / 255;
        const lum = Math.pow(lumRaw < 0 ? 0 : lumRaw > 1 ? 1 : lumRaw, gamma);

        if (lum < threshold) continue;

        let effLum = lum;
        let hash = 0;
        if (jitter > 0 || assembleFactor > 0.002 || dissolveFactor > 0.002) {
          hash = pseudoHash(c * 13.7 + r * 31.3);
          if (jitter > 0) {
            effLum = lum + (Math.sin(t * 5.2 + hash * 40) * 0.5 + 0.5) * jitter * 0.18;
            if (effLum > 1) effLum = 1;
          }
        }

        let px = (c + 0.5) * stepX;
        let py = basePy;
        let cellAlpha = 1;

        if (assembleFactor > 0.002) {
          const ang = hash * 6.28318;
          const dist = (0.15 + hash * 0.65) * Math.max(width, height) * assembleFactor;
          px += Math.cos(ang) * dist;
          py += Math.sin(ang) * dist;
          cellAlpha *= 1 - assembleFactor * 0.55;
        }

        if (dissolveFactor > 0.002) {
          const driftMask = dissolveFactor * 1.4 - hash * 0.45;
          if (driftMask > 0) {
            const dm = driftMask > 1 ? 1 : driftMask;
            px -= dm * width * (0.18 + hash * 0.55);
            py += (Math.sin(hash * 18) * 0.28 - 0.08) * height * dm;
            cellAlpha *= 1 - dm * 1.15;
            if (cellAlpha <= 0.02) continue;
          }
        }

        let outR = rr | 0;
        let outG = gg | 0;
        let outB = bb | 0;
        if (colorMode === 'monochrome') {
          const v = (effLum * 255) | 0;
          outR = v; outG = v; outB = v;
        } else if (colorMode === 'duotone') {
          outR = (p2.r + (p1.r - p2.r) * effLum) | 0;
          outG = (p2.g + (p1.g - p2.g) * effLum) | 0;
          outB = (p2.b + (p1.b - p2.b) * effLum) | 0;
        } else if (colorMode === 'ice') {
          outR = (40 + effLum * 200) | 0;
          outG = (115 + effLum * 140) | 0;
          outB = (190 + effLum * 65) | 0;
        } else if (colorMode === 'rose') {
          outR = (160 + effLum * 95) | 0;
          outG = (35 + effLum * 170) | 0;
          outB = (80 + effLum * 150) | 0;
        } else if (colorMode === 'amber') {
          outR = (140 + effLum * 115) | 0;
          outG = (85 + effLum * 145) | 0;
          outB = (25 + effLum * 105) | 0;
        } else if (colorMode === 'emerald') {
          outR = (15 + effLum * 130) | 0;
          outG = (110 + effLum * 145) | 0;
          outB = (50 + effLum * 115) | 0;
        }

        const nextFill = cellAlpha < 0.99
          ? `rgba(${outR},${outG},${outB},${cellAlpha.toFixed(2)})`
          : `rgb(${outR},${outG},${outB})`;
        if (nextFill !== lastFill) {
          aCtx.fillStyle = nextFill;
          lastFill = nextFill;
        }

        if (style === 'dots') {
          const rad = Math.max(0.8, stepX * 0.45 * effLum * project.ascii.glyphScale);
          aCtx.beginPath();
          aCtx.arc(px, py, rad, 0, 6.28318);
          aCtx.fill();
        } else if (style === 'blocks') {
          const bw = stepX * 0.86 * (0.4 + 0.6 * effLum);
          const bh = stepY * 0.82 * (0.4 + 0.6 * effLum);
          aCtx.fillRect(px - bw * 0.5, py - bh * 0.5, bw, bh);
        } else if (style === 'bars') {
          const bw = stepX * 0.94;
          const bh = Math.max(1.2, stepY * (0.28 + 0.58 * effLum) * project.ascii.glyphScale);
          aCtx.fillRect(px - bw * 0.5, py - bh * 0.5, bw, bh);
        } else if (style === 'hybrid') {
          aCtx.fillRect(px - stepX * 0.42, py - stepY * 0.36, stepX * 0.84, stepY * 0.72 * effLum);
          const ci = Math.min(charLen - 1, (effLum * charLen) | 0);
          const ch = chars[ci];
          if (ch !== ' ') {
            aCtx.fillStyle = `rgba(255,255,255,${Math.min(0.65, effLum * 0.55 * cellAlpha).toFixed(2)})`;
            aCtx.fillText(ch, px, py);
          }
        } else {
          const ci = Math.min(charLen - 1, (effLum * charLen) | 0);
          const ch = chars[ci];
          if (ch !== ' ') {
            aCtx.fillText(ch, px, py);
          }
        }
      }
    }

    // Fast Single-Pass GPU/Canvas Bloom Glow (replaces 15,000 slow per-cell shadowBlur calls!)
    if (project.ascii.glow > 0.5) {
      const gw = Math.max(120, Math.floor(width * (isPreview ? 0.18 : 0.25)));
      const gh = Math.max(68, Math.floor(height * (isPreview ? 0.18 : 0.25)));
      if (this.glowLayer.width !== gw || this.glowLayer.height !== gh) {
        this.glowLayer.width = gw;
        this.glowLayer.height = gh;
      }
      this.glowCtx.clearRect(0, 0, gw, gh);
      this.glowCtx.drawImage(this.asciiLayer, 0, 0, gw, gh);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.62, project.ascii.glow / 22);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.glowLayer, 0, 0, width, height);
      ctx.restore();
    }

    ctx.drawImage(this.asciiLayer, 0, 0);

    // 4b. Audio-reactive Expanding Halo Ring behind/around subject
    if (project.motion.pulseRing) {
      const cx = width * (0.5 + project.image.offsetX / 100);
      const cy = height * (0.48 + project.image.offsetY / 100);
      const maxR = Math.min(width, height) * 0.46;
      ctx.save();
      for (let i = 0; i < 2; i++) {
        const ph = (t * 0.45 + i * 0.5) % 1;
        const rr = maxR * (0.35 + ph * 0.72 + beat * 0.08);
        ctx.strokeStyle = project.ascii.tintPrimary;
        ctx.globalAlpha = (1 - ph) * (0.16 + beat * 0.18) * (1 - outro * 0.7);
        ctx.lineWidth = Math.max(1.5, (1 - ph) * 3.5 * scaleRef);
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, 6.28318);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4c. Diagonal Cinematic Light Sweep gliding across ASCII artwork
    if (project.motion.lightSweep) {
      const sweepPos = ((t * 0.16) % 1.6) - 0.3;
      const sx = width * sweepPos;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const lg = ctx.createLinearGradient(sx - width * 0.16, 0, sx + width * 0.16, height);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.5, 'rgba(224,242,254,0.14)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 4d. Diagonal Shooting Stars streaking softly across sky
    if (project.motion.shootingStars) {
      ctx.save();
      for (let i = 0; i < 2; i++) {
        const cycle = (t * 0.28 + i * 0.52) % 1;
        if (cycle < 0.32) {
          const p = cycle / 0.32;
          const x1 = width * (0.15 + i * 0.38 + p * 0.55);
          const y1 = height * (0.04 + i * 0.12 + p * 0.34);
          const len = 110 * scaleRef;
          const sg = ctx.createLinearGradient(x1, y1, x1 - len, y1 - len * 0.62);
          sg.addColorStop(0, `rgba(255,255,255,${Math.sin(p * Math.PI) * 0.92})`);
          sg.addColorStop(0.5, `rgba(125,211,252,${Math.sin(p * Math.PI) * 0.45})`);
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = sg;
          ctx.lineWidth = Math.max(1.8, 2.4 * scaleRef);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x1 - len, y1 - len * 0.62);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 5. Ambient Particle System
    if (project.motion.particleEffect !== 'none' && project.motion.particleCount > 0) {
      this.drawAmbientParticles(ctx, width, height, project, t, scaleRef, beat);
    }

    // 6. Fast Cached Scanlines Pattern & Vignette
    if (project.ascii.scanlines > 0.01) {
      if (!this.scanPattern) {
        this.scanPattern = ctx.createPattern(this.scanPatternCanvas, 'repeat');
      }
      if (this.scanPattern) {
        ctx.save();
        ctx.globalAlpha = project.ascii.scanlines;
        ctx.fillStyle = this.scanPattern;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }

    if (project.image.vignette > 0.01) {
      const vig = ctx.createRadialGradient(
        width / 2, height / 2, Math.min(width, height) * 0.32,
        width / 2, height / 2, Math.max(width, height) * 0.72
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, `rgba(0,0,0,${(project.image.vignette * 0.85).toFixed(2)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }

    // 7. Readability Scrim for Lyrics
    if (project.lyrics.enabled && project.lyrics.scrim > 0.01) {
      this.drawLyricScrim(ctx, width, height, project);
    }

    // 8. Lyric Typography Engine (with crisp black outline + pixel / ASCII matrix styles!)
    if (project.lyrics.enabled) {
      this.drawLyrics(ctx, width, height, project, currentTime, scaleRef, isPreview);
    }

    // 9. Universal Cinematic Fade-In from Pure Black at start of every video (preview & export)
    const blackFadeDur = project.motion.introEnabled
      ? Math.max(0.9, Math.min(2.2, project.motion.introDuration * 0.78))
      : 0.9;
    if (currentTime < blackFadeDur) {
      const p = Math.max(0, Math.min(1, currentTime / blackFadeDur));
      const blackAlpha = Math.pow(1 - p, 2.0);
      if (blackAlpha > 0.005) {
        ctx.fillStyle = `rgba(0,0,0,${blackAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    ctx.restore();
  }

  private drawAmbientParticles(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    project: StudioProject,
    t: number,
    scaleRef: number,
    beat: number
  ) {
    const effect = project.motion.particleEffect;
    const count = Math.min(this.particles.length, project.motion.particleCount);
    const speed = project.motion.particleSpeed;
    const color = project.motion.particleColor;

    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    for (let i = 0; i < count; i++) {
      const p = this.particles[i];
      const twinkle = 0.4 + 0.6 * (Math.sin(t * 2.8 + p.phase) * 0.5 + 0.5);

      if (effect === 'stars') {
        const px = ((p.x + t * p.vx * 0.12 * speed) % 1 + 1) % 1 * w;
        const py = p.y * h;
        const rad = p.size * (1.1 + beat * 0.8) * scaleRef;
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      } else if (effect === 'petals') {
        const px = ((p.x - t * (0.04 + p.size * 0.015) * speed + Math.sin(t + p.phase) * 0.03) % 1 + 1) % 1 * w;
        const py = ((p.y + t * (p.vy * 0.75) * speed) % 1 + 1) % 1 * h;
        ctx.save();
        ctx.globalAlpha = p.alpha * 0.82;
        ctx.translate(px, py);
        ctx.rotate(p.rot + t * p.rotSpd * speed);
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5 * p.size * scaleRef, 2.5 * p.size * scaleRef, 0, 0, 6.28318);
        ctx.fill();
        ctx.restore();
      } else if (effect === 'fireflies') {
        const px = ((p.x + Math.sin(t * 0.5 * speed + p.phase) * 0.08) % 1 + 1) % 1 * w;
        const py = ((p.y + Math.cos(t * 0.42 * speed + p.phase * 1.3) * 0.06) % 1 + 1) % 1 * h;
        const r = p.size * 2.2 * scaleRef;
        ctx.globalAlpha = p.alpha * twinkle * 0.35;
        ctx.beginPath();
        ctx.arc(px, py, r * 2.2, 0, 6.28318);
        ctx.fill();
        ctx.globalAlpha = p.alpha * twinkle * 0.92;
        ctx.beginPath();
        ctx.arc(px, py, r * 0.85, 0, 6.28318);
        ctx.fill();
      } else if (effect === 'hearts') {
        const px = w * (0.52 + (p.x - 0.5) * 0.45) + Math.sin(t * 1.6 + p.phase) * 18 * scaleRef;
        const py = h * (0.78 - (((t * 0.14 * speed + p.y) % 1) * 0.52));
        const life = 1 - ((t * 0.14 * speed + p.y) % 1);
        const hs = 4.5 * p.size * scaleRef;
        ctx.save();
        ctx.globalAlpha = Math.sin(life * Math.PI) * 0.85;
        ctx.translate(px, py);
        ctx.beginPath();
        ctx.moveTo(0, hs * 0.4);
        ctx.bezierCurveTo(-hs, -hs * 0.5, -hs * 1.1, hs * 0.5, 0, hs * 1.1);
        ctx.bezierCurveTo(hs * 1.1, hs * 0.5, hs, -hs * 0.5, 0, hs * 0.4);
        ctx.fill();
        ctx.restore();
      } else if (effect === 'birds') {
        const bx = (((p.x + t * 0.055 * speed) % 1.2) - 0.1) * w;
        const by = (0.1 + p.y * 0.36) * h + Math.sin(t * 2 + p.phase) * 6 * scaleRef;
        const wing = Math.sin(t * 7 + p.phase * 3) * 5 * scaleRef;
        const bw = (7 + p.size * 5) * scaleRef;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = Math.max(1.5, 2 * scaleRef);
        ctx.beginPath();
        ctx.moveTo(bx - bw, by + wing);
        ctx.quadraticCurveTo(bx - bw * 0.4, by - 4 * scaleRef, bx, by);
        ctx.quadraticCurveTo(bx + bw * 0.4, by - 4 * scaleRef, bx + bw, by + wing);
        ctx.stroke();
      } else if (effect === 'snow') {
        const px = ((p.x + Math.sin(t * 0.6 + p.phase) * 0.03) % 1 + 1) % 1 * w;
        const py = ((p.y + t * p.vy * 0.55 * speed) % 1 + 1) % 1 * h;
        ctx.globalAlpha = p.alpha * 0.75;
        ctx.beginPath();
        ctx.arc(px, py, p.size * 1.7 * scaleRef, 0, 6.28318);
        ctx.fill();
      } else if (effect === 'feathers') {
        const px = ((p.x + Math.sin(t * 0.9 + p.phase) * 0.06 - t * 0.018 * speed) % 1 + 1) % 1 * w;
        const py = ((p.y + t * (p.vy * 0.45) * speed) % 1 + 1) % 1 * h;
        const fl = 11 * p.size * scaleRef;
        ctx.save();
        ctx.globalAlpha = p.alpha * 0.72;
        ctx.translate(px, py);
        ctx.rotate(Math.sin(t * 1.4 + p.phase) * 0.55 - 0.35);
        ctx.beginPath();
        ctx.moveTo(-fl, 0);
        ctx.quadraticCurveTo(0, -fl * 0.42, fl, 0);
        ctx.quadraticCurveTo(0, fl * 0.28, -fl, 0);
        ctx.fill();
        ctx.globalAlpha = p.alpha * 0.45;
        ctx.lineWidth = Math.max(0.8, 1 * scaleRef);
        ctx.beginPath();
        ctx.moveTo(-fl * 1.18, fl * 0.04);
        ctx.lineTo(fl * 0.9, -fl * 0.04);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawLyricScrim(ctx: CanvasRenderingContext2D, w: number, h: number, project: StudioProject) {
    const alpha = project.lyrics.scrim;
    const layout = project.lyrics.layout;
    ctx.save();
    if (layout === 'stack-right' || layout === 'split-right') {
      const g = ctx.createLinearGradient(w * 0.36, 0, w, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.32, `rgba(0,0,0,${(alpha * 0.72).toFixed(2)})`);
      g.addColorStop(0.56, `rgba(0,0,0,${Math.min(1, alpha * 1.05).toFixed(2)})`);
      g.addColorStop(1, `rgba(0,0,0,${alpha.toFixed(2)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (layout === 'left-poetic') {
      const g = ctx.createLinearGradient(w * 0.62, 0, 0, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.6, `rgba(0,0,0,${(alpha * 0.6).toFixed(2)})`);
      g.addColorStop(1, `rgba(0,0,0,${alpha.toFixed(2)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (layout === 'bottom-center') {
      const g = ctx.createLinearGradient(0, h * 0.62, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${alpha.toFixed(2)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.52, Math.min(w, h) * 0.05, w * 0.5, h * 0.52, Math.min(w, h) * 0.55);
      g.addColorStop(0, `rgba(0,0,0,${(alpha * 0.65).toFixed(2)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  private drawLyrics(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    project: StudioProject,
    currentTime: number,
    scaleRef: number,
    isPreview = false
  ) {
    if (this.sortedLinesCacheRef !== project.lines) {
      this.sortedLinesCacheRef = project.lines;
      this.sortedLinesCache = [...project.lines].sort((a, b) => a.time - b.time);
    }
    const sorted = this.sortedLinesCache;
    let activeIdx = -1;
    for (let i = 0; i < sorted.length; i++) {
      if (currentTime >= sorted[i].time) activeIdx = i;
      else break;
    }

    const activeLine: LyricLine =
      activeIdx === -1
        ? { id: '__ellipsis__', time: 0, text: '...' }
        : sorted[activeIdx];
    const isEllipsis = activeLine.text.trim() === '...';

    const lyr = project.lyrics;
    const textStyle = lyr.textStyle ?? 'smooth';
    const strokeW = (lyr.strokeWidth ?? 4.5) * scaleRef;
    const strokeColor = lyr.strokeColor ?? '#000000';

    // Render lyrics cleanly: direct on ctx for 'smooth', dedicated layer for 'pixel'/'ascii'
    const useDirect = textStyle === 'smooth';
    const layerScale = textStyle === 'pixel' ? 0.58 : 1;
    const lw = Math.max(160, Math.round(w * layerScale));
    const lh = Math.max(90, Math.round(h * layerScale));

    let lCtx: CanvasRenderingContext2D;
    if (useDirect) {
      lCtx = ctx;
      lCtx.save();
      lCtx.globalCompositeOperation = 'source-over';
      lCtx.globalAlpha = 1;
    } else {
      if (this.lyricLayer.width !== lw || this.lyricLayer.height !== lh) {
        this.lyricLayer.width = lw;
        this.lyricLayer.height = lh;
      }
      lCtx = this.lyricCtx;
      lCtx.save();
      lCtx.setTransform(1, 0, 0, 1, 0, 0);
      lCtx.globalCompositeOperation = 'source-over';
      lCtx.globalAlpha = 1;
      lCtx.shadowBlur = 0;
      lCtx.clearRect(0, 0, lw, lh);
      lCtx.setTransform(layerScale, 0, 0, layerScale, 0, 0);
    }

    const nextLine = activeIdx >= 0 ? sorted[activeIdx + 1] : sorted[0];
    const lineDuration = Math.max(1.8, (nextLine ? nextLine.time : project.duration) - activeLine.time);
    const elapsed = Math.max(0, currentTime - activeLine.time);
    const progress = Math.max(0, Math.min(1, elapsed / Math.max(0.9, lineDuration * 0.72)));

    const fontPx = Math.max(14, lyr.fontSize * scaleRef);
    const stylePrefix = lyr.italic ? 'italic ' : '';
    lCtx.font = `${stylePrefix}${lyr.fontWeight} ${fontPx.toFixed(1)}px ${lyr.fontFamily}`;
    lCtx.textBaseline = 'middle';
    lCtx.lineJoin = 'round';
    lCtx.miterLimit = 2;

    const maxW = w * (lyr.maxWidth / 100);
    const offX = (lyr.offsetX / 100) * w;
    const offY = (lyr.offsetY / 100) * h;

    let anchorX = w * 0.5 + offX;
    let anchorY = h * 0.5 + offY;
    let align: CanvasTextAlign = 'center';

    if (lyr.layout === 'split-right') {
      anchorX = w * 0.53 + offX;
      anchorY = h * 0.5 + offY;
      align = 'left';
    } else if (lyr.layout === 'stack-right') {
      anchorX = w * 0.56 + offX;
      anchorY = h * 0.5 + offY;
      align = 'left';
    } else if (lyr.layout === 'left-poetic') {
      anchorX = w * 0.08 + offX;
      anchorY = h * 0.5 + offY;
      align = 'left';
    } else if (lyr.layout === 'bottom-center') {
      anchorX = w * 0.5 + offX;
      anchorY = h * 0.84 + offY;
      align = 'center';
    } else if (lyr.layout === 'center-dual') {
      anchorX = w * 0.5 + offX;
      anchorY = h * 0.52 + offY;
      align = 'center';
    }

    lCtx.textAlign = align;
    if ('letterSpacing' in lCtx) {
      try {
        (lCtx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Number(lyr.letterSpacing || 0)}px`;
      } catch {
        // Ignore unsupported letterSpacing values
      }
    }

    const lineGap = fontPx * lyr.lineHeight;

    const wrapText = (raw: string): string[] => {
      const text = lyr.uppercase ? raw.toUpperCase() : raw;
      const words = text.split(/\s+/);
      const out: string[] = [];
      let cur = '';
      for (const word of words) {
        const test = cur ? `${cur} ${word}` : word;
        if (lCtx.measureText(test).width > maxW && cur) {
          out.push(cur);
          cur = word;
        } else {
          cur = test;
        }
      }
      if (cur) out.push(cur);
      return out;
    };

    const paintOutlinedText = (
      targetCtx: CanvasRenderingContext2D,
      txt: string,
      txPos: number,
      tyPos: number,
      fillCol: string,
      withOutline: boolean
    ) => {
      if (withOutline && strokeW > 0.2) {
        targetCtx.strokeStyle = strokeColor;
        targetCtx.lineWidth = strokeW * 1.9;
        targetCtx.strokeText(txt, txPos, tyPos);
      }
      targetCtx.fillStyle = fillCol;
      targetCtx.fillText(txt, txPos, tyPos);
    };

    const drawStyledLine = (
      text: string,
      x: number,
      y: number,
      alpha: number,
      highlightPhrase: string | undefined,
      karaokeProgress?: number,
      isSecondary = false
    ) => {
      lCtx.save();
      lCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
      const fullWidth = lCtx.measureText(text).width;
      const startX = align === 'center' ? x - fullWidth / 2 : x;

      // Subtle soft outer drop shadow for depth behind black outline (skip expensive blur on preview when thick stroke already gives crisp contrast)
      if (!isSecondary && lyr.shadowBlur > 0.5 && !(isPreview && strokeW >= 2.5 * scaleRef)) {
        lCtx.shadowBlur = lyr.shadowBlur * 0.65 * scaleRef;
        lCtx.shadowColor = 'rgba(0,0,0,0.88)';
      } else {
        lCtx.shadowBlur = 0;
      }

      if (karaokeProgress !== undefined) {
        lCtx.textAlign = 'left';
        lCtx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.55));
        paintOutlinedText(lCtx, text, startX, y, lyr.color, true);

        lCtx.save();
        lCtx.beginPath();
        lCtx.rect(startX - 10, y - fontPx, fullWidth * karaokeProgress + 20, fontPx * 2);
        lCtx.clip();
        lCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
        const fillCol = highlightPhrase && text.toLowerCase().includes(highlightPhrase.toLowerCase())
          ? lyr.accentColor
          : lyr.color;
        paintOutlinedText(lCtx, text, startX, y, fillCol, true);
        lCtx.restore();
      } else if (highlightPhrase && text.toLowerCase().includes(highlightPhrase.toLowerCase())) {
        lCtx.textAlign = 'left';
        const matchIdx = text.toLowerCase().indexOf(highlightPhrase.toLowerCase());
        const before = text.slice(0, matchIdx);
        const match = text.slice(matchIdx, matchIdx + highlightPhrase.length);
        const after = text.slice(matchIdx + highlightPhrase.length);

        const wBefore = lCtx.measureText(before).width;
        const wMatch = lCtx.measureText(match).width;

        // Pass 1: Continuous solid black outline underneath
        if (strokeW > 0.2) {
          lCtx.strokeStyle = strokeColor;
          lCtx.lineWidth = strokeW * 1.9;
          lCtx.strokeText(text, startX, y);
        }
        lCtx.shadowBlur = 0;
        // Pass 2: Crisp colored interior segments
        lCtx.fillStyle = lyr.color;
        lCtx.fillText(before, startX, y);
        lCtx.fillStyle = lyr.accentColor;
        lCtx.fillText(match, startX + wBefore, y);
        lCtx.fillStyle = lyr.color;
        lCtx.fillText(after, startX + wBefore + wMatch, y);
      } else {
        paintOutlinedText(lCtx, text, x, y, lyr.color, true);
      }
      lCtx.restore();
    };

    const getVisibleText = (line: LyricLine): { text: string; fadeAlpha: number; yOffset: number; karaoke?: number } => {
      const full = lyr.uppercase ? line.text.toUpperCase() : line.text;
      if (line.text.trim() === '...') {
        return { text: '...', fadeAlpha: 0.72 + Math.sin(currentTime * 3.0) * 0.22, yOffset: 0 };
      }
      if (lyr.animation === 'typewriter') {
        const count = Math.max(1, Math.floor(full.length * Math.min(1, progress * 1.15)));
        return { text: full.slice(0, count), fadeAlpha: 1, yOffset: 0 };
      }
      if (lyr.animation === 'word-by-word') {
        const words = full.split(/\s+/);
        const count = Math.max(1, Math.ceil(words.length * Math.min(1, progress * 1.15)));
        return { text: words.slice(0, count).join(' '), fadeAlpha: 1, yOffset: 0 };
      }
      if (lyr.animation === 'fade-lift') {
        const ease = 1 - Math.pow(1 - Math.min(1, elapsed / 0.55), 3);
        return { text: full, fadeAlpha: ease, yOffset: (1 - ease) * 14 * scaleRef };
      }
      if (lyr.animation === 'karaoke') {
        return { text: full, fadeAlpha: 1, yOffset: 0, karaoke: Math.min(1, progress * 1.12) };
      }
      return { text: full, fadeAlpha: 1, yOffset: 0 };
    };

    if (lyr.layout === 'stack-right') {
      const prevLine = activeIdx > 0 ? sorted[activeIdx - 1] : undefined;
      const nextUpcoming = activeIdx >= 0 ? sorted[activeIdx + 1] : sorted[0];
      const vis = getVisibleText(activeLine);
      const activeWrapped = wrapText(vis.text);
      const activeYStart = anchorY - ((activeWrapped.length - 1) * lineGap) / 2;

      if (prevLine) {
        lCtx.font = `${stylePrefix}${Math.max(400, lyr.fontWeight - 100)} ${(fontPx * 0.78).toFixed(1)}px ${lyr.fontFamily}`;
        const prevWrapped = wrapText(prevLine.text);
        const py = activeYStart - lineGap * (0.95 + (prevWrapped.length - 1) * 0.65);
        prevWrapped.forEach((pl, i) => {
          drawStyledLine(pl, anchorX, py + i * lineGap * 0.75, lyr.inactiveOpacity, undefined, undefined, true);
        });
      }

      lCtx.font = `${stylePrefix}${lyr.fontWeight} ${fontPx.toFixed(1)}px ${lyr.fontFamily}`;
      activeWrapped.forEach((al, i) => {
        drawStyledLine(al, anchorX, activeYStart + i * lineGap + vis.yOffset, vis.fadeAlpha, activeLine.highlight, vis.karaoke);
      });

      if (nextUpcoming) {
        lCtx.font = `${stylePrefix}${Math.max(400, lyr.fontWeight - 100)} ${(fontPx * 0.78).toFixed(1)}px ${lyr.fontFamily}`;
        const nextWrapped = wrapText(nextUpcoming.text);
        const ny = activeYStart + activeWrapped.length * lineGap + lineGap * 0.2;
        nextWrapped.forEach((nl, i) => {
          drawStyledLine(nl, anchorX, ny + i * lineGap * 0.75, lyr.inactiveOpacity * 0.85, undefined, undefined, true);
        });
      }
    } else {
      const vis = getVisibleText(activeLine);
      const wrapped = wrapText(vis.text);
      const yStart = anchorY - ((wrapped.length - 1) * lineGap) / 2;
      const tailFade =
        !isEllipsis && elapsed > lineDuration - 0.35
          ? Math.max(0, (lineDuration - elapsed) / 0.35)
          : 1;
      wrapped.forEach((wl, i) => {
        drawStyledLine(wl, anchorX, yStart + i * lineGap + vis.yOffset, vis.fadeAlpha * tailFade, activeLine.highlight, vis.karaoke);
      });
    }

    lCtx.restore();

    if (useDirect) return;

    // Composite lyrics onto main frame with guaranteed source-over state so exported MP4 never drops text
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    if (textStyle === 'pixel') {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.lyricLayer, 0, 0, w, h);
    } else if (textStyle === 'ascii') {
      // Draw solid black crisp backing slightly expanded for strong readability
      ctx.drawImage(this.lyricLayer, 0, 0, w, h);

      // Subtle scanline/dot matrix carve overlay so letters share the exact ASCII texture of the image
      if (!this.scanPattern) {
        this.scanPattern = ctx.createPattern(this.scanPatternCanvas, 'repeat');
      }
      if (this.scanPattern) {
        const sw = Math.max(120, Math.floor(w / (3 * scaleRef)));
        const sh = Math.max(68, Math.floor(h / (3 * scaleRef)));
        if (this.lyricSampleCanvas.width !== sw || this.lyricSampleCanvas.height !== sh) {
          this.lyricSampleCanvas.width = sw;
          this.lyricSampleCanvas.height = sh;
        }
        this.lyricSampleCtx.setTransform(1, 0, 0, 1, 0, 0);
        this.lyricSampleCtx.clearRect(0, 0, sw, sh);
        this.lyricSampleCtx.drawImage(this.lyricLayer, 0, 0, sw, sh);
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.72;
        ctx.drawImage(this.lyricSampleCanvas, 0, 0, w, h);
      }
    } else {
      ctx.drawImage(this.lyricLayer, 0, 0, w, h);
    }
    ctx.restore();
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(num)) return { r: 255, g: 255, b: 255 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function pseudoHash(seed: number): number {
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}
