import * as THREE from 'three';
import { CarVisualRig } from './carBuilder';

export const SUPPORTED_3D_EXTENSIONS = [
  'glb',
  'gltf',
  'fbx',
  'obj',
  'stl',
  'dae',
  'ply',
  '3mf',
  'usdz',
  'amf',
  'wrl',
  'vrml',
  'vtk',
] as const;

export const SUPPORTED_3D_ACCEPT = SUPPORTED_3D_EXTENSIONS.map((ext) => `.${ext}`).join(',');

export const CUSTOM_NODE_NAME = '__custom_glb_car__';

export type CarMeshRole = 'body' | 'accent' | 'wheel' | 'glass' | 'light' | 'trim';
export type CustomColorMode = 'auto' | 'full' | 'original';

export interface ScannedPartInfo {
  id: string;
  name: string;
  autoRole: CarMeshRole;
  role: CarMeshRole;
  volumePct: number;
  hasTexture: boolean;
}

export interface CarScanReport {
  totalMeshes: number;
  bodyCount: number;
  accentCount: number;
  keptOriginalCount: number;
  primaryHex: string;
  accentHex: string;
  mode: CustomColorMode;
  parts: ScannedPartInfo[];
}

interface OriginalMaterialBackup {
  material: THREE.Material | THREE.Material[];
  role: CarMeshRole;
  partId: string;
  partName: string;
  volumePct: number;
  hasTexture: boolean;
}

function createDefaultPaintMat(color = '#ff7b00'): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.42,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
}

function getExt(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

function decodeText(buffer: ArrayBuffer): string {
  return new TextDecoder('utf-8').decode(buffer);
}

function hexToSrgbBytes(hex: string): [number, number, number] {
  const c = new THREE.Color(hex || '#ff7b00');
  const rgb = { r: 0, g: 0, b: 0 };
  c.getRGB(rgb, THREE.SRGBColorSpace);
  return [
    Math.round(THREE.MathUtils.clamp(rgb.r, 0, 1) * 255),
    Math.round(THREE.MathUtils.clamp(rgb.g, 0, 1) * 255),
    Math.round(THREE.MathUtils.clamp(rgb.b, 0, 1) * 255),
  ];
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 1e-5) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function hueDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0 || 1e-5), 0, 1);
  return t * t * (3 - 2 * t);
}

function classifyMeshAutoRole(
  mesh: THREE.Mesh,
  carBox: THREE.Box3,
  carSize: THREE.Vector3
): CarMeshRole {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const combinedName = `${mesh.name || ''} ${mesh.parent?.name || ''} ${mat?.name || ''}`.toLowerCase();

  const meshBox = new THREE.Box3().setFromObject(mesh);
  const mSize = new THREE.Vector3();
  const mCenter = new THREE.Vector3();
  meshBox.getSize(mSize);
  meshBox.getCenter(mCenter);

  const carVol = Math.max(carSize.x * carSize.y * carSize.z, 1e-5);
  const meshVol = mSize.x * mSize.y * mSize.z;
  const volRatio = meshVol / carVol;
  const isMajorShell = volRatio > 0.22;

  // Transparent glass / windshield
  const std = mat as THREE.MeshStandardMaterial | undefined;
  const isTransparent = Boolean(std?.transparent && (std?.opacity ?? 1) < 0.85);
  if (
    isTransparent ||
    /(glass|windshield|window|visor|screen|canopy_glass|mirror_glass|زجاج|شباك)/i.test(combinedName)
  ) {
    return 'glass';
  }

  // Headlights / taillights / brake lights
  const hasStrongEmissive =
    std?.emissive &&
    (std.emissive.r + std.emissive.g + std.emissive.b > 0.9) &&
    (std.emissiveIntensity ?? 1) > 0.6;
  if (
    hasStrongEmissive ||
    /(headlight|taillight|brake|lamp|bulb|indicator|blinker|neon|glow|led|light_front|light_rear|لمبة|اضاءة|مصباح)/i.test(
      combinedName
    )
  ) {
    return 'light';
  }

  // Wheels, tires, rims, brakes, suspension
  const relY = (mCenter.y - carBox.min.y) / Math.max(carSize.y, 1e-5);
  if (
    !isMajorShell &&
    (/(wheel|tire|tyre|rim|hubcap|caliper|brake_disc|rotor|spokes|axle|عجل|كفر|جنط)/i.test(combinedName) ||
      (relY < 0.26 && volRatio < 0.08 && Math.abs(mCenter.x - (carBox.min.x + carSize.x * 0.5)) > carSize.x * 0.28))
  ) {
    return 'wheel';
  }

  // Accent / stripe / spoiler / racing trim
  if (
    /(stripe|decal|accent|livery|spoiler|wing|diffuser|splitter|vent|scoop|intake|hood_vent|canard|skirt|secondary|جناح|خط)/i.test(
      combinedName
    )
  ) {
    return 'accent';
  }

  // Small dark mechanical/interior parts stay trim (never hijack large outer chassis shell!)
  if (
    !isMajorShell &&
    /(interior|seat|dash|steering|exhaust|muffler|pipe|engine|grille|grid|plate|license|logo|badge|bolt|screw|screws|hinge|underbody|bottom|floor|pedal|mirror_arm|wiper|antenna|rollcage|cage|strut|spring|shock|carbon|plastic|rubber|seal|gasket|trim|handle|latch|keyhole|مقعد|داخلي|شكمان|شعار|لوحة|مساعد|مساحة)/i.test(
      combinedName
    )
  ) {
    return 'trim';
  }

  // Explicitly body/paint keywords OR large outer chassis shell
  if (
    isMajorShell ||
    /(body|paint|carpaint|chassis|shell|hood|bonnet|bumper|fender|door|roof|trunk|boot|panel|quarter|frame|hull|exterior|skin|هيكل|جسم|بدي|صدام|باب|سقف|كبوت)/i.test(
      combinedName
    )
  ) {
    return 'body';
  }

  // Color / roughness heuristic fallback for unnamed meshes
  if (std?.color && !std.map) {
    const rgb = { r: 0, g: 0, b: 0 };
    std.color.getRGB(rgb, THREE.SRGBColorSpace);
    const [, sat, val] = rgbToHsv(rgb.r * 255, rgb.g * 255, rgb.b * 255);
    // Very dark or very dull neutral tiny meshes are likely rubber/trim
    if (val < 0.16 || (sat < 0.08 && val < 0.35 && volRatio < 0.06)) {
      return 'trim';
    }
    if (sat > 0.45 && volRatio < 0.12) {
      return 'accent';
    }
  }

  return volRatio > 0.05 ? 'body' : 'trim';
}

function getOrCreateTextureCanvas(tex: THREE.Texture): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  origData: Uint8ClampedArray;
  dominantHue: number;
  dominantSat: number;
  secondaryHue: number | null;
} | null {
  const img = tex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img) return null;
  const w = (img as { width?: number }).width || 0;
  const h = (img as { height?: number }).height || 0;
  if (w < 2 || h < 2) return null;

  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const cw = Math.max(2, Math.round(w * scale));
  const ch = Math.max(2, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.drawImage(img as CanvasImageSource, 0, 0, cw, ch);
    const imageData = ctx.getImageData(0, 0, cw, ch);
    const origData = new Uint8ClampedArray(imageData.data);

    // 36-bin hue histogram (10 deg each) weighted by saturation & brightness
    const bins = new Float32Array(36);
    const satSum = new Float32Array(36);
    for (let i = 0; i < origData.length; i += 16) {
      const a = origData[i + 3];
      if (a < 120) continue;
      const [hue, sat, val] = rgbToHsv(origData[i], origData[i + 1], origData[i + 2]);
      if (sat > 0.22 && val > 0.16 && val < 0.98) {
        const b = Math.floor(hue / 10) % 36;
        const weight = sat * val;
        bins[b] += weight;
        satSum[b] += sat;
      }
    }

    let domBin = 0;
    let domWeight = 0;
    for (let b = 0; b < 36; b++) {
      if (bins[b] > domWeight) {
        domWeight = bins[b];
        domBin = b;
      }
    }

    let secBin = -1;
    let secWeight = 0;
    for (let b = 0; b < 36; b++) {
      if (hueDistance(b * 10 + 5, domBin * 10 + 5) < 42) continue;
      if (bins[b] > secWeight) {
        secWeight = bins[b];
        secBin = b;
      }
    }

    const dominantHue = domBin * 10 + 5;
    const dominantSat = domWeight > 0 ? Math.min(1, satSum[domBin] / (domWeight / 0.5 + 1)) : 0;
    const secondaryHue = secBin >= 0 && secWeight > domWeight * 0.14 ? secBin * 10 + 5 : null;

    return { canvas, ctx, origData, dominantHue, dominantSat, secondaryHue };
  } catch {
    return null;
  }
}

function buildRecoloredTexture(
  origTex: THREE.Texture,
  primaryHex: string,
  accentHex: string,
  fullPaint: boolean
): THREE.Texture {
  const analysis = getOrCreateTextureCanvas(origTex);
  if (!analysis) return origTex;

  const { canvas, ctx, origData, dominantHue, dominantSat, secondaryHue } = analysis;
  const out = ctx.createImageData(canvas.width, canvas.height);
  const dst = out.data;

  const [pr, pg, pb] = hexToSrgbBytes(primaryHex);
  const [ar, ag, ab] = hexToSrgbBytes(accentHex);

  const hasClearHue = dominantSat > 0.12;

  for (let i = 0; i < origData.length; i += 4) {
    const r = origData[i];
    const g = origData[i + 1];
    const b = origData[i + 2];
    const a = origData[i + 3];

    if (a < 20) {
      dst[i] = r;
      dst[i + 1] = g;
      dst[i + 2] = b;
      dst[i + 3] = a;
      continue;
    }

    const [hue, sat, val] = rgbToHsv(r, g, b);
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Never destroy deep shadows, tires, dark trim lines, seams, or pure glare highlights
    const darkMask = smoothstep(0.08, 0.22, val);
    if (darkMask <= 0.001) {
      dst[i] = r;
      dst[i + 1] = g;
      dst[i + 2] = b;
      dst[i + 3] = a;
      continue;
    }

    let blend = 0;
    let targetR = pr;
    let targetG = pg;
    let targetB = pb;

    if (fullPaint) {
      // Full paint still respects deep dark seams & neutral silver trim lightly
      blend = darkMask * (sat < 0.08 && val > 0.8 ? 0.55 : 0.92);
    } else if (hasClearHue) {
      // Smart high-precision hue matching (keeps headlights, dark trim, badges untouched!)
      const dDom = hueDistance(hue, dominantHue);
      const matchDom = (1 - smoothstep(18, 48, dDom)) * smoothstep(0.14, 0.34, sat);

      let matchSec = 0;
      if (secondaryHue !== null) {
        const dSec = hueDistance(hue, secondaryHue);
        matchSec = (1 - smoothstep(18, 45, dSec)) * smoothstep(0.18, 0.38, sat);
      }

      if (matchSec > matchDom && matchSec > 0.1) {
        blend = matchSec * darkMask;
        targetR = ar;
        targetG = ag;
        targetB = ab;
      } else if (matchDom > 0.05) {
        blend = matchDom * darkMask;
        targetR = pr;
        targetG = pg;
        targetB = pb;
      } else if (sat < 0.14 && val > 0.42 && val < 0.95) {
        // White/light neutral painted body panels on liveries
        blend = darkMask * 0.15;
      }
    } else {
      // Monochrome/white/gray car texture → smoothly tint mid-bright panels only
      blend = darkMask * smoothstep(0.2, 0.55, val) * (1 - smoothstep(0.92, 1.0, val) * 0.35) * 0.82;
    }

    // Luminance-preserving tint formula in true sRGB space
    const shade = THREE.MathUtils.clamp(0.28 + luma * 1.15, 0.18, 1.32);
    const paintedR = THREE.MathUtils.clamp(targetR * shade, 0, 255);
    const paintedG = THREE.MathUtils.clamp(targetG * shade, 0, 255);
    const paintedB = THREE.MathUtils.clamp(targetB * shade, 0, 255);

    dst[i] = Math.round(r * (1 - blend) + paintedR * blend);
    dst[i + 1] = Math.round(g * (1 - blend) + paintedG * blend);
    dst[i + 2] = Math.round(b * (1 - blend) + paintedB * blend);
    dst[i + 3] = a;
  }

  ctx.putImageData(out, 0, 0);
  const newTex = new THREE.CanvasTexture(canvas);
  newTex.colorSpace = THREE.SRGBColorSpace;
  newTex.flipY = origTex.flipY;
  newTex.wrapS = origTex.wrapS;
  newTex.wrapT = origTex.wrapT;
  newTex.needsUpdate = true;
  return newTex;
}

function indexOriginalCarMaterials(wrapper: THREE.Group): void {
  const carBox = new THREE.Box3().setFromObject(wrapper);
  const carSize = new THREE.Vector3();
  carBox.getSize(carSize);
  const carVol = Math.max(carSize.x * carSize.y * carSize.z, 1e-5);

  let meshIdx = 0;
  wrapper.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const meshBox = new THREE.Box3().setFromObject(mesh);
    const mSize = new THREE.Vector3();
    meshBox.getSize(mSize);
    const volumePct = Math.round(((mSize.x * mSize.y * mSize.z) / carVol) * 1000) / 10;

    const autoRole = classifyMeshAutoRole(mesh, carBox, carSize);
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const std = mat as THREE.MeshStandardMaterial | undefined;
    const hasTexture = Boolean(std?.map);
    const rawName = mesh.name || mat?.name || `Part ${meshIdx + 1}`;
    const partId = `${meshIdx}_${rawName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'mesh'}`;
    meshIdx++;

    const backup: OriginalMaterialBackup = {
      material: mesh.material,
      role: autoRole,
      partId,
      partName: rawName,
      volumePct,
      hasTexture,
    };
    mesh.userData.__origCarMat = backup;
  });
}

export function scanCustomCarTemplate(
  wrapper: THREE.Group | null,
  meshOverrides?: Record<string, CarMeshRole>
): ScannedPartInfo[] {
  if (!wrapper) return [];
  const parts: ScannedPartInfo[] = [];
  wrapper.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const backup = (child as THREE.Mesh).userData.__origCarMat as OriginalMaterialBackup | undefined;
    if (!backup) return;
    const role = meshOverrides?.[backup.partId] || backup.role;
    parts.push({
      id: backup.partId,
      name: backup.partName,
      autoRole: backup.role,
      role,
      volumePct: backup.volumePct,
      hasTexture: backup.hasTexture,
    });
  });
  return parts.sort((a, b) => b.volumePct - a.volumePct);
}

export function applyTeamColorsToCustomCar(
  carRoot: THREE.Object3D,
  primaryHex: string,
  accentHex: string,
  mode: CustomColorMode = 'auto',
  meshOverrides?: Record<string, CarMeshRole>
): CarScanReport {
  const texCache = new Map<string, THREE.Texture>();
  let totalMeshes = 0;
  let bodyCount = 0;
  let accentCount = 0;
  let keptOriginalCount = 0;
  const parts: ScannedPartInfo[] = [];

  carRoot.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const backup = mesh.userData.__origCarMat as OriginalMaterialBackup | undefined;
    if (!backup) return;

    totalMeshes++;
    const role = meshOverrides?.[backup.partId] || backup.role;
    parts.push({
      id: backup.partId,
      name: backup.partName,
      autoRole: backup.role,
      role,
      volumePct: backup.volumePct,
      hasTexture: backup.hasTexture,
    });

    const restoreOrig = () => {
      mesh.material = backup.material;
    };

    if (mode === 'original' || role === 'wheel' || role === 'glass' || role === 'light' || role === 'trim') {
      restoreOrig();
      keptOriginalCount++;
      return;
    }

    const isAccent = role === 'accent';
    if (isAccent) accentCount++;
    else bodyCount++;

    const paintHex = isAccent ? accentHex : primaryHex;
    const mats = Array.isArray(backup.material) ? backup.material : [backup.material];

    const clonedMats = mats.map((m) => {
      const cloned = m.clone();
      const std = cloned as THREE.MeshStandardMaterial;
      if (!std || !std.isMaterial) return cloned;

      // Prevent vertex colors or stale emissive tints from warping team paint
      std.vertexColors = false;
      if (std.emissive) {
        std.emissive.set('#000000');
        std.emissiveIntensity = 0;
      }

      if (std.map) {
        const cacheKey = `${std.map.uuid}_${primaryHex}_${accentHex}_${mode}_${isAccent ? 'a' : 'b'}`;
        let recolored = texCache.get(cacheKey);
        if (!recolored) {
          recolored = buildRecoloredTexture(
            std.map,
            isAccent ? accentHex : primaryHex,
            isAccent ? primaryHex : accentHex,
            mode === 'full'
          );
          texCache.set(cacheKey, recolored);
        }
        std.map = recolored;
        // Neutral white multiplier so exact sRGB recolored pixels render true!
        std.color?.set('#ffffff');
      } else if (std.color) {
        std.color.set(paintHex);
      }

      if (typeof std.metalness === 'number') {
        std.metalness = Math.max(std.metalness, 0.36);
      }
      if (typeof std.roughness === 'number') {
        std.roughness = Math.min(std.roughness, 0.38);
      }
      std.needsUpdate = true;
      return cloned;
    });

    mesh.material = Array.isArray(backup.material) ? clonedMats : clonedMats[0];
  });

  parts.sort((a, b) => b.volumePct - a.volumePct);

  return {
    totalMeshes,
    bodyCount,
    accentCount,
    keptOriginalCount,
    primaryHex,
    accentHex,
    mode,
    parts,
  };
}

export async function parseRaw3dModel(
  buffer: ArrayBuffer,
  fileName = 'model.glb',
  fallbackColor = '#ff7b00'
): Promise<THREE.Object3D> {
  const copy = buffer.slice(0);
  const ext = getExt(fileName);
  let raw: THREE.Object3D;

  if (ext === 'fbx') {
    const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
    raw = new FBXLoader().parse(copy, '');
  } else if (ext === 'obj') {
    const { OBJLoader } = await import('three/examples/jsm/loaders/OBJLoader.js');
    raw = new OBJLoader().parse(decodeText(copy));
  } else if (ext === 'stl') {
    const { STLLoader } = await import('three/examples/jsm/loaders/STLLoader.js');
    const geo = new STLLoader().parse(copy);
    geo.computeVertexNormals();
    raw = new THREE.Mesh(geo, createDefaultPaintMat(fallbackColor));
  } else if (ext === 'dae') {
    const { ColladaLoader } = await import('three/examples/jsm/loaders/ColladaLoader.js');
    const dae = new ColladaLoader().parse(decodeText(copy), '');
    if (!dae) throw new Error('Invalid DAE file');
    raw = dae.scene;
  } else if (ext === 'ply') {
    const { PLYLoader } = await import('three/examples/jsm/loaders/PLYLoader.js');
    const geo = new PLYLoader().parse(copy);
    geo.computeVertexNormals();
    const hasColors = Boolean(geo.attributes.color);
    const mat = hasColors
      ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25 })
      : createDefaultPaintMat(fallbackColor);
    raw = new THREE.Mesh(geo, mat);
  } else if (ext === '3mf') {
    const { ThreeMFLoader } = await import('three/examples/jsm/loaders/3MFLoader.js');
    raw = new ThreeMFLoader().parse(copy);
  } else if (ext === 'usdz') {
    const { USDZLoader } = await import('three/examples/jsm/loaders/USDZLoader.js');
    raw = new USDZLoader().parse(copy);
  } else if (ext === 'amf') {
    const { AMFLoader } = await import('three/examples/jsm/loaders/AMFLoader.js');
    raw = new AMFLoader().parse(copy);
  } else if (ext === 'wrl' || ext === 'vrml') {
    const { VRMLLoader } = await import('three/examples/jsm/loaders/VRMLLoader.js');
    raw = new VRMLLoader().parse(decodeText(copy), '');
  } else if (ext === 'vtk') {
    const { VTKLoader } = await import('three/examples/jsm/loaders/VTKLoader.js');
    const geo = new VTKLoader().parse(copy, '');
    geo.computeVertexNormals();
    raw = new THREE.Mesh(geo, createDefaultPaintMat(fallbackColor));
  } else {
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().parseAsync(copy, '');
    raw = gltf.scene;
  }

  raw.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (!mesh.material || (Array.isArray(mesh.material) && mesh.material.length === 0)) {
        mesh.material = createDefaultPaintMat(fallbackColor);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  return raw;
}

export async function parseCustomGlb(
  buffer: ArrayBuffer,
  fileName = 'model.glb',
  fallbackColor = '#ff7b00'
): Promise<THREE.Group> {
  const raw = await parseRaw3dModel(buffer, fileName, fallbackColor);
  const wrapper = new THREE.Group();
  wrapper.name = CUSTOM_NODE_NAME;

  const box = new THREE.Box3().setFromObject(raw);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const longest = Math.max(size.x, size.z, size.y, 0.001);
  const scale = 5.15 / longest;

  const inner = new THREE.Group();
  raw.position.set(-center.x, -box.min.y, -center.z);
  inner.add(raw);
  inner.scale.setScalar(scale);

  if (size.x > size.z * 1.1) {
    inner.rotation.y = Math.PI / 2;
  }

  wrapper.add(inner);
  wrapper.position.y = 0.02;
  indexOriginalCarMaterials(wrapper);
  return wrapper;
}

export async function parseCustomBallModel(
  buffer: ArrayBuffer,
  fileName: string,
  ballRadius: number
): Promise<THREE.Group> {
  const raw = await parseRaw3dModel(buffer, fileName, '#e2e8f0');
  const wrapper = new THREE.Group();
  wrapper.name = '__custom_3d_ball__';

  const box = new THREE.Box3().setFromObject(raw);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = (ballRadius * 2) / maxDim;

  const inner = new THREE.Group();
  raw.position.set(-center.x, -center.y, -center.z);
  inner.add(raw);
  inner.scale.setScalar(scale);

  wrapper.add(inner);
  return wrapper;
}

export async function parseCustomArenaModel(
  buffer: ArrayBuffer,
  fileName: string
): Promise<THREE.Group> {
  const raw = await parseRaw3dModel(buffer, fileName, '#1f3a5f');
  const wrapper = new THREE.Group();
  wrapper.name = '__custom_3d_arena__';

  const box = new THREE.Box3().setFromObject(raw);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxHoriz = Math.max(size.x, size.z, 0.001);
  const scale = 148 / maxHoriz;

  const inner = new THREE.Group();
  raw.position.set(-center.x, -box.min.y, -center.z);
  inner.add(raw);
  inner.scale.setScalar(scale);

  wrapper.add(inner);
  return wrapper;
}

function cloneCarGroupPreservingBackup(template: THREE.Group): THREE.Group {
  const clone = template.clone(true);
  const origList: THREE.Mesh[] = [];
  const cloneList: THREE.Mesh[] = [];
  template.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) origList.push(o as THREE.Mesh);
  });
  clone.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) cloneList.push(o as THREE.Mesh);
  });
  for (let i = 0; i < Math.min(origList.length, cloneList.length); i++) {
    if (origList[i].userData.__origCarMat) {
      cloneList[i].userData.__origCarMat = origList[i].userData.__origCarMat;
    }
  }
  return clone;
}

export function applyCustomGlbToRig(
  rig: CarVisualRig,
  parsedTemplate: THREE.Group | null,
  yawOffsetDeg: number,
  paint?: {
    primaryHex: string;
    accentHex: string;
    mode?: CustomColorMode;
    meshOverrides?: Record<string, CarMeshRole>;
  }
): CarScanReport | null {
  const existing = rig.bodyGroup.getObjectByName(CUSTOM_NODE_NAME);
  if (existing) {
    rig.bodyGroup.remove(existing);
  }

  const boostSet = new Set<THREE.Object3D>(rig.boostCones);
  if (rig.boostLights) boostSet.add(rig.boostLights);

  if (!parsedTemplate) {
    for (const child of rig.bodyGroup.children) {
      child.visible = true;
    }
    for (const w of rig.frontWheelSteer) w.visible = true;
    for (const w of rig.wheels) w.visible = true;
    return null;
  }

  for (const child of rig.bodyGroup.children) {
    if (!boostSet.has(child)) {
      child.visible = false;
    }
  }
  for (const w of rig.frontWheelSteer) w.visible = false;
  for (const w of rig.wheels) w.visible = false;

  const clone = cloneCarGroupPreservingBackup(parsedTemplate);
  clone.rotation.y = THREE.MathUtils.degToRad(yawOffsetDeg);
  let report: CarScanReport | null = null;
  if (paint) {
    report = applyTeamColorsToCustomCar(
      clone,
      paint.primaryHex,
      paint.accentHex,
      paint.mode || 'auto',
      paint.meshOverrides
    );
  }
  rig.bodyGroup.add(clone);
  return report;
}
