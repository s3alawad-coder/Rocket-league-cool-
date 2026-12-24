import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { ColladaLoader } from 'three/examples/jsm/loaders/ColladaLoader.js';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';
import { ThreeMFLoader } from 'three/examples/jsm/loaders/3MFLoader.js';
import { USDZLoader } from 'three/examples/jsm/loaders/USDZLoader.js';
import { AMFLoader } from 'three/examples/jsm/loaders/AMFLoader.js';
import { VRMLLoader } from 'three/examples/jsm/loaders/VRMLLoader.js';
import { VTKLoader } from 'three/examples/jsm/loaders/VTKLoader.js';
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

const CUSTOM_NODE_NAME = '__custom_glb_car__';

function createDefaultPaintMat(color = '#ff7b00'): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.42,
    roughness: 0.25,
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

export async function parseRaw3dModel(
  buffer: ArrayBuffer,
  fileName = 'model.glb',
  fallbackColor = '#ff7b00'
): Promise<THREE.Object3D> {
  const copy = buffer.slice(0);
  const ext = getExt(fileName);
  let raw: THREE.Object3D;

  if (ext === 'fbx') {
    raw = new FBXLoader().parse(copy, '');
  } else if (ext === 'obj') {
    raw = new OBJLoader().parse(decodeText(copy));
  } else if (ext === 'stl') {
    const geo = new STLLoader().parse(copy);
    geo.computeVertexNormals();
    raw = new THREE.Mesh(geo, createDefaultPaintMat(fallbackColor));
  } else if (ext === 'dae') {
    const dae = new ColladaLoader().parse(decodeText(copy), '');
    if (!dae) throw new Error('Invalid DAE file');
    raw = dae.scene;
  } else if (ext === 'ply') {
    const geo = new PLYLoader().parse(copy);
    geo.computeVertexNormals();
    const hasColors = Boolean(geo.attributes.color);
    const mat = hasColors
      ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25 })
      : createDefaultPaintMat(fallbackColor);
    raw = new THREE.Mesh(geo, mat);
  } else if (ext === '3mf') {
    raw = new ThreeMFLoader().parse(copy);
  } else if (ext === 'usdz') {
    raw = new USDZLoader().parse(copy);
  } else if (ext === 'amf') {
    raw = new AMFLoader().parse(copy);
  } else if (ext === 'wrl' || ext === 'vrml') {
    raw = new VRMLLoader().parse(decodeText(copy), '');
  } else if (ext === 'vtk') {
    const geo = new VTKLoader().parse(copy, '');
    geo.computeVertexNormals();
    raw = new THREE.Mesh(geo, createDefaultPaintMat(fallbackColor));
  } else {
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

export function applyCustomGlbToRig(
  rig: CarVisualRig,
  parsedTemplate: THREE.Group | null,
  yawOffsetDeg: number
): void {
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
    return;
  }

  for (const child of rig.bodyGroup.children) {
    if (!boostSet.has(child)) {
      child.visible = false;
    }
  }
  for (const w of rig.frontWheelSteer) w.visible = false;
  for (const w of rig.wheels) w.visible = false;

  const clone = parsedTemplate.clone(true);
  clone.rotation.y = THREE.MathUtils.degToRad(yawOffsetDeg);
  rig.bodyGroup.add(clone);
}
