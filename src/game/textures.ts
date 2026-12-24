import * as THREE from 'three';
import { ArenaId, DecalId } from '../types';
import { ARENAS } from '../data/presets';

export function createPitchTexture(arenaId: ArenaId, maxAniso: number): THREE.CanvasTexture {
  const arena = ARENAS.find((a) => a.id === arenaId) || ARENAS[0];
  const w = 1024;
  const h = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Mowed stripes base
  const isWinter = arenaId === 'winter';
  const stripes = 16;
  const stripeH = h / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? arena.grassA : arena.grassB;
    ctx.fillRect(0, i * stripeH, w, stripeH);
  }

  if (isWinter) {
    // Frosty icy blue left shadow wash + crisp bright white snow patch across center
    const frostGrad = ctx.createRadialGradient(w * 0.56, h * 0.52, 40, w * 0.45, h * 0.5, w * 0.72);
    frostGrad.addColorStop(0, 'rgba(248, 252, 255, 0.92)');
    frostGrad.addColorStop(0.5, 'rgba(216, 232, 250, 0.72)');
    frostGrad.addColorStop(1, 'rgba(34, 78, 178, 0.55)');
    ctx.fillStyle = frostGrad;
    ctx.fillRect(0, 0, w, h);

    // Dense frosted grass blades texture
    for (let i = 0; i < 12000; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillStyle = Math.random() < 0.65 ? 'rgba(255,255,255,0.42)' : 'rgba(62,110,205,0.22)';
      ctx.fillRect(x, y, 2, 5);
    }
  } else {
    // Subtle grain noise for realistic turf
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillRect(x, y, 2, 4);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.04)';
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillRect(x, y, 2, 3);
    }
  }

  // Subtle endzone team tint washes
  const northGrad = ctx.createLinearGradient(0, 0, 0, h * 0.24);
  northGrad.addColorStop(0, 'rgba(255, 118, 0, 0.34)');
  northGrad.addColorStop(1, 'rgba(255, 118, 0, 0)');
  ctx.fillStyle = northGrad;
  ctx.fillRect(0, 0, w, h * 0.24);

  const southGrad = ctx.createLinearGradient(0, h, 0, h * 0.76);
  southGrad.addColorStop(0, 'rgba(0, 148, 255, 0.34)');
  southGrad.addColorStop(1, 'rgba(0, 148, 255, 0)');
  ctx.fillStyle = southGrad;
  ctx.fillRect(0, h * 0.76, w, h * 0.24);

  // Subtle hex tech grid pattern in center circle area
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  for (let x = 32; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp field lines
  ctx.strokeStyle = 'rgba(245, 250, 255, 0.85)';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Midfield line
  ctx.beginPath();
  ctx.moveTo(24, h / 2);
  ctx.lineTo(w - 24, h / 2);
  ctx.stroke();

  // Center circle & RL geometric crest ring
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 148, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
  ctx.fill();

  // Goal boxes (Orange top/-Z, Blue bottom/+Z)
  ctx.strokeStyle = 'rgba(255, 200, 140, 0.9)';
  ctx.lineWidth = 8;
  ctx.strokeRect(w / 2 - 220, 24, 440, 180);
  ctx.strokeRect(w / 2 - 120, 24, 240, 82);

  ctx.strokeStyle = 'rgba(155, 222, 255, 0.9)';
  ctx.strokeRect(w / 2 - 220, h - 204, 440, 180);
  ctx.strokeRect(w / 2 - 120, h - 106, 240, 82);

  // Painted subtle team logos inside penalty arcs
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(w / 2, 204, 80, 0, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h - 204, 80, Math.PI, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function createBallTexture(isPuck: boolean, maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (isPuck) {
    ctx.fillStyle = '#181c24';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, h * 0.42, w, h * 0.16);
  } else {
    // Brushed metallic titanium base
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#eef4fa');
    grad.addColorStop(0.5, '#cbd5e1');
    grad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Classic Rocket League armored hexagon / panel seams
    const rows = 5;
    const cols = 10;
    const cw = w / cols;
    const ch = h / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + (r % 2) * 0.5) * cw;
        const cy = (r + 0.5) * ch;
        const rad = cw * 0.44;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + Math.PI / 6;
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = (r + c) % 3 === 0 ? '#1e293b' : '#e2e8f0';
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();

        // Inner chamfer rivet highlight
        ctx.lineWidth = 2;
        ctx.strokeStyle = (r + c) % 3 === 0 ? '#38bdf8' : 'rgba(255,255,255,0.65)';
        ctx.stroke();
      }
    }

    // Glowing equator band for high-speed visibility
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, h / 2 - 12, w, 24);
    ctx.fillStyle = '#ff7b00';
    ctx.fillRect(0, h / 2 - 4, w / 2, 8);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(w / 2, h / 2 - 4, w / 2, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function createCarLiveryTexture(
  primaryHex: string,
  accentHex: string,
  decal: DecalId,
  maxAniso: number
): THREE.CanvasTexture {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  // Primary glossy base paint
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, s, s);

  // Subtle metallic sheen gradient
  const grad = ctx.createLinearGradient(0, 0, s, s);
  grad.addColorStop(0, 'rgba(255,255,255,0.14)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  ctx.fillStyle = accentHex;
  ctx.strokeStyle = accentHex;

  if (decal === 'stripes') {
    // Classic twin racing stripes
    ctx.fillRect(s * 0.37, 0, s * 0.1, s);
    ctx.fillRect(s * 0.53, 0, s * 0.1, s);
    ctx.fillRect(s * 0.33, 0, s * 0.02, s);
    ctx.fillRect(s * 0.65, 0, s * 0.02, s);
  } else if (decal === 'flames') {
    // Aggressive flame tongues sweeping backward
    for (let i = 0; i < 6; i++) {
      const yBase = 40 + i * 76;
      ctx.beginPath();
      ctx.moveTo(0, yBase);
      ctx.quadraticCurveTo(s * 0.35, yBase - 34, s * 0.72, yBase + 6);
      ctx.quadraticCurveTo(s * 0.38, yBase + 28, 0, yBase + 46);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s, 0);
    ctx.lineTo(s * 0.4, s * 0.25);
    ctx.lineTo(0, s * 0.12);
    ctx.closePath();
    ctx.fill();
  } else if (decal === 'lightning') {
    // Crisp jagged lightning bolts
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.25);
    ctx.lineTo(s * 0.28, s * 0.36);
    ctx.lineTo(s * 0.22, s * 0.48);
    ctx.lineTo(s * 0.62, s * 0.42);
    ctx.lineTo(s * 0.55, s * 0.58);
    ctx.lineTo(s, s * 0.72);
    ctx.stroke();

    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.78);
    ctx.lineTo(s * 0.35, s * 0.66);
    ctx.lineTo(s * 0.45, s * 0.76);
    ctx.lineTo(s, s * 0.55);
    ctx.stroke();
  } else if (decal === 'tech') {
    // Futuristic hexagonal matrix
    ctx.lineWidth = 5;
    const rad = 38;
    for (let y = 0; y <= s + rad; y += rad * 1.65) {
      for (let x = 0; x <= s + rad; x += rad * 1.9) {
        const ox = Math.floor(y / (rad * 1.65)) % 2 === 0 ? 0 : rad * 0.95;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const px = x + ox + Math.cos(a) * (rad * 0.8);
          const py = y + Math.sin(a) * (rad * 0.8);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        if ((x + y) % 3 === 0) {
          ctx.globalAlpha = 0.28;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.68)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createHexWallTexture(maxAniso: number): THREE.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(180, 224, 255, 0.22)';
  ctx.lineWidth = 2;
  const r = 32;
  for (let row = -1; row < 10; row++) {
    for (let col = -1; col < 10; col++) {
      const cx = col * r * 1.732 + (row % 2 === 0 ? 0 : r * 0.866);
      const cy = row * r * 1.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

export function createSkyDomeTexture(topHex: string, horizonHex: string): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.52, horizonHex);
  grad.addColorStop(0.65, horizonHex);
  grad.addColorStop(1, '#09111f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Distant atmospheric stars / subtle glow clouds near top
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h * 0.36;
    const rad = Math.random() < 0.8 ? 1 : 1.7;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
