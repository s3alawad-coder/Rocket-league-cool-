import * as THREE from 'three';
import { ARENAS, FIELD } from '../data/presets';
import { ArenaId } from '../types';
import { createHexWallTexture, createPitchTexture, createSkyDomeTexture } from './textures';

export interface BoostPadVisual {
  id: number;
  x: number;
  z: number;
  full: boolean;
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
  cooldown: number; // 0 = available
}

export interface BuiltArena {
  group: THREE.Group;
  boostPads: BoostPadVisual[];
  crowdMesh: THREE.InstancedMesh;
  crowdBaseY: Float32Array;
  orangeGoalGlow: THREE.Mesh;
  blueGoalGlow: THREE.Mesh;
  dispose: () => void;
}

export function buildArena(arenaId: ArenaId, maxAniso: number, isSoftwareGl: boolean): BuiltArena {
  const arena = ARENAS.find((a) => a.id === arenaId) || ARENAS[0];
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // === SKY DOME ===
  const skyTex = createSkyDomeTexture(arena.skyTop, arena.skyHorizon);
  texs.push(skyTex);
  const skyDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(280, 24, 16)),
    trackMat(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }))
  );
  group.add(skyDome);

  // Outer surrounding stadium plaza ground extending to horizon
  const outerGround = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(260, 48)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: arenaId === 'wasteland' ? '#5c3c24' : '#0f1f30',
        roughness: 0.95,
        metalness: 0.05,
      })
    )
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.35;
  group.add(outerGround);

  // === MAIN PITCH (True Octagonal Chamfered Shape matching reference blueprint) ===
  const pitchTex = createPitchTexture(arenaId, maxAniso);
  texs.push(pitchTex);

  const HW = FIELD.HALF_W;
  const HL = FIELD.HALF_L;
  const CC = FIELD.CORNER_CUT;
  const roundR = 3.6;

  // Helper to build a smooth rounded octagonal path/shape (matching the curved white stadium in IMG_1303)
  const traceRoundedOctagon = (target: THREE.Shape | THREE.Path, hw: number, hl: number, cc: number, r: number) => {
    const d = r * 0.7071;
    target.moveTo(-hw + cc + r, -hl);
    target.lineTo(hw - cc - r, -hl);
    target.quadraticCurveTo(hw - cc, -hl, hw - cc + d, -hl + d);
    target.lineTo(hw - d, -hl + cc - d);
    target.quadraticCurveTo(hw, -hl + cc, hw, -hl + cc + r);
    target.lineTo(hw, hl - cc - r);
    target.quadraticCurveTo(hw, hl - cc, hw - d, hl - cc + d);
    target.lineTo(hw - cc + d, hl - d);
    target.quadraticCurveTo(hw - cc, hl, hw - cc - r, hl);
    target.lineTo(-hw + cc + r, hl);
    target.quadraticCurveTo(-hw + cc, hl, -hw + cc - d, hl - d);
    target.lineTo(-hw + d, hl - cc + d);
    target.quadraticCurveTo(-hw, hl - cc, -hw, hl - cc - r);
    target.lineTo(-hw, -hl + cc + r);
    target.quadraticCurveTo(-hw, -hl + cc, -hw + d, -hl + cc - d);
    target.lineTo(-hw + cc - d, -hl + d);
    target.quadraticCurveTo(-hw + cc, -hl, -hw + cc + r, -hl);
    target.closePath();
  };

  // Build exact smooth rounded 8-sided shape in XY (rotated -PI/2 on X -> world XZ where shape Y maps to -Z)
  const pitchShape = new THREE.Shape();
  traceRoundedOctagon(pitchShape, HW + 0.4, HL + 0.4, CC, roundR);

  const pitchGeo = trackGeo(new THREE.ShapeGeometry(pitchShape, 16));
  // Normalize UVs cleanly across [-HW..+HW] x [-HL..+HL] so top of canvas (y=0) maps to -Z (Orange)
  const pPos = pitchGeo.attributes.position as THREE.BufferAttribute;
  const pUv = pitchGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pPos.count; i++) {
    const px = pPos.getX(i);
    const py = pPos.getY(i);
    pUv.setXY(i, (px + HW) / (HW * 2), (py + HL) / (HL * 2));
  }
  pUv.needsUpdate = true;

  const pitch = new THREE.Mesh(
    pitchGeo,
    trackMat(
      new THREE.MeshStandardMaterial({
        map: pitchTex,
        roughness: 0.78,
        metalness: 0.02,
      })
    )
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0;
  pitch.receiveShadow = true;
  group.add(pitch);

  // Clean bright white/silver rounded outer structural frame (matches gleaming white rim in reference photo)
  const outerRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      roughness: 0.28,
      metalness: 0.32,
    })
  );
  const rimWidth = 4.2;
  const rimShape = new THREE.Shape();
  traceRoundedOctagon(rimShape, HW + rimWidth, HL + rimWidth, CC + 1.4, roundR + 1.8);

  const innerHole = new THREE.Path();
  traceRoundedOctagon(innerHole, HW - 0.1, HL - 0.1, CC, roundR);
  rimShape.holes.push(innerHole);

  const rimGeo = trackGeo(new THREE.ShapeGeometry(rimShape, 16));
  const rimMesh = new THREE.Mesh(rimGeo, outerRimMat);
  rimMesh.rotation.x = -Math.PI / 2;
  rimMesh.position.y = 0.08;
  group.add(rimMesh);

  // === CURVED LOWER WALL RAMPS & HEX GLASS ARENA CAGE ===
  const isWinter = arenaId === 'winter';
  const wallBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isWinter ? '#2b55a8' : '#1b283b',
      roughness: isWinter ? 0.55 : 0.45,
      metalness: isWinter ? 0.25 : 0.55,
    })
  );

  // Checkered blue/white sports wall strip texture for Snowy Stadium
  let winterCheckerTex: THREE.CanvasTexture | null = null;
  let winterCheckerMat: THREE.MeshStandardMaterial | null = null;
  if (isWinter) {
    const cw = 256;
    const ch = 64;
    const cc = document.createElement('canvas');
    cc.width = cw;
    cc.height = ch;
    const cctx = cc.getContext('2d')!;
    const sq = 16;
    for (let y = 0; y < ch; y += sq) {
      for (let x = 0; x < cw; x += sq) {
        cctx.fillStyle = (x / sq + y / sq) % 2 === 0 ? '#eef5ff' : '#2563eb';
        cctx.fillRect(x, y, sq, sq);
      }
    }
    winterCheckerTex = new THREE.CanvasTexture(cc);
    winterCheckerTex.wrapS = THREE.RepeatWrapping;
    winterCheckerTex.wrapT = THREE.RepeatWrapping;
    winterCheckerTex.repeat.set(8, 1);
    winterCheckerTex.colorSpace = THREE.SRGBColorSpace;
    texs.push(winterCheckerTex);
    winterCheckerMat = trackMat(
      new THREE.MeshStandardMaterial({ map: winterCheckerTex, roughness: 0.6, metalness: 0.1 })
    );
  }
  const hexTex = createHexWallTexture(maxAniso);
  texs.push(hexTex);
  const glassWallMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: hexTex,
      color: '#a3d8ff',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const blueTrimMat = trackMat(
    new THREE.MeshBasicMaterial({ color: arena.accentBlue })
  );
  const orangeTrimMat = trackMat(
    new THREE.MeshBasicMaterial({ color: arena.accentOrange })
  );

  // Side walls (X = ±HALF_W, straight segment between the two 45-degree chamfered corners)
  const straightSideLen = (FIELD.HALF_L - FIELD.CORNER_CUT) * 2;
  for (const side of [-1, 1]) {
    const xPos = side * FIELD.HALF_W;
    // Solid lower bumper
    const base = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.5, 2.2, straightSideLen + 0.6)),
      winterCheckerMat || wallBaseMat
    );
    base.position.set(xPos + side * 0.75, 1.1, 0);
    group.add(base);

    // Bright silver outer top rail matching reference blueprint
    const topRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.1, 0.5, straightSideLen + 0.8)),
      outerRimMat
    );
    topRail.position.set(xPos + side * 1.1, 2.35, 0);
    group.add(topRail);

    // Curved LED trim ribbon split blue (south/+Z) and orange (north/-Z)
    const trimO = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.25, 0.35, straightSideLen * 0.5)),
      orangeTrimMat
    );
    trimO.position.set(xPos - side * 0.04, 2.25, -straightSideLen * 0.25);
    group.add(trimO);

    const trimB = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.25, 0.35, straightSideLen * 0.5)),
      blueTrimMat
    );
    trimB.position.set(xPos - side * 0.04, 2.25, straightSideLen * 0.25);
    group.add(trimB);

    // Translucent hex wall cage
    const glass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(straightSideLen, FIELD.HEIGHT)),
      glassWallMat
    );
    glass.position.set(xPos, FIELD.HEIGHT / 2 + 1.2, 0);
    glass.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
    group.add(glass);

    // Vertical structural steel ribs
    const halfSide = straightSideLen * 0.5;
    for (let z = -halfSide; z <= halfSide + 0.1; z += halfSide / 3) {
      const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, FIELD.HEIGHT + 1, 0.7)), wallBaseMat);
      rib.position.set(xPos + side * 0.45, FIELD.HEIGHT / 2 + 0.5, z);
      group.add(rib);
    }

    // Bevel lower curb ramp visual
    const ramp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.4, 0.4, straightSideLen)),
      wallBaseMat
    );
    ramp.position.set(xPos - side * 0.65, 0.55, 0);
    ramp.rotation.z = side * 0.68;
    group.add(ramp);
  }

  // End walls with goal openings (Orange = -Z, Blue = +Z, trimmed cleanly to octagonal corners)
  const buildGoalEndWall = (zSign: -1 | 1) => {
    const zPos = zSign * FIELD.HALF_L;
    const trimMat = zSign === -1 ? orangeTrimMat : blueTrimMat;
    const endHalfSpan = FIELD.HALF_W - FIELD.CORNER_CUT;
    const sideSpan = endHalfSpan - FIELD.GOAL_HALF_W;

    // Left & right end wall lower blocks
    for (const xSign of [-1, 1]) {
      const block = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sideSpan + 0.8, FIELD.GOAL_HEIGHT, 1.6)),
        wallBaseMat
      );
      block.position.set(xSign * (FIELD.GOAL_HALF_W + sideSpan / 2), FIELD.GOAL_HEIGHT / 2, zPos + zSign * 0.8);
      group.add(block);

      const topRail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sideSpan + 0.9, 0.5, 2.2)),
        outerRimMat
      );
      topRail.position.set(xSign * (FIELD.GOAL_HALF_W + sideSpan / 2), 2.35, zPos + zSign * 1.1);
      group.add(topRail);

      const led = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sideSpan, 0.35, 0.25)), trimMat);
      led.position.set(xSign * (FIELD.GOAL_HALF_W + sideSpan / 2), 2.25, zPos - zSign * 0.04);
      group.add(led);
    }

    // Upper header lintel above goal
    const header = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(endHalfSpan * 2 + 1.4, 1.5, 1.6)),
      wallBaseMat
    );
    header.position.set(0, FIELD.GOAL_HEIGHT + 0.75, zPos + zSign * 0.8);
    group.add(header);

    const headerLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(FIELD.GOAL_HALF_W * 2 + 1.2, 0.45, 0.3)), trimMat);
    headerLed.position.set(0, FIELD.GOAL_HEIGHT + 0.1, zPos - zSign * 0.05);
    group.add(headerLed);

    // Goal frame posts & crisp white outer goal surround matching reference photo
    for (const xSign of [-1, 1]) {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, FIELD.GOAL_HEIGHT + 0.4, 0.65)), trimMat);
      post.position.set(xSign * (FIELD.GOAL_HALF_W + 0.2), FIELD.GOAL_HEIGHT / 2, zPos - zSign * 0.1);
      group.add(post);

      const outerSideArch = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.1, FIELD.GOAL_HEIGHT + 1.2, FIELD.GOAL_DEPTH + 1.4)),
        outerRimMat
      );
      outerSideArch.position.set(xSign * (FIELD.GOAL_HALF_W + 0.75), (FIELD.GOAL_HEIGHT + 0.6) / 2, zPos + zSign * (FIELD.GOAL_DEPTH / 2));
      group.add(outerSideArch);
    }

    const outerBackArch = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(FIELD.GOAL_HALF_W * 2 + 2.6, 0.8, 1.4)),
      outerRimMat
    );
    outerBackArch.position.set(0, FIELD.GOAL_HEIGHT + 0.8, zPos + zSign * (FIELD.GOAL_DEPTH + 0.5));
    group.add(outerBackArch);

    // Upper hex glass end wall
    const topGlass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(endHalfSpan * 2, FIELD.HEIGHT - FIELD.GOAL_HEIGHT)),
      glassWallMat
    );
    topGlass.position.set(0, FIELD.GOAL_HEIGHT + (FIELD.HEIGHT - FIELD.GOAL_HEIGHT) / 2, zPos);
    if (zSign === 1) topGlass.rotation.y = Math.PI;
    group.add(topGlass);

    // Recessed Goal Box
    const goalFloor = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(FIELD.GOAL_HALF_W * 2, FIELD.GOAL_DEPTH)),
      trackMat(new THREE.MeshStandardMaterial({ color: zSign === -1 ? '#3b1e0a' : '#0b2540', roughness: 0.6 }))
    );
    goalFloor.rotation.x = -Math.PI / 2;
    goalFloor.position.set(0, 0.02, zPos + zSign * (FIELD.GOAL_DEPTH / 2));
    group.add(goalFloor);

    const glowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: zSign === -1 ? arena.accentOrange : arena.accentBlue,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      })
    );
    const backNet = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(FIELD.GOAL_HALF_W * 2, FIELD.GOAL_HEIGHT)),
      glowMat
    );
    backNet.position.set(0, FIELD.GOAL_HEIGHT / 2, zPos + zSign * FIELD.GOAL_DEPTH);
    group.add(backNet);

    // Side goal nets
    for (const xSign of [-1, 1]) {
      const sNet = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(FIELD.GOAL_DEPTH, FIELD.GOAL_HEIGHT)),
        glowMat
      );
      sNet.position.set(xSign * FIELD.GOAL_HALF_W, FIELD.GOAL_HEIGHT / 2, zPos + zSign * (FIELD.GOAL_DEPTH / 2));
      sNet.rotation.y = Math.PI / 2;
      group.add(sNet);
    }

    // Ceiling net
    const cNet = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(FIELD.GOAL_HALF_W * 2, FIELD.GOAL_DEPTH)),
      glowMat
    );
    cNet.rotation.x = Math.PI / 2;
    cNet.position.set(0, FIELD.GOAL_HEIGHT, zPos + zSign * (FIELD.GOAL_DEPTH / 2));
    group.add(cNet);

    // Overhead digital scoreboard frame
    const board = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(16, 4.2, 0.8)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#0c1524', roughness: 0.4, metalness: 0.7 }))
    );
    board.position.set(0, FIELD.GOAL_HEIGHT + 7.2, zPos + zSign * 1.4);
    group.add(board);
    const boardGlow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(15.2, 0.45, 0.9)),
      trimMat
    );
    boardGlow.position.set(0, FIELD.GOAL_HEIGHT + 5.2, zPos + zSign * 1.4);
    group.add(boardGlow);

    return backNet;
  };

  const orangeGoalGlow = buildGoalEndWall(-1);
  const blueGoalGlow = buildGoalEndWall(1);

  // === 45-DEGREE CHAMFERED CORNER WALLS, WHITE RAILS, CURB RAMPS & HEX GLASS ===
  const diagLen = FIELD.CORNER_CUT * Math.SQRT2;
  for (const xSign of [-1, 1]) {
    for (const zSign of [-1, 1]) {
      const cx = xSign * (FIELD.HALF_W - FIELD.CORNER_CUT * 0.5);
      const cz = zSign * (FIELD.HALF_L - FIELD.CORNER_CUT * 0.5);
      const rotY = Math.atan2(-xSign, -zSign);
      const trimMat = zSign === -1 ? orangeTrimMat : blueTrimMat;

      const cornerGroup = new THREE.Group();
      cornerGroup.position.set(cx, 0, cz);
      cornerGroup.rotation.y = rotY;

      // Solid chamfered bumper wall
      const wall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(diagLen + 1.4, 2.4, 1.6)),
        winterCheckerMat || wallBaseMat
      );
      wall.position.set(0, 1.2, -0.8);
      cornerGroup.add(wall);

      // Crisp bright white top rail connecting straight walls seamlessly
      const rail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(diagLen + 2.2, 0.52, 2.2)),
        outerRimMat
      );
      rail.position.set(0, 2.45, -1.05);
      cornerGroup.add(rail);

      // Team-colored LED strip along corner base
      const led = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(diagLen + 0.6, 0.35, 0.25)),
        trimMat
      );
      led.position.set(0, 2.25, 0.04);
      cornerGroup.add(led);

      // Lower sloped ramp inside the corner
      const cRamp = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(diagLen + 0.4, 0.4, 2.4)),
        wallBaseMat
      );
      cRamp.position.set(0, 0.55, 0.65);
      cRamp.rotation.x = 0.68;
      cornerGroup.add(cRamp);

      // Corner structural ribs
      for (const sideR of [-1, 0, 1]) {
        const rib = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.7, FIELD.HEIGHT + 1, 0.7)),
          wallBaseMat
        );
        rib.position.set(sideR * (diagLen * 0.46), FIELD.HEIGHT / 2 + 0.5, -0.45);
        cornerGroup.add(rib);
      }

      // Translucent hex glass corner cage
      const cGlass = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(diagLen + 0.2, FIELD.HEIGHT)),
        glassWallMat
      );
      cGlass.position.set(0, FIELD.HEIGHT / 2 + 1.2, 0);
      cornerGroup.add(cGlass);

      group.add(cornerGroup);
    }
  }

  // Smooth vertical white rounded corner joint cylinders at all 8 octagonal vertices (no boxy seams!)
  const jointGeo = trackGeo(new THREE.CylinderGeometry(1.5, 1.5, 2.55, 14));
  const jointPositions: [number, number][] = [
    [-HW + CC, -HL],
    [HW - CC, -HL],
    [HW, -HL + CC],
    [HW, HL - CC],
    [HW - CC, HL],
    [-HW + CC, HL],
    [-HW, HL - CC],
    [-HW, -HL + CC],
  ];
  for (const [jx, jz] of jointPositions) {
    const joint = new THREE.Mesh(jointGeo, outerRimMat);
    const sx = Math.sign(jx) || 1;
    const sz = Math.sign(jz) || 1;
    joint.position.set(jx + sx * 0.65, 1.28, jz + sz * 0.65);
    group.add(joint);
  }

  // === STADIUM GRANDSTANDS & INSTANCED CROWD ===
  const standMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#141e2e', roughness: 0.82, metalness: 0.25 })
  );
  for (const side of [-1, 1]) {
    const stand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(20, 14, FIELD.HALF_L * 2 + 32)),
      standMat
    );
    stand.position.set(side * (FIELD.HALF_W + 17), 4.5, 0);
    stand.rotation.z = side * 0.45;
    group.add(stand);

    const roof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(24, 1.6, FIELD.HALF_L * 2 + 40)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#1f2d42', roughness: 0.4, metalness: 0.7 }))
    );
    roof.position.set(side * (FIELD.HALF_W + 19), 26, 0);
    roof.rotation.z = -side * 0.16;
    group.add(roof);
  }

  // Instanced cheering spectator crowd dots
  const crowdCount = isSoftwareGl ? 320 : 680;
  const crowdGeo = trackGeo(new THREE.BoxGeometry(0.95, 1.15, 0.95));
  const crowdMat = trackMat(new THREE.MeshLambertMaterial({ color: '#ffffff' }));
  const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
  const crowdBaseY = new Float32Array(crowdCount);
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();

  for (let i = 0; i < crowdCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2) % 8;
    const z = (Math.random() - 0.5) * (FIELD.HALF_L * 2 + 12);
    const x = side * (FIELD.HALF_W + 9 + row * 1.9);
    const y = 3.2 + row * 1.45;
    crowdBaseY[i] = y;
    const s = 0.85 + Math.random() * 0.3;
    dummy.position.set(x, y, z);
    dummy.scale.set(s, s, s);
    dummy.rotation.y = Math.random() * Math.PI;
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(i, dummy.matrix);

    if (z > 0) {
      cColor.set(Math.random() < 0.7 ? '#38bdf8' : '#e2e8f0');
    } else {
      cColor.set(Math.random() < 0.7 ? '#fb923c' : '#fef3c7');
    }
    crowdMesh.setColorAt(i, cColor);
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  group.add(crowdMesh);

  // === STADIUM FLOODLIGHT TOWERS ===
  const lightPanelMat = trackMat(
    new THREE.MeshBasicMaterial({ color: arenaId === 'wasteland' ? '#ffe0a3' : '#f0f8ff' })
  );
  const towerPositions = [
    [-FIELD.HALF_W - 14, -FIELD.HALF_L - 8],
    [FIELD.HALF_W + 14, -FIELD.HALF_L - 8],
    [-FIELD.HALF_W - 14, FIELD.HALF_L + 8],
    [FIELD.HALF_W + 14, FIELD.HALF_L + 8],
  ];
  for (const [tx, tz] of towerPositions) {
    const pole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.9, 1.35, 36, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#2b394f', metalness: 0.75, roughness: 0.35 }))
    );
    pole.position.set(tx, 18, tz);
    group.add(pole);

    const bank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 4.2, 1.4)), lightPanelMat);
    bank.position.set(tx, 35, tz);
    bank.lookAt(0, 0, 0);
    group.add(bank);
  }

  // === BOOST PADS (Exact Rocket League Layout scaled cleanly to 96 x 120 arena: 6 Full Orbs + 28 Small Pads) ===
  const boostPads: BoostPadVisual[] = [];
  const fullCoords: [number, number][] = [
    // 4 Corner Big Boost Orbs tucked inside each chamfered corner
    [-FIELD.HALF_W + 10.5, -FIELD.HALF_L + 10.5],
    [FIELD.HALF_W - 10.5, -FIELD.HALF_L + 10.5],
    [-FIELD.HALF_W + 10.5, FIELD.HALF_L - 10.5],
    [FIELD.HALF_W - 10.5, FIELD.HALF_L - 10.5],
    // 2 Midfield Big Boost Orbs
    [-FIELD.HALF_W + 3.8, 0],
    [FIELD.HALF_W - 3.8, 0],
  ];
  const smallCoords: [number, number][] = [
    // Orange (-Z) Goal-mouth & back box pads
    [-6.0, -50], [6.0, -50],
    [-21, -43], [0, -43], [21, -43],
    // Orange (-Z) diagonal lane pads
    [-31, -30], [-16.5, -30], [16.5, -30], [31, -30],
    // Orange (-Z) midfield approach pads
    [-24, -15], [0, -17], [24, -15],
    // Midfield center line pads
    [-23, 0], [-13.5, 0], [13.5, 0], [23, 0],
    // Blue (+Z) midfield approach pads
    [-24, 15], [0, 17], [24, 15],
    // Blue (+Z) diagonal lane pads
    [-31, 30], [-16.5, 30], [16.5, 30], [31, 30],
    // Blue (+Z) Goal-mouth & back box pads
    [-21, 43], [0, 43], [21, 43],
    [-6.0, 50], [6.0, 50],
  ];

  const padBaseMat = trackMat(new THREE.MeshStandardMaterial({ color: '#283548', metalness: 0.7, roughness: 0.35 }));
  const orbMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffae00',
    })
  );
  const fullOrbGeo = trackGeo(new THREE.OctahedronGeometry(0.95, 1));
  const smallOrbGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 12));

  let id = 0;
  for (const [x, z] of fullCoords) {
    const ring = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.45, 1.55, 0.18, 16)), padBaseMat);
    ring.position.set(x, 0.09, z);
    group.add(ring);

    const mesh = new THREE.Mesh(fullOrbGeo, orbMat);
    mesh.position.set(x, 1.5, z);
    group.add(mesh);

    boostPads.push({ id: id++, x, z, full: true, mesh, ring, cooldown: 0 });
  }

  for (const [x, z] of smallCoords) {
    const ring = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.85, 0.92, 0.12, 12)), padBaseMat);
    ring.position.set(x, 0.06, z);
    group.add(ring);

    const mesh = new THREE.Mesh(smallOrbGeo, orbMat);
    mesh.position.set(x, 0.22, z);
    group.add(mesh);

    boostPads.push({ id: id++, x, z, full: false, mesh, ring, cooldown: 0 });
  }

  // Clean Snowy Stadium Decor (frosty snow grass edge tufts, steel light arches, cool white stadium LEDs, hanging team banners)
  if (isWinter) {
    // 1. Frosty snow grass blade ring around hero showcase spot
    const tuftCount = isSoftwareGl ? 180 : 420;
    const tuftGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.34, 4));
    const tuftMat = trackMat(new THREE.MeshLambertMaterial({ color: '#eef5ff' }));
    const tuftMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
    const td = new THREE.Object3D();
    const tc = new THREE.Color();
    for (let i = 0; i < tuftCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 2.6 + Math.random() * 8.5;
      const tx = Math.cos(ang) * rad;
      const tz = 1.5 + Math.sin(ang) * rad;
      td.position.set(tx, 0.14, tz);
      td.scale.set(0.75 + Math.random() * 0.7, 0.65 + Math.random() * 0.9, 0.75 + Math.random() * 0.7);
      td.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * Math.PI, (Math.random() - 0.5) * 0.25);
      td.updateMatrix();
      tuftMesh.setMatrixAt(i, td.matrix);
      tc.set(tx < -1.5 ? '#7aa4f0' : tx < 1.2 ? '#d6e6ff' : '#ffffff');
      tuftMesh.setColorAt(i, tc);
    }
    tuftMesh.instanceMatrix.needsUpdate = true;
    if (tuftMesh.instanceColor) tuftMesh.instanceColor.needsUpdate = true;
    group.add(tuftMesh);

    // 2. Clean dark steel stadium light pylons around perimeter
    const pylonMat = trackMat(new THREE.MeshStandardMaterial({ color: '#24344d', metalness: 0.7, roughness: 0.35 }));
    const pylonCapMat = trackMat(new THREE.MeshBasicMaterial({ color: '#dbeafe' }));
    const pylonCoords = [
      [-34, -46], [34, -46], [-44, -16], [44, -16], [-44, 18], [44, 18], [-28, -62], [28, -62],
    ];
    for (const [px, pz] of pylonCoords) {
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.7, 12, 10)), pylonMat);
      pole.position.set(px, 6, pz);
      group.add(pole);
      const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.6, 1.2)), pylonCapMat);
      lamp.position.set(px, 12.2, pz);
      lamp.lookAt(0, 0, 0);
      group.add(lamp);
    }

    // 3. Uniform cool white/ice-blue stadium LED rail lights along upper arches
    const ledGeo = trackGeo(new THREE.SphereGeometry(0.32, 8, 6));
    const ledBlueMat = trackMat(new THREE.MeshBasicMaterial({ color: '#7dd3fc' }));
    const ledWhiteMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f0f9ff' }));
    for (const side of [-1, 1]) {
      for (let i = 0; i < 16; i++) {
        const z = -54 + i * 7.2;
        const arcY = 16.5 + Math.sin((i / 15) * Math.PI) * 5.8;
        const bulb = new THREE.Mesh(ledGeo, i % 2 === 0 ? ledWhiteMat : ledBlueMat);
        bulb.position.set(side * (FIELD.HALF_W + 2.8), arcY, z);
        group.add(bulb);
      }
    }
    for (let i = 0; i < 12; i++) {
      const x = -34 + i * 6.2;
      const bulb = new THREE.Mesh(ledGeo, i % 2 === 0 ? ledWhiteMat : ledBlueMat);
      bulb.position.set(x, 17.5 + Math.sin((i / 11) * Math.PI) * 5.0, -FIELD.HALF_L - 2.6);
      group.add(bulb);
    }

    // 4. Hanging vertical event banners in background
    const blueBannerMat = trackMat(new THREE.MeshBasicMaterial({ color: '#1d4ed8', side: THREE.DoubleSide }));
    const orangeBannerMat = trackMat(new THREE.MeshBasicMaterial({ color: '#c2410c', side: THREE.DoubleSide }));
    for (const [bx, bz, isO] of [
      [-16, -FIELD.HALF_L - 3, false],
      [16, -FIELD.HALF_L - 3, true],
      [-FIELD.HALF_W - 4, -18, true],
      [FIELD.HALF_W + 4, -18, false],
    ] as [number, number, boolean][]) {
      const banner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 9.5)), isO ? orangeBannerMat : blueBannerMat);
      banner.position.set(bx, 14, bz);
      if (Math.abs(bx) > FIELD.HALF_W) banner.rotation.y = Math.PI / 2;
      group.add(banner);
    }
  }

  return {
    group,
    boostPads,
    crowdMesh,
    crowdBaseY,
    orangeGoalGlow,
    blueGoalGlow,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
