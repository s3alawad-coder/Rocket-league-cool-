export interface RingNode {
  index: number;
  x: number;
  y: number;
  z: number;
  yaw: number; // tangent facing direction (0 = -Z)
  radius: number;
  isFinish: boolean;
  isPad: boolean; // floating checkpoint / launch landing deck beneath this ring
}

export interface RingsLevelData {
  level: number;
  rings: RingNode[];
  trackPoints: { x: number; y: number; z: number; yaw: number; width: number }[];
  skyColor: string;
  ringColor: string;
}

function seededRand(seed: number): () => number {
  let s = (seed * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates 100 deterministic, progressive AERIAL Rings levels.
 * Every course starts on a launch runway, then floats high in the sky
 * progressing mostly forward (-Z) with smooth curving left/right turns and elevation waves
 * designed for crisp rocket-boost aerial flying.
 */
export function generateRingsLevel(levelNum: number): RingsLevelData {
  const level = Math.max(1, Math.min(100, Math.round(levelNum)));
  const rand = seededRand(level * 7919 + 42);
  const progress = (level - 1) / 99; // 0..1

  const ringCount = Math.min(18, 6 + Math.floor(progress * 12));
  const ringRadius = Math.max(5.0, 7.6 - progress * 2.4);
  const turnAmplitude = 0.22 + progress * 0.44;
  const stepDist = 28 + progress * 10;

  const rings: RingNode[] = [];
  const trackPoints: RingsLevelData['trackPoints'] = [];

  let x = 0;
  let y = 5.5;
  let z = -6;
  let yaw = 0; // 0 = -Z straight forward

  // Launch runway pad at ground level (y = 0)
  trackPoints.push({ x: 0, y: 0, z: 10, yaw: 0, width: 16 });
  trackPoints.push({ x: 0, y: 0, z: -18, yaw: 0, width: 16 });

  for (let i = 0; i < ringCount; i++) {
    // Mostly forward with smooth left/right aerial curves (never folds backwards)
    const rawTurn =
      i === 0
        ? 0
        : Math.sin(i * (0.9 + progress * 0.48) + level * 0.65) * turnAmplitude +
          (rand() - 0.5) * 0.14;
    yaw = Math.max(-0.72, Math.min(0.72, rawTurn));

    // Advance forward (-Z) and turn sideways
    const dx = -Math.sin(yaw) * stepDist;
    const dz = -Math.cos(yaw) * stepDist;
    x += dx;
    z += dz;

    // Floating aerial elevation curve: climb into the sky, dip & soar through rings
    if (i === 0) {
      y = 6.2; // welcoming first floating takeoff ring right ahead of runway
    } else {
      const wave =
        Math.sin(i * (0.85 + progress * 0.35) + level * 0.4) * (3.5 + progress * 8.0) +
        (rand() - 0.5) * (1.8 + progress * 2.8);
      const baseAlt = 8.5 + progress * 11.5;
      y = Math.max(5.5, Math.min(34, baseAlt + wave));
    }

    const isFinish = i === ringCount - 1;
    const isPad = isFinish || i % 4 === 3;

    rings.push({
      index: i,
      x,
      y,
      z,
      yaw,
      radius: isFinish ? ringRadius + 1.5 : ringRadius,
      isFinish,
      isPad,
    });

    trackPoints.push({
      x,
      y,
      z,
      yaw,
      width: 14,
    });
  }

  // Clean sporty sky palettes rotating every 20 levels
  const tier = Math.floor((level - 1) / 20);
  const palettes = [
    { sky: '#0c2d5c', ring: '#38bdf8' },
    { sky: '#08384c', ring: '#2dd4bf' },
    { sky: '#1e2f48', ring: '#f59e0b' },
    { sky: '#133060', ring: '#22c55e' },
    { sky: '#1b2640', ring: '#fb923c' },
  ];
  const pal = palettes[tier % palettes.length];

  return {
    level,
    rings,
    trackPoints,
    skyColor: pal.sky,
    ringColor: pal.ring,
  };
}

export const TOTAL_RINGS_LEVELS = 100;
