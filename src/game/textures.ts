import * as THREE from 'three';
import { ArenaId, DecalId } from '../types';
import { ARENAS } from '../data/presets';

export function createPitchTexture(arenaId: ArenaId, maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 1280; // Exact 1:1.25 aspect matching 96 x 120 octagonal arena
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isWinter = arenaId === 'winter';
  const isWasteland = arenaId === 'wasteland';

  // Helper to paint diagonal hazard stripes inside any rectangle
  const drawDiagonalStripes = (
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    color: string,
    stripeW: number,
    gapW: number,
    flip = false
  ) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.clip();
    ctx.fillStyle = color;
    const step = stripeW + gapW;
    const span = rw + rh;
    for (let d = -rh; d < span; d += step) {
      ctx.beginPath();
      if (!flip) {
        ctx.moveTo(rx + d, ry);
        ctx.lineTo(rx + d + stripeW, ry);
        ctx.lineTo(rx + d + stripeW - rh, ry + rh);
        ctx.lineTo(rx + d - rh, ry + rh);
      } else {
        ctx.moveTo(rx + d, ry);
        ctx.lineTo(rx + d + stripeW, ry);
        ctx.lineTo(rx + d + stripeW + rh, ry + rh);
        ctx.lineTo(rx + d + rh, ry + rh);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  // === 1. CRISP CHECKERED OLIVE-GREEN MOWED TURF GRID (matching reference photo) ===
  const cols = 10;
  const rows = 12;
  const cellW = w / cols;
  const cellH = h / rows;

  const baseA = isWinter ? '#dce9fa' : isWasteland ? '#876d3f' : '#557235';
  const baseB = isWinter ? '#c8daf5' : isWasteland ? '#735b33' : '#3f5726';
  const baseC = isWinter ? '#d2e2f7' : isWasteland ? '#7d6439' : '#4a652d';

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const parity = (r % 2) + (c % 2);
      ctx.fillStyle = parity === 0 ? baseA : parity === 2 ? baseB : baseC;
      ctx.fillRect(c * cellW, r * cellH, Math.ceil(cellW), Math.ceil(cellH));
    }
  }

  // Alternating lengthwise lanes for crisp depth matching the photo
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 === 0 ? 'rgba(255,255,235,0.045)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(c * cellW, 0, cellW, h);
  }

  // Subtle perimeter shading so painted shapes stay bright and crisp
  const edgeGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.34, w * 0.5, h * 0.5, h * 0.66);
  edgeGrad.addColorStop(0, 'rgba(255,255,245,0.04)');
  edgeGrad.addColorStop(0.76, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(10,16,8,0.20)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, w, h);

  // Fine organic turf grain
  if (isWinter) {
    for (let i = 0; i < 10000; i++) {
      ctx.fillStyle = Math.random() < 0.65 ? 'rgba(255,255,255,0.34)' : 'rgba(62,110,205,0.16)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 5);
    }
  } else {
    for (let i = 0; i < 7500; i++) {
      const gx = Math.random() * w;
      const gy = Math.random() * h;
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,220,0.03)' : 'rgba(15,20,8,0.04)';
      ctx.fillRect(gx, gy, 2, 4);
    }
  }

  // === 2. VIVID PAINTED TEAM ZONES (Orange top/-Z, Sky-Blue bottom/+Z) ===
  const orangeMain = isWinter ? 'rgba(249, 115, 22, 0.52)' : 'rgba(245, 130, 22, 0.58)';
  const orangeStripe = 'rgba(255, 138, 18, 0.86)';
  const orangeLine = 'rgba(255, 200, 108, 0.92)';

  const blueMain = isWinter ? 'rgba(24, 136, 255, 0.52)' : 'rgba(28, 150, 255, 0.58)';
  const blueStripe = 'rgba(38, 162, 255, 0.86)';
  const blueLine = 'rgba(148, 214, 255, 0.92)';

  // Penalty boxes (wide vivid painted rectangles matching the photo)
  const penW = w * 0.62;
  const penX = (w - penW) * 0.5;
  const penH = h * 0.168;
  const penTopY = h * 0.032;
  const penBotY = h - penTopY - penH;

  // Orange penalty box (-Z)
  ctx.fillStyle = orangeMain;
  ctx.fillRect(penX, penTopY, penW, penH);
  ctx.strokeStyle = orangeLine;
  ctx.lineWidth = 8;
  ctx.strokeRect(penX, penTopY, penW, penH);

  // Blue penalty box (+Z)
  ctx.fillStyle = blueMain;
  ctx.fillRect(penX, penBotY, penW, penH);
  ctx.strokeStyle = blueLine;
  ctx.lineWidth = 8;
  ctx.strokeRect(penX, penBotY, penW, penH);

  // Goal-mouth vivid diagonal hazard chevron aprons (right inside the goal lines)
  const apronW = w * 0.36;
  const apronX = (w - apronW) * 0.5;
  const apronH = h * 0.078;
  // Soft tinted backing so stripes stand out unmistakably
  ctx.fillStyle = 'rgba(245, 130, 22, 0.22)';
  ctx.fillRect(apronX, 0, apronW, apronH);
  ctx.fillStyle = 'rgba(28, 150, 255, 0.22)';
  ctx.fillRect(apronX, h - apronH, apronW, apronH);

  drawDiagonalStripes(apronX, 0, apronW * 0.5, apronH, orangeStripe, 22, 16, false);
  drawDiagonalStripes(w * 0.5, 0, apronW * 0.5, apronH, orangeStripe, 22, 16, true);
  drawDiagonalStripes(apronX, h - apronH, apronW * 0.5, apronH, blueStripe, 22, 16, true);
  drawDiagonalStripes(w * 0.5, h - apronH, apronW * 0.5, apronH, blueStripe, 22, 16, false);

  // Crisp chevron outer borders
  ctx.strokeStyle = orangeLine;
  ctx.lineWidth = 5;
  ctx.strokeRect(apronX, 0, apronW, apronH);
  ctx.strokeStyle = blueLine;
  ctx.strokeRect(apronX, h - apronH, apronW, apronH);

  // === 3. FOUR BOLD LENGTHWISE DIAGONAL-STRIPED BOOST LANES ===
  const laneW = w * 0.084;
  const laneLeftX = w * 0.205;
  const laneRightX = w - laneLeftX - laneW;
  const laneTopY = penTopY + penH + h * 0.016;
  const laneLen = h * 0.268;
  const laneBotY = h - laneTopY - laneLen;

  // Orange upper lanes (-Z)
  ctx.fillStyle = 'rgba(245, 130, 22, 0.16)';
  ctx.fillRect(laneLeftX, laneTopY, laneW, laneLen);
  ctx.fillRect(laneRightX, laneTopY, laneW, laneLen);
  drawDiagonalStripes(laneLeftX, laneTopY, laneW, laneLen, orangeStripe, 20, 18, false);
  drawDiagonalStripes(laneRightX, laneTopY, laneW, laneLen, orangeStripe, 20, 18, true);
  ctx.strokeStyle = orangeLine;
  ctx.lineWidth = 4;
  ctx.strokeRect(laneLeftX, laneTopY, laneW, laneLen);
  ctx.strokeRect(laneRightX, laneTopY, laneW, laneLen);

  // Blue lower lanes (+Z)
  ctx.fillStyle = 'rgba(28, 150, 255, 0.16)';
  ctx.fillRect(laneLeftX, laneBotY, laneW, laneLen);
  ctx.fillRect(laneRightX, laneBotY, laneW, laneLen);
  drawDiagonalStripes(laneLeftX, laneBotY, laneW, laneLen, blueStripe, 20, 18, true);
  drawDiagonalStripes(laneRightX, laneBotY, laneW, laneLen, blueStripe, 20, 18, false);
  ctx.strokeStyle = blueLine;
  ctx.lineWidth = 4;
  ctx.strokeRect(laneLeftX, laneBotY, laneW, laneLen);
  ctx.strokeRect(laneRightX, laneBotY, laneW, laneLen);

  // Vivid sidewall hazard border bands (Orange half / Blue half)
  const swW = 36;
  const swStartY = h * 0.25;
  const swHalfLen = h * 0.22;
  drawDiagonalStripes(18, swStartY, swW, swHalfLen, orangeStripe, 16, 14, false);
  drawDiagonalStripes(w - 18 - swW, swStartY, swW, swHalfLen, orangeStripe, 16, 14, true);
  drawDiagonalStripes(18, h - swStartY - swHalfLen, swW, swHalfLen, blueStripe, 16, 14, true);
  drawDiagonalStripes(w - 18 - swW, h - swStartY - swHalfLen, swW, swHalfLen, blueStripe, 16, 14, false);

  // Extremely faint turf scuff texture (keeps painted colors bright & razor-sharp!)
  if (!isWinter) {
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const scuffZones = [
      { cx: w * 0.5, cy: h * 0.12, rx: 160, ry: 70, n: 10 },
      { cx: w * 0.5, cy: h * 0.88, rx: 160, ry: 70, n: 10 },
      { cx: w * 0.5, cy: h * 0.5, rx: 95, ry: 95, n: 8 },
    ];
    for (const z of scuffZones) {
      for (let i = 0; i < z.n; i++) {
        const px = z.cx + (rand() - 0.5) * 2 * z.rx;
        const py = z.cy + (rand() - 0.5) * 2 * z.ry;
        const radX = 12 + rand() * 24;
        const radY = 8 + rand() * 18;
        ctx.fillStyle = `rgba(90, 68, 40, ${0.04 + rand() * 0.04})`;
        ctx.beginPath();
        ctx.ellipse(px, py, radX, radY, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // === 4. CRISP ROUNDED OCTAGONAL PERIMETER LINE & CENTER CREST ===
  const cutX = w * (14 / 96); // matches FIELD.CORNER_CUT / (2 * HALF_W)
  const cutY = h * (14 / 120); // matches FIELD.CORNER_CUT / (2 * HALF_L)
  const pad = 16;
  const rC = 28; // smooth corner rounding along octagon vertices

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cutX + rC, pad);
  ctx.lineTo(w - cutX - rC, pad);
  ctx.quadraticCurveTo(w - cutX, pad, w - cutX + rC * 0.7, pad + rC * 0.7);
  ctx.lineTo(w - pad - rC * 0.7, cutY - rC * 0.7);
  ctx.quadraticCurveTo(w - pad, cutY, w - pad, cutY + rC);
  ctx.lineTo(w - pad, h - cutY - rC);
  ctx.quadraticCurveTo(w - pad, h - cutY, w - pad - rC * 0.7, h - cutY + rC * 0.7);
  ctx.lineTo(w - cutX + rC * 0.7, h - pad - rC * 0.7);
  ctx.quadraticCurveTo(w - cutX, h - pad, w - cutX - rC, h - pad);
  ctx.lineTo(cutX + rC, h - pad);
  ctx.quadraticCurveTo(cutX, h - pad, cutX - rC * 0.7, h - pad - rC * 0.7);
  ctx.lineTo(pad + rC * 0.7, h - cutY + rC * 0.7);
  ctx.quadraticCurveTo(pad, h - cutY, pad, h - cutY - rC);
  ctx.lineTo(pad, cutY + rC);
  ctx.quadraticCurveTo(pad, cutY, pad + rC * 0.7, cutY - rC * 0.7);
  ctx.lineTo(cutX - rC * 0.7, pad + rC * 0.7);
  ctx.quadraticCurveTo(cutX, pad, cutX + rC, pad);
  ctx.closePath();
  ctx.stroke();

  // Midfield line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(pad, h * 0.5);
  ctx.lineTo(w - pad, h * 0.5);
  ctx.stroke();

  // Large outer center circle
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, 168, 0, Math.PI * 2);
  ctx.stroke();

  // Iconic bold split Orange / Blue inner center ring crest
  ctx.lineWidth = 34;
  ctx.strokeStyle = orangeStripe;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, 76, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = blueStripe;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, 76, 0, Math.PI);
  ctx.stroke();

  // Crisp inner center ring & split crest dot
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, 59, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.80)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, 93, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = orangeStripe;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, 28, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = blueStripe;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, 28, 0, Math.PI);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, 16, 0, Math.PI * 2);
  ctx.fill();

  // Crisp penalty box tick marks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - 125, penTopY + penH);
  ctx.lineTo(w * 0.5 - 125, penTopY + penH + 24);
  ctx.moveTo(w * 0.5 + 125, penTopY + penH);
  ctx.lineTo(w * 0.5 + 125, penTopY + penH + 24);
  ctx.moveTo(w * 0.5 - 125, penBotY);
  ctx.lineTo(w * 0.5 - 125, penBotY - 24);
  ctx.moveTo(w * 0.5 + 125, penBotY);
  ctx.lineTo(w * 0.5 + 125, penBotY - 24);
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
