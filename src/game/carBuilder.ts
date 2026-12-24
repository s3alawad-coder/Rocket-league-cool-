import * as THREE from 'three';
import { BOOSTS, WHEELS } from '../data/presets';
import { CarLoadout, TeamColor } from '../types';
import { createCarLiveryTexture, createContactShadowTexture } from './textures';

export interface CarVisualRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelSteer: THREE.Object3D[];
  boostCones: THREE.Mesh[];
  boostLights: THREE.PointLight | null;
  dispose: () => void;
}

const sharedContactShadowTex = createContactShadowTexture();

export function buildBattleCar(
  loadout: CarLoadout,
  team: TeamColor,
  maxAniso: number,
  options?: { isHero?: boolean; disablePointLight?: boolean }
): CarVisualRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const primary = team === 'blue' ? loadout.bluePrimary : loadout.orangePrimary;
  const accent = team === 'blue' ? loadout.blueAccent : loadout.orangeAccent;
  const wheelDef = WHEELS.find((w) => w.id === loadout.wheels) || WHEELS[0];
  const boostDef = BOOSTS.find((b) => b.id === loadout.boost) || BOOSTS[0];

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const liveryTex = createCarLiveryTexture(primary, accent, loadout.decal, maxAniso);
  disposableTex.push(liveryTex);

  // High-gloss metallic clearcoat automotive paint
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: liveryTex,
      metalness: 0.48,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35,
    })
  );

  const solidPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: primary,
      metalness: 0.48,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.35,
    })
  );

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accent,
      metalness: 0.62,
      roughness: 0.22,
      emissive: new THREE.Color(accent),
      emissiveIntensity: 0.08,
    })
  );

  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#141923',
      metalness: 0.35,
      roughness: 0.58,
    })
  );

  const matteChassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0e131b',
      metalness: 0.28,
      roughness: 0.78,
    })
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e5ecf4',
      metalness: 0.96,
      roughness: 0.14,
      envMapIntensity: 1.5,
    })
  );

  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: team === 'blue' ? '#0ea5e9' : '#ff5a00',
      metalness: 0.55,
      roughness: 0.32,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#081224',
      metalness: 0.3,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.6,
      side: THREE.DoubleSide,
    })
  );

  const headlightMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fffbe6',
    })
  );

  const tailLightMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ff1f2d',
    })
  );

  // Convention: Car nose faces -Z, rear spoiler/exhaust faces +Z.
  // ExtrudeGeometry shape uses X = forward (-X rear, +X front), Y = height.
  // After rotateY(Math.PI / 2): shape +X maps to local -Z (FRONT)!
  // Let's verify: (x, y, z) rotated +90 deg around Y -> (z, y, -x). YES! +X -> -Z!

  if (loadout.body === 'octane') {
    // === HIGH-DETAIL ICONIC OCTANE BATTLE CAR ===

    // 1. Sleek sculpted center fuselage (lower tub + hood + cabin + fastback tail)
    const hullProfile = new THREE.Shape();
    hullProfile.moveTo(-2.02, 0.48); // rear diffuser top
    hullProfile.lineTo(-1.82, 0.28); // rear underbelly
    hullProfile.lineTo(1.72, 0.26); // flat front underbelly
    hullProfile.lineTo(2.12, 0.42); // pointed nose chin
    hullProfile.quadraticCurveTo(2.18, 0.58, 2.02, 0.72); // rounded nose tip
    hullProfile.lineTo(1.05, 0.94); // sweeping tapered hood
    hullProfile.quadraticCurveTo(0.84, 1.0, 0.48, 1.38); // angled windshield base
    hullProfile.quadraticCurveTo(0.28, 1.54, -0.05, 1.54); // roof peak
    hullProfile.lineTo(-0.72, 1.48); // sloped fastback roofline
    hullProfile.quadraticCurveTo(-1.18, 1.32, -1.52, 1.06); // engine deck drop
    hullProfile.lineTo(-1.98, 0.96); // aggressive rear deck
    hullProfile.lineTo(-2.08, 0.72); // tail chop
    hullProfile.closePath();

    const mainHullGeo = trackGeo(
      new THREE.ExtrudeGeometry(hullProfile, {
        depth: 1.24,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.08,
        bevelSegments: 4,
      })
    );
    mainHullGeo.translate(0, 0, -0.62);
    mainHullGeo.rotateY(Math.PI / 2);
    const mainHull = new THREE.Mesh(mainHullGeo, paintMat);
    mainHull.castShadow = true;
    mainHull.receiveShadow = true;
    bodyGroup.add(mainHull);

    // 2. Sculpted tapered nosecone & crisp twin racing stripes when decal === 'stripes'
    const noseShape = new THREE.Shape();
    noseShape.moveTo(0.85, 0.88);
    noseShape.lineTo(2.18, 0.54);
    noseShape.lineTo(2.12, 0.34);
    noseShape.lineTo(0.95, 0.32);
    noseShape.closePath();
    const noseGeo = trackGeo(
      new THREE.ExtrudeGeometry(noseShape, {
        depth: 0.86,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.05,
        bevelSegments: 3,
      })
    );
    noseGeo.translate(0, 0, -0.43);
    noseGeo.rotateY(Math.PI / 2);
    const noseMesh = new THREE.Mesh(noseGeo, solidPaintMat);
    noseMesh.castShadow = true;
    bodyGroup.add(noseMesh);

    // Crisp 3D twin racing stripes (hood + roof + nose) for razor-sharp Orange/White Octane look
    if (loadout.decal === 'stripes') {
      const stripeMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: accent,
          metalness: 0.25,
          roughness: 0.18,
          clearcoat: 1.0,
        })
      );
      for (const sx of [-0.15, 0.15]) {
        // Hood stripe
        const hoodStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.025, 1.32)), stripeMat);
        hoodStripe.position.set(sx, 0.87, -1.42);
        hoodStripe.rotation.x = 0.24;
        bodyGroup.add(hoodStripe);

        // Lower nose tip stripe
        const tipStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.022, 0.42)), stripeMat);
        tipStripe.position.set(sx, 0.65, -2.06);
        tipStripe.rotation.x = 0.58;
        bodyGroup.add(tipStripe);

        // Roof stripe
        const roofStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.03, 0.72)), stripeMat);
        roofStripe.position.set(sx, 1.62, 0.14);
        roofStripe.rotation.x = -0.04;
        bodyGroup.add(roofStripe);
      }
    }

    // Gunmetal/chrome tubular bullbar push bumper with vertical grille slats
    const gunmetalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#525c6a',
        metalness: 0.82,
        roughness: 0.34,
      })
    );
    const grilleBacking = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.28, 0.16)), matteChassisMat);
    grilleBacking.position.set(0, 0.49, -2.14);
    bodyGroup.add(grilleBacking);

    for (let g = -3; g <= 3; g++) {
      const slat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.26, 0.06)), gunmetalMat);
      slat.position.set(g * 0.11, 0.49, -2.23);
      bodyGroup.add(slat);
    }

    // Vertical bullbar uprights
    for (const side of [-1, 1]) {
      const upright = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.54, 0.11)), gunmetalMat);
      upright.position.set(side * 0.44, 0.5, -2.24);
      upright.rotation.x = -0.18;
      bodyGroup.add(upright);
    }
    // Lower skid rail & outer tubular wraps
    const lowerRail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.02, 10)), gunmetalMat);
    lowerRail.rotation.z = Math.PI / 2;
    lowerRail.position.set(0, 0.28, -2.31);
    bodyGroup.add(lowerRail);

    const midRail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 1.56, 10)), gunmetalMat);
    midRail.rotation.z = Math.PI / 2;
    midRail.position.set(0, 0.53, -2.27);
    bodyGroup.add(midRail);

    const topRail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.92, 10)), gunmetalMat);
    topRail.rotation.z = Math.PI / 2;
    topRail.position.set(0, 0.67, -2.22);
    bodyGroup.add(topRail);

    // 2 Large round outer LED spotlights on bullbar + 2 smaller lower fog lights
    for (const side of [-1, 1]) {
      // Main outer LED spotlight
      const housing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.165, 0.155, 0.2, 16)), matteChassisMat);
      housing.rotation.x = Math.PI / 2;
      housing.position.set(side * 0.72, 0.54, -2.22);
      bodyGroup.add(housing);

      const bezel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.15, 0.024, 8, 18)), gunmetalMat);
      bezel.position.set(side * 0.72, 0.54, -2.32);
      bodyGroup.add(bezel);

      const lens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.125, 16)), headlightMat);
      lens.rotation.y = Math.PI;
      lens.position.set(side * 0.72, 0.54, -2.33);
      bodyGroup.add(lens);

      // Amber side turn ring accent on outer spotlight mount
      const mountBracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.12, 0.14)), gunmetalMat);
      mountBracket.position.set(side * 0.58, 0.54, -2.2);
      bodyGroup.add(mountBracket);

      // Small lower fog light
      const fogHousing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12)), matteChassisMat);
      fogHousing.rotation.x = Math.PI / 2;
      fogHousing.position.set(side * 0.24, 0.29, -2.34);
      bodyGroup.add(fogHousing);

      const fogLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.068, 12)), headlightMat);
      fogLens.rotation.y = Math.PI;
      fogLens.position.set(side * 0.24, 0.29, -2.415);
      bodyGroup.add(fogLens);
    }

    // 3. Exposed aggressive open-wheel front suspension (wishbones + angled coilovers)
    for (const side of [-1, 1]) {
      // Upper and lower control arms
      const lowerArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.85, 8)), chromeMat);
      lowerArm.rotation.z = Math.PI / 2;
      lowerArm.position.set(side * 0.74, 0.38, -1.32);
      bodyGroup.add(lowerArm);

      const upperArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.78, 8)), carbonMat);
      upperArm.rotation.z = Math.PI / 2;
      upperArm.rotation.y = side * 0.25;
      upperArm.position.set(side * 0.72, 0.56, -1.24);
      bodyGroup.add(upperArm);

      // Exposed colored shock absorber coil
      const shock = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.56, 10)), accentMat);
      shock.position.set(side * 0.74, 0.68, -1.28);
      shock.rotation.z = side * 0.38;
      shock.rotation.x = 0.15;
      bodyGroup.add(shock);

      // Sculpted side body pod / skirt intake
      const pod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.36, 1.56)), solidPaintMat);
      pod.position.set(side * 0.78, 0.54, 0.08);
      pod.castShadow = true;
      bodyGroup.add(pod);

      const intake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.32)), matteChassisMat);
      intake.position.set(side * 0.84, 0.58, -0.58);
      bodyGroup.add(intake);

      const skirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.08, 1.72)), carbonMat);
      skirt.position.set(side * 0.84, 0.31, 0.05);
      bodyGroup.add(skirt);

      // Wide sculpted FRONT arched fender + matte-black flare lip trim!
      const fFlareShape = new THREE.Shape();
      fFlareShape.absarc(0, 0, 0.62, 0.22, Math.PI - 0.12, false);
      fFlareShape.absarc(0, 0, 0.49, Math.PI - 0.12, 0.22, true);
      const fFlareGeo = trackGeo(
        new THREE.ExtrudeGeometry(fFlareShape, {
          depth: 0.46,
          bevelEnabled: true,
          bevelThickness: 0.035,
          bevelSize: 0.025,
          bevelSegments: 2,
        })
      );
      fFlareGeo.rotateY(Math.PI / 2);
      const fFlare = new THREE.Mesh(fFlareGeo, solidPaintMat);
      fFlare.position.set(side === 1 ? 0.68 : -1.14, 0.44, -1.32);
      fFlare.castShadow = true;
      bodyGroup.add(fFlare);

      const fTrimShape = new THREE.Shape();
      fTrimShape.absarc(0, 0, 0.64, 0.22, Math.PI - 0.12, false);
      fTrimShape.absarc(0, 0, 0.57, Math.PI - 0.12, 0.22, true);
      const fTrimGeo = trackGeo(
        new THREE.ExtrudeGeometry(fTrimShape, {
          depth: 0.09,
          bevelEnabled: false,
        })
      );
      fTrimGeo.rotateY(Math.PI / 2);
      const fTrim = new THREE.Mesh(fTrimGeo, matteChassisMat);
      fTrim.position.set(side === 1 ? 1.1 : -1.19, 0.44, -1.32);
      bodyGroup.add(fTrim);

      // Subtle white racing stripe patch on front fender top when stripes decal active
      if (loadout.decal === 'stripes') {
        const fStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.44)), accentMat);
        fStripe.position.set(side * 0.94, 1.07, -1.32);
        bodyGroup.add(fStripe);
      }

      // Wide sculpted REAR flared fender over big rear wheels + matte-black flare lip trim!
      const flareShape = new THREE.Shape();
      flareShape.absarc(0, 0, 0.74, -0.1, Math.PI + 0.1, false);
      flareShape.absarc(0, 0, 0.56, Math.PI + 0.1, -0.1, true);
      const flareGeo = trackGeo(
        new THREE.ExtrudeGeometry(flareShape, {
          depth: 0.5,
          bevelEnabled: true,
          bevelThickness: 0.04,
          bevelSize: 0.03,
          bevelSegments: 2,
        })
      );
      flareGeo.rotateY(Math.PI / 2);
      const flare = new THREE.Mesh(flareGeo, solidPaintMat);
      flare.position.set(side === 1 ? 0.76 : -1.26, 0.54, 1.18);
      flare.castShadow = true;
      bodyGroup.add(flare);

      const rTrimShape = new THREE.Shape();
      rTrimShape.absarc(0, 0, 0.76, -0.1, Math.PI + 0.1, false);
      rTrimShape.absarc(0, 0, 0.67, Math.PI + 0.1, -0.1, true);
      const rTrimGeo = trackGeo(
        new THREE.ExtrudeGeometry(rTrimShape, {
          depth: 0.095,
          bevelEnabled: false,
        })
      );
      rTrimGeo.rotateY(Math.PI / 2);
      const rTrim = new THREE.Mesh(rTrimGeo, matteChassisMat);
      rTrim.position.set(side === 1 ? 1.22 : -1.315, 0.54, 1.18);
      bodyGroup.add(rTrim);

      if (loadout.decal === 'stripes') {
        const rStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.04, 0.58)), accentMat);
        rStripe.position.set(side * 1.04, 1.28, 1.18);
        bodyGroup.add(rStripe);
      }

      // Signature red corner shoulder accent right behind rear side window (matching images!)
      const redCornerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c81e1e', metalness: 0.4, roughness: 0.35 }));
      const shoulder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.14, 0.24)), redCornerMat);
      shoulder.position.set(side * 0.78, 1.18, 1.04);
      bodyGroup.add(shoulder);
    }

    // 4. Flush slanted windshield & sculpted side greenhouse glass with matte-black frames
    const wsFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.24, 0.055, 0.78)), matteChassisMat);
    wsFrame.position.set(0, 1.23, -0.63);
    wsFrame.rotation.x = 0.78;
    bodyGroup.add(wsFrame);

    const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.068, 0.68)), glassMat);
    windshield.position.set(0, 1.24, -0.63);
    windshield.rotation.x = 0.78;
    bodyGroup.add(windshield);

    const roofCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.08, 0.88)), solidPaintMat);
    roofCap.position.set(0, 1.54, 0.25);
    bodyGroup.add(roofCap);

    // 5 small black shark-fin vortex generators across top roof edge (matching images!)
    for (let f = -2; f <= 2; f++) {
      const fin = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.05, 0.12, 4)), matteChassisMat);
      fin.position.set(f * 0.2, 1.63, 0.42);
      fin.rotation.x = 0.45;
      fin.rotation.y = Math.PI / 4;
      bodyGroup.add(fin);
    }

    // Top rectangular black supercharger/blower air scoop sitting behind roof!
    const scoopBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.14, 0.72)), matteChassisMat);
    scoopBase.position.set(0, 1.68, 0.85);
    bodyGroup.add(scoopBase);

    const scoopHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.22, 0.56)), carbonMat);
    scoopHousing.position.set(0, 1.82, 0.78);
    bodyGroup.add(scoopHousing);

    const scoopIntake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.14, 0.08)), trackMat(new THREE.MeshBasicMaterial({ color: '#04060b' })));
    scoopIntake.position.set(0, 1.82, 0.49);
    bodyGroup.add(scoopIntake);

    // Side windows with sharp black perimeter frames
    for (const side of [-1, 1]) {
      const winShape = new THREE.Shape();
      winShape.moveTo(-0.98, 1.02);
      winShape.lineTo(0.55, 1.0);
      winShape.lineTo(0.22, 1.42);
      winShape.lineTo(-0.68, 1.38);
      winShape.closePath();

      const frameGeo = trackGeo(new THREE.ShapeGeometry(winShape));
      frameGeo.rotateY(Math.PI / 2);
      const frame = new THREE.Mesh(frameGeo, matteChassisMat);
      frame.position.set(side * 0.758, 0, 0);
      frame.scale.set(1, 1.05, 1.04);
      bodyGroup.add(frame);

      const winGeo = trackGeo(new THREE.ShapeGeometry(winShape));
      winGeo.rotateY(Math.PI / 2);
      const win = new THREE.Mesh(winGeo, glassMat);
      win.position.set(side * 0.77, 0, 0);
      bodyGroup.add(win);
    }

    // 5. Detailed rear exposed RED valve-cover V8 engine bay & black roll-cage struts!
    const engineBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.36, 0.88)), carbonMat);
    engineBlock.position.set(0, 1.06, 1.18);
    bodyGroup.add(engineBlock);

    const redValveMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#b91c1c',
        metalness: 0.45,
        roughness: 0.32,
        clearcoat: 0.7,
      })
    );
    for (const side of [-1, 1]) {
      const valveCover = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.2, 0.76)), redValveMat);
      valveCover.position.set(side * 0.31, 1.25, 1.16);
      valveCover.rotation.z = side * -0.28;
      bodyGroup.add(valveCover);

      // Diagonal black rollbar
      const bar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.96, 8)), matteChassisMat);
      bar.position.set(side * 0.56, 1.25, 1.18);
      bar.rotation.x = 0.78;
      bodyGroup.add(bar);
    }

    // 6. Iconic raised Octane boomerang rear spoiler wing
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.86, 0.24)), matteChassisMat);
      strut.position.set(side * 0.52, 1.48, 1.66);
      strut.rotation.x = -0.34;
      bodyGroup.add(strut);
    }
    // Swept main blade
    const wingBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.26, 0.095, 0.46)), solidPaintMat);
    wingBlade.position.set(0, 1.9, 1.84);
    wingBlade.rotation.x = -0.22;
    wingBlade.castShadow = true;
    bodyGroup.add(wingBlade);

    // Wing underside dark plate
    const wingGurney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.26, 0.06, 0.1)), matteChassisMat);
    wingGurney.position.set(0, 1.98, 2.05);
    bodyGroup.add(wingGurney);

    // Aggressive angled endplates (painted outer + matte black inset like images!)
    const epShape = new THREE.Shape();
    epShape.moveTo(-0.34, -0.18);
    epShape.lineTo(0.32, -0.12);
    epShape.lineTo(0.42, 0.22);
    epShape.lineTo(-0.22, 0.14);
    epShape.closePath();
    const epGeo = trackGeo(new THREE.ExtrudeGeometry(epShape, { depth: 0.07, bevelEnabled: false }));
    epGeo.rotateY(Math.PI / 2);
    for (const side of [-1, 1]) {
      const ep = new THREE.Mesh(epGeo, solidPaintMat);
      ep.position.set(side === 1 ? 1.12 : -1.19, 1.9, 1.86);
      bodyGroup.add(ep);

      const epInset = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.18, 0.48)), matteChassisMat);
      epInset.position.set(side * 1.155, 1.89, 1.87);
      bodyGroup.add(epInset);
    }
  } else if (loadout.body === 'dominus') {
    // === DOMINUS SLEEK WIDE MUSCLE WEDGE ===
    const domShape = new THREE.Shape();
    domShape.moveTo(-2.12, 0.34);
    domShape.lineTo(2.15, 0.28);
    domShape.lineTo(2.22, 0.62);
    domShape.lineTo(1.25, 0.86);
    domShape.lineTo(0.48, 0.94);
    domShape.lineTo(0.05, 1.32);
    domShape.lineTo(-0.98, 1.3);
    domShape.lineTo(-1.82, 0.92);
    domShape.lineTo(-2.15, 0.84);
    domShape.closePath();

    const hullGeo = trackGeo(
      new THREE.ExtrudeGeometry(domShape, {
        depth: 1.86,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.08,
        bevelSegments: 3,
      })
    );
    hullGeo.translate(0, 0, -0.93);
    hullGeo.rotateY(Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    bodyGroup.add(hull);

    const ws = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.06, 0.72)), glassMat);
    ws.position.set(0, 1.14, -0.26);
    ws.rotation.x = 0.88;
    bodyGroup.add(ws);

    for (const side of [-1, 1]) {
      const scoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.16, 1.15)), accentMat);
      scoop.position.set(side * 0.42, 0.96, -1.05);
      bodyGroup.add(scoop);

      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.12, 0.12)), headlightMat);
      hl.position.set(side * 0.64, 0.56, -2.24);
      bodyGroup.add(hl);
    }

    const spoiler = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.08, 0.24, 0.34)), accentMat);
    spoiler.position.set(0, 1.12, 2.08);
    spoiler.rotation.x = -0.35;
    bodyGroup.add(spoiler);
  } else {
    // === FENNEC BOXY RALLY HOT-HATCH ===
    const fenShape = new THREE.Shape();
    fenShape.moveTo(-1.88, 0.34);
    fenShape.lineTo(1.88, 0.3);
    fenShape.lineTo(1.96, 0.68);
    fenShape.lineTo(1.65, 0.9);
    fenShape.lineTo(0.88, 0.96);
    fenShape.lineTo(0.42, 1.56);
    fenShape.lineTo(-1.42, 1.54);
    fenShape.lineTo(-1.84, 0.96);
    fenShape.closePath();

    const hullGeo = trackGeo(
      new THREE.ExtrudeGeometry(fenShape, {
        depth: 1.72,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.08,
        bevelSegments: 3,
      })
    );
    hullGeo.translate(0, 0, -0.86);
    hullGeo.rotateY(Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    bodyGroup.add(hull);

    const ws = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.06, 0.72)), glassMat);
    ws.position.set(0, 1.26, -0.66);
    ws.rotation.x = 0.68;
    bodyGroup.add(ws);

    const lip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.86, 0.11, 0.42)), accentMat);
    lip.position.set(0, 1.64, 1.48);
    lip.rotation.x = -0.18;
    bodyGroup.add(lip);

    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.14, 0.12)), headlightMat);
      hl.position.set(side * 0.56, 0.68, -1.96);
      bodyGroup.add(hl);
    }
  }

  // Rear diffuser & LED tail lights
  const diffuser = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.28, 0.34)), matteChassisMat);
  diffuser.position.set(0, 0.42, 1.94);
  bodyGroup.add(diffuser);

  for (const side of [-1, 1]) {
    const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.11, 0.1)), tailLightMat);
    tl.position.set(side * 0.56, 0.82, 2.08);
    bodyGroup.add(tl);
  }

  // Twin Chrome Rocket Thrusters + Dynamic Jet Flame Cones
  const boostCones: THREE.Mesh[] = [];
  const boostOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: boostDef.outer,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const boostCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: boostDef.core,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  for (const side of [-1, 1]) {
    const shroud = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.29, 0.64, 16)), chromeMat);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(side * 0.38, 0.64, 1.98);
    bodyGroup.add(shroud);

    const lipRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.23, 0.032, 8, 16)), carbonMat);
    lipRing.position.set(side * 0.38, 0.64, 2.3);
    bodyGroup.add(lipRing);

    const nozzle = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.18, 16)), boostCoreMat);
    nozzle.position.set(side * 0.38, 0.64, 2.31);
    bodyGroup.add(nozzle);

    const outerCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 2.3, 12)), boostOuterMat);
    outerCone.rotation.x = Math.PI / 2;
    outerCone.position.set(side * 0.38, 0.64, 3.35);
    outerCone.scale.set(0.45, 0.16, 0.45);
    bodyGroup.add(outerCone);
    boostCones.push(outerCone);
  }

  let boostLights: THREE.PointLight | null = null;
  if (options?.isHero && !options?.disablePointLight) {
    boostLights = new THREE.PointLight(boostDef.outer, 0.7, 9);
    boostLights.position.set(0, 0.75, 2.95);
    bodyGroup.add(boostLights);
  }

  // === 4 DEEP-TREAD CONCAVE WHEELS WITH BRAKE CALIPERS ===
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#10141c',
      roughness: 0.9,
      metalness: 0.08,
    })
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: wheelDef.color,
      metalness: wheelDef.glow ? 0.55 : 0.92,
      roughness: wheelDef.glow ? 0.18 : 0.2,
      emissive: wheelDef.glow ? new THREE.Color(wheelDef.color) : new THREE.Color('#000000'),
      emissiveIntensity: wheelDef.glow ? 1.1 : 0,
    })
  );

  const wheels: THREE.Object3D[] = [];
  const frontWheelSteer: THREE.Object3D[] = [];
  const wheelCoords = [
    { x: -1.12, y: 0.46, z: -1.32, front: true, rad: 0.46, w: 0.44 },
    { x: 1.12, y: 0.46, z: -1.32, front: true, rad: 0.46, w: 0.44 },
    { x: -1.18, y: 0.56, z: 1.18, front: false, rad: 0.56, w: 0.56 },
    { x: 1.18, y: 0.56, z: 1.18, front: false, rad: 0.56, w: 0.56 },
  ];

  for (const wc of wheelCoords) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wc.x, wc.y, wc.z);
    bodyGroup.add(steerPivot);
    if (wc.front) frontWheelSteer.push(steerPivot);

    // Static brake caliper tucked inside rim
    const caliper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.28, 0.18)), caliperMat);
    caliper.position.set(Math.sign(wc.x) * -0.06, 0.06, 0.16);
    steerPivot.add(caliper);

    const spinPivot = new THREE.Group();
    steerPivot.add(spinPivot);
    wheels.push(spinPivot);

    // Tire carcass
    const tireGeo = trackGeo(new THREE.CylinderGeometry(wc.rad, wc.rad, wc.w, 24));
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spinPivot.add(tire);

    // Beveled tire sidewall rings
    const sideDir = Math.sign(wc.x);
    const barrelRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(wc.rad * 0.72, 0.055, 8, 24)),
      chromeMat
    );
    barrelRing.rotation.y = Math.PI / 2;
    barrelRing.position.x = sideDir * (wc.w * 0.46);
    spinPivot.add(barrelRing);

    // Recessed rim face
    const rimGeo = trackGeo(new THREE.CylinderGeometry(wc.rad * 0.66, wc.rad * 0.66, wc.w * 0.78, 18));
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    spinPivot.add(rim);

    // 10-spoke concave alloy star (matching Octane reference images!)
    const spokeColorMat = loadout.wheels === 'dieci' ? carbonMat : chromeMat;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.072, wc.rad * 0.62, 0.048)),
        spokeColorMat
      );
      spoke.position.set(
        sideDir * (wc.w * 0.42),
        Math.cos(a) * (wc.rad * 0.34),
        Math.sin(a) * (wc.rad * 0.34)
      );
      spoke.rotation.x = -a;
      spinPivot.add(spoke);
    }

    // Center hub cap
    const hub = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12)),
      loadout.wheels === 'dieci' ? matteChassisMat : accentMat
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = sideDir * (wc.w * 0.47);
    spinPivot.add(hub);
  }

  // === OPTIONAL TOPPERS ===
  const topperY = loadout.body === 'fennec' ? 1.56 : loadout.body === 'dominus' ? 1.38 : 1.58;
  if (loadout.topper === 'fin') {
    const finMat = trackMat(new THREE.MeshStandardMaterial({ color: accent, metalness: 0.72, roughness: 0.25 }));
    const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.34, 0.92)), finMat);
    fin.position.set(0, topperY + 0.16, 0.18);
    fin.rotation.x = -0.18;
    bodyGroup.add(fin);
  } else if (loadout.topper === 'crown') {
    const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.96, roughness: 0.16 }));
    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.34, 0.28, 0.22, 8)), goldMat);
    band.position.set(0, topperY + 0.12, 0.18);
    bodyGroup.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const point = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.08, 0.2, 5)), goldMat);
      point.position.set(Math.cos(a) * 0.27, topperY + 0.3, 0.18 + Math.sin(a) * 0.27);
      bodyGroup.add(point);
    }
  } else if (loadout.topper === 'mohawk') {
    const mohawkMat = trackMat(new THREE.MeshStandardMaterial({ color: accent, roughness: 0.35, metalness: 0.25 }));
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.44 - Math.abs(i - 2) * 0.06, 6)), mohawkMat);
      spike.position.set(0, topperY + 0.14, -0.32 + i * 0.24);
      spike.rotation.x = -0.2;
      bodyGroup.add(spike);
    }
  } else if (loadout.topper === 'cone') {
    const coneMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ff6a00', roughness: 0.55 }));
    const stripeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }));
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.08, 0.6)), coneMat);
    base.position.set(0, topperY + 0.04, 0.16);
    const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.24, 0.58, 12)), coneMat);
    cone.position.set(0, topperY + 0.35, 0.16);
    const stripe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.17, 0.11, 12)), stripeMat);
    stripe.position.set(0, topperY + 0.33, 0.16);
    bodyGroup.add(base, cone, stripe);
  }

  // === OPTIONAL ANTENNAS (Curly Straw & Flags) ===
  if (loadout.antenna && loadout.antenna !== 'none') {
    const antX = 0.86;
    const antZ = 1.68;
    if (loadout.antenna === 'curly_straw') {
      const strawMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 0.35, roughness: 0.3 }));
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const r = i > 3 && i < 20 ? 0.14 : 0.02;
        pts.push(new THREE.Vector3(antX + Math.sin(t * Math.PI * 6) * r, 1.05 + t * 1.9, antZ + Math.cos(t * Math.PI * 6) * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 32, 0.032, 8, false));
      const tube = new THREE.Mesh(tubeGeo, strawMat);
      bodyGroup.add(tube);
      const topOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 10)), trackMat(new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#facc15', emissiveIntensity: 0.4 })));
      topOrb.position.set(antX, 3.02, antZ);
      bodyGroup.add(topOrb);
    } else {
      const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.7, roughness: 0.3 }));
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 1.9, 6)), poleMat);
      pole.position.set(antX, 2.0, antZ);
      bodyGroup.add(pole);
      const flagColors: Record<string, string> = {
        flag_sa: '#006c35',
        flag_ae: '#00732f',
        flag_dz: '#006233',
        flag_eg: '#ce1126',
        flag_ar: '#74acdf',
      };
      const fCol = flagColors[loadout.antenna] || '#0ea5e9';
      const flag = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.04, 0.42, 0.68)),
        trackMat(new THREE.MeshStandardMaterial({ color: fCol, roughness: 0.65 }))
      );
      flag.position.set(antX, 2.7, antZ + 0.34);
      bodyGroup.add(flag);
    }
  }

  // Deep grounded contact shadow directly beneath car
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: sharedContactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 5.6)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.035;
  root.add(contactShadow);

  return {
    root,
    bodyGroup,
    wheels,
    frontWheelSteer,
    boostCones,
    boostLights,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTex.forEach((t) => t.dispose());
    },
  };
}
