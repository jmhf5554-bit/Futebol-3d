import * as THREE from 'three';
import type { CourtStyle } from '../types/scene';

export const COURT_WIDTH = 14; // X: -7 to +7
export const COURT_LENGTH = 22; // Z: -11 to +11
export const GOAL_WIDTH = 3.2;
export const GOAL_HEIGHT = 1.9;
export const GOAL_DEPTH = 1.1;

function configureColorTexture(tex: THREE.CanvasTexture, anisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(anisotropy, 4);
  tex.needsUpdate = true;
  return tex;
}

export function createCourtTexture(style: CourtStyle, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const W = canvas.width;
  const H = canvas.height;

  const palettes: Record<
    CourtStyle,
    { outer: string; inner: string; box: string; line: string }
  > = {
    'futsal-blue': {
      outer: '#1e3a5f',
      inner: '#2563eb',
      box: '#1d4ed8',
      line: '#f8fafc',
    },
    terracotta: {
      outer: '#334155',
      inner: '#c2593f',
      box: '#a84730',
      line: '#f8fafc',
    },
    hardwood: {
      outer: '#292524',
      inner: '#d4a373',
      box: '#bc8a5f',
      line: '#fefce8',
    },
  };

  const p = palettes[style];

  // Outer run-off apron
  ctx.fillStyle = p.outer;
  ctx.fillRect(0, 0, W, H);

  // Playing field bounds inside texture (leave ~6% run-off margin)
  const padX = Math.round(W * 0.06);
  const padY = Math.round(H * 0.07);
  const fieldW = W - padX * 2;
  const fieldH = H - padY * 2;

  ctx.fillStyle = p.inner;
  ctx.fillRect(padX, padY, fieldW, fieldH);

  // Lightweight surface texture
  if (style === 'hardwood') {
    const plankH = 14;
    for (let y = padY; y < padY + fieldH; y += plankH) {
      const idx = Math.floor(y / plankH);
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,245,220,0.06)' : 'rgba(90,50,20,0.06)';
      ctx.fillRect(padX, y, fieldW, plankH - 1);
      ctx.fillStyle = 'rgba(70, 35, 12, 0.12)';
      ctx.fillRect(padX, y + plankH - 1, fieldW, 1);
    }
  } else {
    for (let i = 0; i < 650; i++) {
      const px = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * W;
      const py = Math.abs((Math.sin(i * 78.233) * 28473.1234) % 1) * H;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(px, py, 2, 2);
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

  // Penalty areas
  const penRadius = fieldH * 0.28;
  ctx.save();
  ctx.fillStyle = p.box;
  ctx.globalAlpha = 0.65;

  ctx.beginPath();
  ctx.arc(padX, cy, penRadius, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(padX + fieldW, cy, penRadius, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp White Court Lines
  ctx.strokeStyle = p.line;
  ctx.fillStyle = p.line;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeRect(padX, padY, fieldW, fieldH);

  ctx.beginPath();
  ctx.moveTo(cx, padY);
  ctx.lineTo(cx, padY + fieldH);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, centerRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(padX, cy, penRadius, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(padX + fieldW, cy, penRadius, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(padX + fieldW * 0.14, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + fieldW * 0.86, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const cornerR = 17;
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
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f5f5f4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  const rows = 4;
  const cellH = canvas.height / rows;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * cellH);
    ctx.lineTo(canvas.width, r * cellH);
    ctx.stroke();
  }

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
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const angle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      ctx.lineTo(cx + Math.cos(angle) * (radius * 1.95), cy + Math.sin(angle) * (radius * 1.95));
      ctx.stroke();
    }
  };

  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, canvas.width, 23);
  ctx.fillRect(0, canvas.height - 23, canvas.width, 23);

  for (let i = 0; i < 5; i++) {
    const x1 = (i + 0.5) * (canvas.width / 5);
    drawPentagon(x1, canvas.height * 0.34, 21, '#18181b');

    const x2 = ((i + 1) % 5) * (canvas.width / 5);
    drawPentagon(x2, canvas.height * 0.66, 21, '#18181b');
    if (i === 0) {
      drawPentagon(0, canvas.height * 0.66, 21, '#18181b');
      drawPentagon(canvas.width, canvas.height * 0.66, 21, '#18181b');
    }
  }

  ctx.fillStyle = '#ef4444';
  for (let i = 0; i < 5; i++) {
    const x = (i + 0.5) * (canvas.width / 5);
    ctx.beginPath();
    ctx.arc(x, canvas.height * 0.66, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return configureColorTexture(texture, anisotropy);
}

export function createBasketballTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 500; i++) {
    const rx = Math.abs((Math.sin(i * 19.13) * 9123.4) % 1) * canvas.width;
    const ry = Math.abs((Math.sin(i * 47.71) * 4829.7) % 1) * canvas.height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.1)' : 'rgba(255,210,160,0.08)';
    ctx.fillRect(rx, ry, 2, 2);
  }

  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 5;

  ctx.beginPath();
  ctx.moveTo(0, canvas.height / 2);
  ctx.lineTo(canvas.width, canvas.height / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(canvas.width * 0.25, 0);
  ctx.lineTo(canvas.width * 0.25, canvas.height);
  ctx.moveTo(canvas.width * 0.75, 0);
  ctx.lineTo(canvas.width * 0.75, canvas.height);
  ctx.stroke();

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
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.5, 'rgba(15, 23, 42, 0.2)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function createNetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.82)';
  ctx.lineWidth = 2.5;

  const step = 16;
  for (let i = 0; i <= 128; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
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
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7ba066';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 360; i++) {
    const x = Math.abs((Math.sin(i * 17.31) * 9481.2) % 1) * 256;
    const y = Math.abs((Math.sin(i * 53.17) * 3194.8) % 1) * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(30, 58, 28, 0.07)';
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return configureColorTexture(tex, anisotropy);
}
