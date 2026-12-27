import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')];
}

export function createFloorTileTexture(
  baseColor: string,
  gridColor: string,
  accentColor: string,
  anisotropy = 4,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle tonal variation across 2x2 architectural terrazzo slabs
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillRect(256, 256, 256, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(256, 0, 256, 256);
    ctx.fillRect(0, 256, 256, 256);

    // Fine deterministic mineral terrazzo speckles (no Math.random flicker across renders)
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 650; i++) {
      const rx = rand() * 512;
      const ry = rand() * 512;
      const r = 1 + rand() * 2.2;
      ctx.fillStyle =
        rand() > 0.65
          ? 'rgba(226,232,240,0.07)'
          : rand() > 0.35
            ? 'rgba(56,189,248,0.05)'
            : 'rgba(2,6,23,0.16)';
      ctx.fillRect(rx, ry, r, r);
    }

    // Fine blueprint drafting sub-grid
    ctx.strokeStyle = gridColor;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Recessed dark beveled grout seams on major slabs
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = 'rgba(2,6,23,0.65)';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.strokeRect(256, 256, 256, 256);

    // Bright bevel catch-edge along seams
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 248, 248);
    ctx.strokeRect(260, 260, 248, 248);

    // Crisp brass/cyan blueprint corner crosshair ticks
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    const drawCross = (cx: number, cy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy);
      ctx.lineTo(cx + 10, cy);
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx, cy + 10);
      ctx.stroke();
    };
    drawCross(256, 256);
    drawCross(0, 0);
    drawCross(512, 0);
    drawCross(0, 512);
    drawCross(512, 512);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createFloorRoughnessTexture(anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  if (ctx) {
    // Low value (~0.3) = polished terrazzo tile; high value (~0.88) = matte grout seam
    ctx.fillStyle = '#525252';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);
    ctx.strokeStyle = '#d4d4d4';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, 128, 128);
    ctx.strokeRect(128, 128, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createWallPanelTexture(
  baseColor: string,
  trimColor: string,
  anisotropy = 4,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  if (ctx) {
    // Upper architectural acoustic wall gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, baseColor);
    grad.addColorStop(0.7, baseColor);
    grad.addColorStop(1, '#0b1220');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle vertical fluted acoustic slats (upper section)
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let x = 0; x < 512; x += 16) {
      ctx.fillRect(x, 22, 6, 360);
    }
    ctx.fillStyle = 'rgba(2,6,23,0.16)';
    for (let x = 8; x < 512; x += 16) {
      ctx.fillRect(x, 22, 2, 360);
    }

    // Architectural recessed panel frames
    ctx.strokeStyle = 'rgba(2,6,23,0.42)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 24, 236, 344);
    ctx.strokeRect(266, 24, 236, 344);

    // Lower dark wainscoting dado zone
    ctx.fillStyle = 'rgba(2,6,23,0.48)';
    ctx.fillRect(0, 384, 512, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 398, 228, 70);
    ctx.strokeRect(270, 398, 228, 70);

    // Brushed brass chair rail band
    ctx.fillStyle = trimColor;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, 378, 512, 10);
    ctx.fillStyle = '#fde68a';
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, 378, 512, 3);

    // Top cornice & bottom dark plinth
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = trimColor;
    ctx.fillRect(0, 0, 512, 14);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#090e1a';
    ctx.fillRect(0, 480, 512, 32);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createServerRackTexture(accentColor: string, anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  if (ctx) {
    ctx.fillStyle = '#060c18';
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 504);

    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let bay = 0; bay < 10; bay++) {
      const y = 24 + bay * 46;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(18, y, 220, 36);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, y, 220, 36);

      // Vent louvers
      ctx.fillStyle = '#020617';
      for (let vx = 30; vx < 150; vx += 10) {
        ctx.fillRect(vx, y + 9, 5, 18);
      }

      // Status LED matrix
      for (let lx = 0; lx < 5; lx++) {
        const lit = rand() > 0.3;
        ctx.fillStyle = !lit
          ? '#1e293b'
          : rand() > 0.72
            ? '#f59e0b'
            : rand() > 0.4
              ? '#10b981'
              : accentColor;
        ctx.fillRect(166 + lx * 13, y + 13, 8, 10);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createSkylightPanelTexture(accentColor: string, anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 360);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.55, '#38bdf8');
    grad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Architectural skylight mullions
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 14;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 480, 480);
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createChevronStripTexture(accentColor: string, anisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  if (ctx) {
    ctx.fillStyle = '#0b1526';
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.35;
    ctx.strokeRect(10, 0, 236, 512);

    // Subtle directional chevrons guiding down the corridor
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let y = 64; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(64, y + 36);
      ctx.lineTo(128, y - 16);
      ctx.lineTo(192, y + 36);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 4 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

export function createSignTexture(options: {
  titleHe: string;
  subtitleHe: string;
  badgeEn?: string;
  bgColor: string;
  textColor: string;
  accentColor: string;
  anisotropy?: number;
}): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 256);
  if (ctx) {
    const {titleHe, subtitleHe, badgeEn, bgColor, textColor, accentColor} = options;

    // Frame & backing
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 1024, 256);

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 1004, 236);

    // Top accent bar
    ctx.fillStyle = accentColor;
    ctx.fillRect(10, 10, 1004, 14);

    // Main Hebrew title (RTL) — scale down slightly for long course titles
    ctx.fillStyle = textColor;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleFontSize = titleHe.length > 34 ? 38 : titleHe.length > 24 ? 46 : 54;
    ctx.font = `700 ${titleFontSize}px "Heebo", "IBM Plex Sans Hebrew", system-ui, sans-serif`;
    const titleY = badgeEn ? 88 : 108;
    ctx.fillText(truncateText(ctx, titleHe, 940), 512, titleY);

    // Subtitle in Hebrew
    ctx.globalAlpha = 0.88;
    ctx.font = '500 32px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif';
    const subY = badgeEn ? 156 : 182;
    ctx.fillText(truncateText(ctx, subtitleHe, 920), 512, subY);
    ctx.globalAlpha = 1;

    // Optional English LTR badge
    if (badgeEn) {
      ctx.direction = 'ltr';
      ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
      const badgeLabel = truncateText(ctx, badgeEn, 820);
      const badgeW = Math.min(900, Math.max(200, ctx.measureText(badgeLabel).width + 48));
      const bx = (1024 - badgeW) / 2;
      const by = 186;
      ctx.fillStyle = accentColor;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(bx, by, badgeW, 42);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, badgeW, 42);
      ctx.fillStyle = textColor;
      ctx.fillText(badgeLabel, 512, by + 22);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = options.anisotropy ?? 4;
  return tex;
}

export function createInteractiveScreenTexture(options: {
  eyebrowHe: string;
  titleHe: string;
  subtitleHe: string;
  badgeText?: string;
  accentColor: string;
  statusColor: string;
  progressPct: number; // 0..1
  complete: boolean;
  locked?: boolean;
  ctaHe: string;
  variant: 'cinema' | 'task' | 'door' | 'workshop' | 'elevator' | 'guardian';
  anisotropy?: number;
}): THREE.CanvasTexture {
  const isWide = options.variant === 'cinema' || options.variant === 'guardian';
  const w = isWide ? 1024 : 512;
  const h = isWide ? 512 : 384;
  const [canvas, ctx] = makeCanvas(w, h);
  if (ctx) {
    const {
      eyebrowHe,
      titleHe,
      subtitleHe,
      badgeText,
      accentColor,
      statusColor,
      progressPct,
      complete,
      locked = false,
      ctaHe,
      variant,
    } = options;

    // Deep studio screen gradient
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#07111f');
    grad.addColorStop(1, complete ? '#05291f' : locked ? '#111827' : '#0f1f3a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle technical grid lines on screen
    ctx.strokeStyle = complete ? '#10b981' : accentColor;
    ctx.globalAlpha = 0.08;
    ctx.lineWidth = 1;
    const step = isWide ? 48 : 36;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Outer glowing bezel frame inside canvas
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = isWide ? 10 : 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Top status stripe
    ctx.fillStyle = statusColor;
    ctx.fillRect(10, 10, w - 20, isWide ? 14 : 10);

    // Status pill top-left
    const pillText = complete ? 'הושלם ✓' : locked ? 'נעול' : 'פעיל';
    ctx.font = `700 ${isWide ? 24 : 20}px "Heebo", system-ui, sans-serif`;
    const pillW = Math.max(isWide ? 130 : 98, ctx.measureText(pillText).width + 36);
    const pillH = isWide ? 44 : 36;
    ctx.fillStyle = statusColor;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(32, 38, pillW, pillH);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 38, pillW, pillH);
    ctx.fillStyle = complete ? '#6ee7b7' : locked ? '#cbd5e1' : '#f8fafc';
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, 32 + pillW / 2, 38 + pillH / 2 + 1);

    // Eyebrow top-right
    ctx.fillStyle = statusColor;
    ctx.textAlign = 'right';
    ctx.font = `700 ${isWide ? 26 : 22}px "Heebo", system-ui, sans-serif`;
    ctx.fillText(truncateText(ctx, eyebrowHe, w - pillW - 90), w - 34, 60);

    // Center visual emblem for cinema screens
    if (variant === 'cinema') {
      const cx = 180;
      const cy = h * 0.52;
      ctx.beginPath();
      ctx.arc(cx, cy, 86, 0, Math.PI * 2);
      ctx.fillStyle = complete ? 'rgba(16,185,129,0.22)' : 'rgba(56,189,248,0.2)';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = statusColor;
      ctx.stroke();

      if (complete) {
        // Checkmark
        ctx.strokeStyle = '#6ee7b7';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 34, cy + 4);
        ctx.lineTo(cx - 8, cy + 30);
        ctx.lineTo(cx + 38, cy - 26);
        ctx.stroke();
      } else {
        // Play triangle
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(cx - 24, cy - 38);
        ctx.lineTo(cx + 42, cy);
        ctx.lineTo(cx - 24, cy + 38);
        ctx.closePath();
        ctx.fill();
      }

      // Main Hebrew title right side
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 50px "Heebo", system-ui, sans-serif';
      ctx.fillText(truncateText(ctx, titleHe, w - 330), w - 38, 175);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 30px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif';
      ctx.fillText(truncateText(ctx, subtitleHe, w - 330), w - 38, 240);

      if (badgeText) {
        ctx.direction = 'ltr';
        ctx.font = '700 24px "JetBrains Mono", ui-monospace, monospace';
        const bw = Math.min(540, ctx.measureText(badgeText).width + 44);
        ctx.fillStyle = 'rgba(15,23,42,0.85)';
        ctx.fillRect(w - 38 - bw, 282, bw, 46);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(w - 38 - bw, 282, bw, 46);
        ctx.fillStyle = '#bae6fd';
        ctx.textAlign = 'center';
        ctx.fillText(truncateText(ctx, badgeText, bw - 20), w - 38 - bw / 2, 306);
      }
    } else {
      // Compact centered display for task / door / workshop / elevator / guardian
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      const titleSize = isWide ? 48 : 38;
      ctx.font = `800 ${titleSize}px "Heebo", system-ui, sans-serif`;
      ctx.fillText(truncateText(ctx, titleHe, w - 60), w / 2, h * 0.42);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = `500 ${isWide ? 28 : 23}px "IBM Plex Sans Hebrew", "Heebo", system-ui, sans-serif`;
      ctx.fillText(truncateText(ctx, subtitleHe, w - 60), w / 2, h * 0.56);

      if (badgeText) {
        ctx.direction = 'ltr';
        ctx.font = `700 ${isWide ? 24 : 20}px "JetBrains Mono", ui-monospace, monospace`;
        const bw = Math.min(w - 90, Math.max(140, ctx.measureText(badgeText).width + 40));
        const by = h * 0.65;
        ctx.fillStyle = 'rgba(2,6,23,0.75)';
        ctx.fillRect((w - bw) / 2, by, bw, 40);
        ctx.strokeStyle = statusColor;
        ctx.lineWidth = 2;
        ctx.strokeRect((w - bw) / 2, by, bw, 40);
        ctx.fillStyle = complete ? '#a7f3d0' : '#bae6fd';
        ctx.fillText(truncateText(ctx, badgeText, bw - 18), w / 2, by + 21);
      }
    }

    // Progress bar near bottom
    const barX = 36;
    const barW = w - 72;
    const barH = isWide ? 16 : 12;
    const barY = h - (isWide ? 96 : 74);
    ctx.fillStyle = 'rgba(148,163,184,0.2)';
    ctx.fillRect(barX, barY, barW, barH);
    const fillW = Math.max(0, Math.min(1, progressPct)) * barW;
    if (fillW > 0) {
      ctx.fillStyle = statusColor;
      ctx.fillRect(barX + barW - fillW, barY, fillW, barH);
    }

    // Interactive CTA footer bar
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = complete ? '#6ee7b7' : '#e0f2fe';
    ctx.font = `700 ${isWide ? 28 : 22}px "Heebo", system-ui, sans-serif`;
    ctx.fillText(truncateText(ctx, ctaHe, w - 60), w / 2, h - (isWide ? 42 : 34));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = options.anisotropy ?? 4;
  return tex;
}

