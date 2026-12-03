import * as THREE from 'three';
import type { CourtStyle } from '../types/scene';

export const COURT_WIDTH = 14; // X: -7 to +7
export const COURT_LENGTH = 22; // Z: -11 to +11
export const GOAL_WIDTH = 3.2;
export const GOAL_HEIGHT = 1.9;
export const GOAL_DEPTH = 1.1;

function configureColorTexture(tex: THREE.CanvasTexture, anisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCourtTexture(style: CourtStyle, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Note: Plane rotated -PI/2 around X and maybe Y so width maps to length
  // Let's draw with X = along court length (2048 -> 22m), Y = along court width (1024 -> 14m)
  const W = canvas.width;
  const H = canvas.height;

  const palettes: Record<
    CourtStyle,
    { outer: string; inner: string; box: string; line: string; accent: string }
  > = {
    'futsal-blue': {
      outer: '#1e3a5f',
      inner: '#2563eb',
      box: '#1d4ed8',
      line: '#f8fafc',
      accent: '#38bdf8',
    },
    terracotta: {
      outer: '#334155',
      inner: '#c2593f',
      box: '#a84730',
      line: '#f8fafc',
      accent: '#fb923c',
    },
    hardwood: {
      outer: '#292524',
      inner: '#d4a373',
      box: '#bc8a5f',
      line: '#fefce8',
      accent: '#991b1b',
    },
  };

  const p = palettes[style];

  // Outer run-off apron
  ctx.fillStyle = p.outer;
  ctx.fillRect(0, 0, W, H);

  // Subtle surface grain / hardwood planks
  if (style === 'hardwood') {
    const plankH = 24;
    for (let y = 0; y < H; y += plankH) {
      const shade = ((y / plankH) % 3) * 6 - 6;
      ctx.fillStyle = `rgba(120, 72, 30, ${0.06 + (shade > 0 ? 0.03 : 0)})`;
      ctx.fillRect(0, y, W, plankH - 1);
      ctx.fillStyle = 'rgba(60, 30, 10, 0.14)';
      ctx.fillRect(0, y + plankH - 1, W, 1);
    }
  } else {
    // Acrylic court micro-speckle
    for (let i = 0; i < 6500; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 28473.1234) % 1;
      const px = Math.abs(x) * W;
      const py = Math.abs(y) * H;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(px, py, 2, 2);
    }
  }

  // Playing field bounds inside texture (leave ~6% run-off margin)
  const padX = Math.round(W * 0.06);
  const padY = Math.round(H * 0.07);
  const fieldW = W - padX * 2;
  const fieldH = H - padY * 2;

  ctx.fillStyle = p.inner;
  ctx.fillRect(padX, padY, fieldW, fieldH);

  // Re-apply subtle plank or grain over inner playing surface
  if (style === 'hardwood') {
    const plankH = 24;
    for (let y = padY; y < padY + fieldH; y += plankH) {
      const idx = Math.floor(y / plankH);
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,245,220,0.06)' : 'rgba(90,50,20,0.06)';
      ctx.fillRect(padX, y, fieldW, plankH - 1);
      // Plank joints
      const jointOffset = (idx * 173) % 240;
      for (let x = padX + jointOffset; x < padX + fieldW; x += 240) {
        ctx.fillStyle = 'rgba(70, 35, 12, 0.14)';
        ctx.fillRect(x, y, 2, plankH);
      }
    }
  }

  // Center circle fill tint
  const cx = W / 2;
  const cy = H / 2;
  const centerRadius = fieldH * 0.19;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, centerRadius, 0, Math.PI * 2);
  ctx.fillStyle = p.box;
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.restore();

  // Penalty areas (semi-circles / futsal arcs)
  const penRadius = fieldH * 0.28;
  ctx.save();
  ctx.fillStyle = p.box;
  ctx.globalAlpha = 0.65;

  // Left goal area
  ctx.beginPath();
  ctx.arc(padX, cy, penRadius, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();

  // Right goal area
  ctx.beginPath();
  ctx.arc(padX + fieldW, cy, penRadius, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp White Court Lines
  ctx.strokeStyle = p.line;
  ctx.fillStyle = p.line;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer perimeter
  ctx.strokeRect(padX, padY, fieldW, fieldH);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(cx, padY);
  ctx.lineTo(cx, padY + fieldH);
  ctx.stroke();

  // Center circle & center dot
  ctx.beginPath();
  ctx.arc(cx, cy, centerRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();

  // Left penalty arc
  ctx.beginPath();
  ctx.arc(padX, cy, penRadius, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  // Right penalty arc
  ctx.beginPath();
  ctx.arc(padX + fieldW, cy, penRadius, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  // Penalty spots
  ctx.beginPath();
  ctx.arc(padX + fieldW * 0.14, cy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + fieldW * 0.86, cy, 9, 0, Math.PI * 2);
  ctx.fill();

  // Corner arcs
  const cornerR = 34;
  ctx.beginPath();
  ctx.arc(padX, padY, cornerR, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + fieldW, padY, cornerR, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + fieldW, padY + fieldH, cornerR, Math.PI, (Math.PI * 3) / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, padY + fieldH, cornerR, -Math.PI / 2, 0);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  return configureColorTexture(texture, anisotropy);
}

export function createSoccerBallTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Clean synthetic leather base
  ctx.fillStyle = '#f5f5f4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle panel grid lines
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  const cols = 8;
  const rows = 4;
  const cellW = canvas.width / cols;
  const cellH = canvas.height / rows;

  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * cellH);
    ctx.lineTo(canvas.width, r * cellH);
    ctx.stroke();
  }

  // Draw crisp pentagon motifs in spherical UV layout
  const drawPentagon = (cx: number, cy: number, radius: number, fill: string) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const angle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Seam rays radiating from pentagon corners
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) {
      const angle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      ctx.lineTo(cx + Math.cos(angle) * (radius * 1.95), cy + Math.sin(angle) * (radius * 1.95));
      ctx.stroke();
    }
  };

  // Top & bottom polar pentagons
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, canvas.width, 46);
  ctx.fillRect(0, canvas.height - 46, canvas.width, 46);

  // Equatorial bands of pentagons
  for (let i = 0; i < 5; i++) {
    const x1 = (i + 0.5) * (canvas.width / 5);
    drawPentagon(x1, canvas.height * 0.34, 42, '#18181b');

    const x2 = ((i + 1) % 5) * (canvas.width / 5);
    drawPentagon(x2, canvas.height * 0.66, 42, '#18181b');
    if (i === 0) {
      drawPentagon(0, canvas.height * 0.66, 42, '#18181b');
      drawPentagon(canvas.width, canvas.height * 0.66, 42, '#18181b');
    }
  }

  // Sport accent stripes on white panels
  ctx.fillStyle = '#ef4444';
  for (let i = 0; i < 5; i++) {
    const x = (i + 0.5) * (canvas.width / 5);
    ctx.beginPath();
    ctx.arc(x, canvas.height * 0.66, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return configureColorTexture(texture, anisotropy);
}

export function createBasketballTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Pebbled rubber dots
  for (let i = 0; i < 5000; i++) {
    const rx = Math.abs((Math.sin(i * 19.13) * 9123.4) % 1) * canvas.width;
    const ry = Math.abs((Math.sin(i * 47.71) * 4829.7) % 1) * canvas.height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.1)' : 'rgba(255,210,160,0.08)';
    ctx.fillRect(rx, ry, 2, 2);
  }

  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 10;

  // Equator seam
  ctx.beginPath();
  ctx.moveTo(0, canvas.height / 2);
  ctx.lineTo(canvas.width, canvas.height / 2);
  ctx.stroke();

  // Vertical meridian seams
  ctx.beginPath();
  ctx.moveTo(canvas.width * 0.25, 0);
  ctx.lineTo(canvas.width * 0.25, canvas.height);
  ctx.moveTo(canvas.width * 0.75, 0);
  ctx.lineTo(canvas.width * 0.75, canvas.height);
  ctx.stroke();

  // Curved side ribs
  ctx.beginPath();
  ctx.ellipse(canvas.width * 0.5, canvas.height * 0.5, canvas.width * 0.22, canvas.height * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return configureColorTexture(texture, anisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
  grad.addColorStop(0.5, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function createNetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.lineWidth = 4;

  const step = 32;
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.needsUpdate = true;
  return tex;
}

export function createParkGroundTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7ba066';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4000; i++) {
    const x = Math.abs((Math.sin(i * 17.31) * 9481.2) % 1) * 512;
    const y = Math.abs((Math.sin(i * 53.17) * 3194.8) % 1) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(30, 58, 28, 0.07)';
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return configureColorTexture(tex, anisotropy);
}
