import * as THREE from 'three';
import {
  EMERGENCY_BUTTON_POS,
  ROOM_ZONES,
  SABOTAGE_FIX_PANELS,
  STATION_WALLS,
  TASK_STATIONS,
  VENTS,
  WARDROBE_POS,
} from './mapData';
import { ProceduralTextures } from './textures';
import { HatId, OutfitId, PetId, SuitColor } from './types';

export interface CrewmateRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  visorMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  hatSlot: THREE.Group;
  outfitSlot: THREE.Group;
  petSlot: THREE.Group;
  shieldMesh: THREE.Mesh;
  cocoonMesh: THREE.Group;
  suitMat: THREE.MeshStandardMaterial;
  packMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
}

export function buildPetMesh(petId: PetId, suit: SuitColor): THREE.Group {
  const pet = new THREE.Group();
  if (petId === 'none') return pet;

  const dark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.65 });
  const visor = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.5, roughness: 0.12 });

  if (petId === 'minicrew') {
    const mMat = new THREE.MeshStandardMaterial({ color: suit.num, roughness: 0.4, metalness: 0.1 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.22, 8, 16), mMat);
    body.position.y = 0.29;
    const glass = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.12, 6, 12), visor);
    glass.rotation.z = Math.PI / 2;
    glass.position.set(0, 0.37, 0.155);
    const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 6, 10), mMat);
    pack.position.set(0, 0.29, -0.15);
    pet.add(body, glass, pack);
  } else if (petId === 'drone') {
    const shell = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.22, metalness: 0.85 });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), shell);
    core.position.y = 0.78;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.025, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.78;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), visor);
    eye.position.set(0, 0.78, 0.16);
    pet.add(core, ring, eye);
  } else if (petId === 'dog') {
    const fur = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65, metalness: 0.05 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.24, 8, 14), fur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.24;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), fur);
    head.position.set(0, 0.38, 0.18);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), fur);
    snout.position.set(0, 0.34, 0.29);
    const gog = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.12, 6, 10), visor);
    gog.rotation.z = Math.PI / 2;
    gog.position.set(0, 0.42, 0.29);
    const earL = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.08, 6, 8), dark);
    earL.position.set(-0.13, 0.42, 0.15);
    const earR = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.08, 6, 8), dark);
    earR.position.set(0.13, 0.42, 0.15);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.12, 6, 8), fur);
    tail.rotation.x = -0.65;
    tail.position.set(0, 0.33, -0.22);
    pet.add(body, head, snout, gog, earL, earR, tail);
  } else if (petId === 'cat') {
    const coat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.55, metalness: 0.12 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.22, 8, 14), coat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.22;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 14), coat);
    head.position.set(0, 0.36, 0.18);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 8), dark);
    earL.position.set(-0.085, 0.5, 0.18);
    const earR = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 8), dark);
    earR.position.set(0.085, 0.5, 0.18);
    const eyes = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.1, 6, 10), visor);
    eyes.rotation.z = Math.PI / 2;
    eyes.position.set(0, 0.37, 0.3);
    pet.add(body, head, earL, earR, eyes);
  } else if (petId === 'crab') {
    const redShell = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.45 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), redShell);
    dome.position.y = 0.14;
    const clawL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), redShell);
    clawL.position.set(-0.24, 0.22, 0.16);
    const clawR = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), redShell);
    clawR.position.set(0.24, 0.22, 0.16);
    const eye = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.12, 6, 8), visor);
    eye.rotation.z = Math.PI / 2;
    eye.position.set(0, 0.24, 0.2);
    pet.add(dome, clawL, clawR, eye);
  } else if (petId === 'slime') {
    const jelly = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      transparent: true,
      opacity: 0.88,
    });
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), jelly);
    blob.position.y = 0.12;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), visor);
    core.position.y = 0.22;
    pet.add(blob, core);
  } else if (petId === 'ufo') {
    const hull = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.2, metalness: 0.9 });
    const glow = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 1.1 });
    const disc = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 12), hull);
    disc.scale.set(1, 0.28, 1);
    disc.position.y = 0.78;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), visor);
    dome.position.y = 0.82;
    const beamRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.024, 8, 24), glow);
    beamRing.rotation.x = Math.PI / 2;
    beamRing.position.y = 0.72;
    pet.add(disc, dome, beamRing);
  } else if (petId === 'penguin') {
    const coat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.1 });
    const belly = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const beak = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.18, 8, 14), coat);
    body.position.y = 0.26;
    const front = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), belly);
    front.scale.set(0.9, 1.15, 0.55);
    front.position.set(0, 0.24, 0.11);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 8), beak);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.34, 0.18);
    pet.add(body, front, nose);
  } else if (petId === 'dragon') {
    const scales = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.35, metalness: 0.4 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xe11d48, emissiveIntensity: 0.4, side: THREE.DoubleSide });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.22, 8, 14), scales);
    body.position.y = 0.76;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), scales);
    head.position.set(0, 0.96, 0.08);
    const wingL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 3), wingMat);
    wingL.rotation.z = 1.2;
    wingL.position.set(-0.22, 0.82, -0.05);
    const wingR = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 3), wingMat);
    wingR.rotation.z = -1.2;
    wingR.position.set(0.22, 0.82, -0.05);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    eye.position.set(0, 0.98, 0.18);
    pet.add(body, head, wingL, wingR, eye);
  }

  return pet;
}

export function buildHatMesh(hatId: HatId): THREE.Group {
  const hat = new THREE.Group();
  if (hatId === 'none') return hat;

  if (hatId === 'cap') {
    const navy = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55, metalness: 0.1 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.34, 0.20, 20), navy);
    dome.position.y = 1.72;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.34), navy);
    brim.position.set(0, 1.64, 0.24);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), gold);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, 1.74, 0.32);
    hat.add(dome, brim, badge);
  } else if (hatId === 'crown') {
    const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.18, metalness: 0.92 });
    const gem = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.4, roughness: 0.1 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.16, 16, 1, true), gold);
    band.material.side = THREE.DoubleSide;
    band.position.y = 1.73;
    hat.add(band);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.20, 6), gold);
      spike.position.set(Math.sin(ang) * 0.24, 1.88, Math.cos(ang) * 0.24);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), gem);
      orb.position.set(Math.sin(ang) * 0.24, 1.98, Math.cos(ang) * 0.24);
      hat.add(spike, orb);
    }
  } else if (hatId === 'beanie') {
    const knit = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.85, metalness: 0.0 });
    const cuff = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.88, metalness: 0.0 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), knit);
    dome.position.y = 1.63;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.07, 8, 22), cuff);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.66;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), cuff);
    pom.position.y = 1.97;
    hat.add(dome, rim, pom);
  } else if (hatId === 'tophat') {
    const silk = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.12 });
    const ribbon = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.1 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), silk);
    brim.position.y = 1.66;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.09, 20), ribbon);
    band.position.y = 1.72;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.36, 20), silk);
    crown.position.y = 1.92;
    hat.add(brim, band, crown);
  } else if (hatId === 'halo') {
    const glow = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 10, 28), glow);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.94;
    hat.add(ring);
  } else if (hatId === 'horns') {
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.35, metalness: 0.2 });
    const makeHorn = (side: number) => {
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.30, 10), hornMat);
      h.position.set(side * 0.22, 1.78, 0.04);
      h.rotation.z = -side * 0.45;
      h.rotation.x = 0.15;
      return h;
    };
    hat.add(makeHorn(-1), makeHorn(1));
  } else if (hatId === 'antenna') {
    const metal = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.25, metalness: 0.85 });
    const beacon = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.2 });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.34, 10), metal);
    mast.position.set(0.12, 1.84, -0.05);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), metal);
    dish.position.set(0.12, 1.94, 0.01);
    dish.rotation.x = Math.PI * 0.75;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), beacon);
    tip.position.set(0.12, 2.02, -0.05);
    hat.add(mast, dish, tip);
  }

  return hat;
}

// Exact torso-hugging Lathe shell matching createCrewmateMesh profile (+offset for zero Z-fighting/clipping)
function makeFittedShell(
  mat: THREE.Material,
  yMin = 0.42,
  yMax = 1.04,
  offset = 0.018,
  phiStart = 0,
  phiLength = Math.PI * 2
): THREE.Mesh {
  const fullProfile: [number, number][] = [
    [0.32, 0.36],
    [0.41, 0.55],
    [0.43, 0.95],
    [0.40, 1.32],
  ];
  const radiusAt = (y: number): number => {
    for (let i = 0; i < fullProfile.length - 1; i++) {
      const [r0, y0] = fullProfile[i];
      const [r1, y1] = fullProfile[i + 1];
      if (y >= y0 && y <= y1) {
        const t = (y - y0) / (y1 - y0);
        return r0 + (r1 - r0) * t;
      }
    }
    return 0.42;
  };
  const steps = 6;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const y = yMin + ((yMax - yMin) * i) / steps;
    pts.push(new THREE.Vector2(radiusAt(y) + offset, y));
  }
  const geo = new THREE.LatheGeometry(pts, 28, phiStart, phiLength);
  geo.scale(1.0, 1.0, 0.88);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildOutfitMesh(outfitId: OutfitId, suit: SuitColor): THREE.Group {
  const outfit = new THREE.Group();
  if (outfitId === 'standard') return outfit;

  if (outfitId === 'tuxedo') {
    const jacket = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.1, side: THREE.DoubleSide });
    const shirt = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.12 });
    const wrap = makeFittedShell(jacket, 0.44, 1.05, 0.019, Math.PI * 0.22, Math.PI * 1.56);
    const shirtFront = makeFittedShell(shirt, 0.48, 1.04, 0.015, -Math.PI * 0.22, Math.PI * 0.44);
    const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.095, 8), tieMat);
    bowL.rotation.z = -Math.PI / 2;
    bowL.position.set(-0.045, 0.96, 0.405);
    const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.095, 8), tieMat);
    bowR.rotation.z = Math.PI / 2;
    bowR.position.set(0.045, 0.96, 0.405);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), tieMat);
    knot.position.set(0, 0.96, 0.415);
    outfit.add(wrap, shirtFront, bowL, bowR, knot);
  } else if (outfitId === 'labcoat') {
    const coat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6, metalness: 0.04, side: THREE.DoubleSide });
    const badge = new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.45 });
    const body = makeFittedShell(coat, 0.40, 1.04, 0.022);
    const pocket = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.06, 6, 8), badge);
    pocket.position.set(0.18, 0.85, 0.378);
    pocket.rotation.z = Math.PI / 2;
    outfit.add(body, pocket);
  } else if (outfitId === 'armor') {
    const plate = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.24, metalness: 0.84, side: THREE.DoubleSide });
    const trim = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85 });
    const chest = makeFittedShell(plate, 0.50, 1.06, 0.03);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.038, 10, 28), plate);
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(1, 0.89, 1);
    collar.position.y = 1.04;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.045, 16), trim);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.84, 0.405);
    const pL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), plate);
    pL.position.set(-0.425, 0.99, 0);
    const pR = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), plate);
    pR.position.set(0.425, 0.99, 0);
    outfit.add(chest, collar, core, pL, pR);
  } else if (outfitId === 'captain') {
    const navy = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.28, side: THREE.DoubleSide });
    const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.9 });
    const jacket = makeFittedShell(navy, 0.42, 1.05, 0.021);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.036, 10, 28), gold);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.89, 1);
    belt.position.y = 0.56;
    const epL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.12, 6, 10), gold);
    epL.rotation.x = Math.PI / 2;
    epL.position.set(-0.37, 1.04, 0);
    const epR = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.12, 6, 10), gold);
    epR.rotation.x = Math.PI / 2;
    epR.position.set(0.37, 1.04, 0);
    outfit.add(jacket, belt, epL, epR);
  } else if (outfitId === 'hoodie') {
    const vestColor = suit.id === 'orange' ? 0x1e293b : 0xf97316;
    const vestMat = new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide });
    const cordMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const vest = makeFittedShell(vestMat, 0.44, 1.03, 0.02);
    const hoodRing = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.048, 10, 26), vestMat);
    hoodRing.rotation.x = Math.PI / 2;
    hoodRing.scale.set(1, 0.9, 1);
    hoodRing.position.y = 1.02;
    const cordL = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.19, 6, 8), cordMat);
    cordL.position.set(-0.075, 0.88, 0.395);
    const cordR = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.19, 6, 8), cordMat);
    cordR.position.set(0.075, 0.88, 0.395);
    outfit.add(vest, hoodRing, cordL, cordR);
  } else if (outfitId === 'cyberjacket') {
    const dark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.32, metalness: 0.55, side: THREE.DoubleSide });
    const neon = new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x22d3ee, emissiveIntensity: 1.0 });
    const shell = makeFittedShell(dark, 0.44, 1.05, 0.022);
    const neonCollar = new THREE.Mesh(new THREE.TorusGeometry(0.422, 0.028, 10, 28), neon);
    neonCollar.rotation.x = Math.PI / 2;
    neonCollar.scale.set(1, 0.89, 1);
    neonCollar.position.y = 1.04;
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.448, 0.02, 8, 28), neon);
    stripe.rotation.x = Math.PI / 2;
    stripe.scale.set(1, 0.89, 1);
    stripe.position.y = 0.72;
    outfit.add(shell, neonCollar, stripe);
  } else if (outfitId === 'pirate') {
    const leather = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.62, metalness: 0.12, side: THREE.DoubleSide });
    const sashMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.88 });
    const coat = makeFittedShell(leather, 0.40, 1.04, 0.024);
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.048, 10, 28), sashMat);
    sash.rotation.x = Math.PI / 2;
    sash.scale.set(1, 0.89, 1);
    sash.position.y = 0.54;
    const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), brass);
    buckle.rotation.x = Math.PI / 2;
    buckle.position.set(0, 0.54, 0.405);
    outfit.add(coat, sash, buckle);
  } else if (outfitId === 'ninja') {
    const cloth = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78, metalness: 0.08, side: THREE.DoubleSide });
    const accent = new THREE.MeshStandardMaterial({ color: 0x6366f1, emissive: 0x4f46e5, emissiveIntensity: 0.45 });
    const wrap = makeFittedShell(cloth, 0.40, 1.06, 0.018);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.052, 10, 26), accent);
    scarf.rotation.x = Math.PI / 2;
    scarf.scale.set(1, 0.9, 1);
    scarf.position.y = 1.04;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.442, 0.022, 8, 28), accent);
    band.rotation.x = Math.PI / 2;
    band.rotation.y = 0.45;
    band.scale.set(1, 0.89, 1);
    band.position.y = 0.74;
    outfit.add(wrap, scarf, band);
  } else if (outfitId === 'astronaut_pro') {
    const white = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.45, side: THREE.DoubleSide });
    const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.16, metalness: 0.92 });
    const chest = makeFittedShell(white, 0.44, 1.06, 0.026);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.032, 10, 28), gold);
    ringA.rotation.x = Math.PI / 2;
    ringA.scale.set(1, 0.89, 1);
    ringA.position.y = 1.04;
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.445, 0.026, 10, 28), gold);
    ringB.rotation.x = Math.PI / 2;
    ringB.scale.set(1, 0.89, 1);
    ringB.position.y = 0.56;
    const pL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), gold);
    pL.position.set(-0.425, 0.98, 0);
    const pR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), gold);
    pR.position.set(0.425, 0.98, 0);
    outfit.add(chest, ringA, ringB, pL, pR);
  }

  return outfit;
}

export function applyRigAppearance(
  rig: CrewmateRig,
  suit: SuitColor,
  hatId: HatId,
  outfitId: OutfitId,
  petId: PetId = 'none'
) {
  rig.suitMat.color.setHex(suit.num);
  rig.packMat.color.setHex(suit.num).multiplyScalar(0.84);
  rig.visorMat.color.setHex(suit.visorTint);
  rig.visorMat.emissive.setHex(suit.visorTint);
  (rig.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(suit.num);

  rig.hatSlot.clear();
  rig.hatSlot.add(buildHatMesh(hatId));

  rig.outfitSlot.clear();
  rig.outfitSlot.add(buildOutfitMesh(outfitId, suit));

  rig.petSlot.clear();
  rig.petSlot.add(buildPetMesh(petId, suit));
}

// Composite 7-part procedural Among-Us-inspired 3D space-suit character
// Grounded at bottom-center (y = 0)
export function createCrewmateMesh(
  suit: SuitColor,
  shadowTexture: THREE.Texture,
  isLowPower: boolean
): CrewmateRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const suitMat = new THREE.MeshStandardMaterial({
    color: suit.num,
    roughness: 0.42,
    metalness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.25,
    metalness: 0.78,
  });

  const packMat = new THREE.MeshStandardMaterial({
    color: suit.num,
    roughness: 0.55,
    metalness: 0.12,
  });
  packMat.color.multiplyScalar(0.84);

  const visorMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial = isLowPower
    ? new THREE.MeshStandardMaterial({
        color: suit.visorTint,
        roughness: 0.12,
        metalness: 0.35,
        emissive: suit.visorTint,
        emissiveIntensity: 0.22,
      })
    : new THREE.MeshPhysicalMaterial({
        color: suit.visorTint,
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        emissive: suit.visorTint,
        emissiveIntensity: 0.14,
      });

  // 1. Primary Silhouette: LatheGeometry rounded bean torso (grounded above legs)
  const profilePoints = [
    new THREE.Vector2(0.0, 0.34),
    new THREE.Vector2(0.32, 0.36),
    new THREE.Vector2(0.41, 0.55),
    new THREE.Vector2(0.43, 0.95),
    new THREE.Vector2(0.40, 1.32),
    new THREE.Vector2(0.30, 1.56),
    new THREE.Vector2(0.14, 1.68),
    new THREE.Vector2(0.0, 1.71),
  ];
  const torsoGeo = new THREE.LatheGeometry(profilePoints, isLowPower ? 14 : 24);
  torsoGeo.scale(1.0, 1.0, 0.88);
  const torsoMesh = new THREE.Mesh(torsoGeo, suitMat);
  torsoMesh.castShadow = !isLowPower;
  torsoMesh.receiveShadow = true;
  bodyGroup.add(torsoMesh);

  // 2. Rounded Visor Bezel Frame (Dark Metallic Rim)
  const bezelGeo = new THREE.CapsuleGeometry(0.165, 0.29, 8, 16);
  bezelGeo.rotateZ(Math.PI / 2);
  bezelGeo.scale(1.0, 1.0, 0.62);
  const bezelMesh = new THREE.Mesh(bezelGeo, trimMat);
  bezelMesh.position.set(0, 1.24, 0.31);
  bodyGroup.add(bezelMesh);

  // 3. Curved Glossy Visor Glass
  const visorGeo = new THREE.CapsuleGeometry(0.132, 0.29, isLowPower ? 6 : 10, isLowPower ? 12 : 18);
  visorGeo.rotateZ(Math.PI / 2);
  visorGeo.scale(1.0, 1.0, 0.65);
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorMesh.position.set(0, 1.24, 0.365);
  bodyGroup.add(visorMesh);

  // 4. Dual-Cylinder Rounded Oxygen Backpack Assembly (Back -Z)
  const packGeo = new THREE.CapsuleGeometry(0.21, 0.34, 8, 14);
  packGeo.scale(1.05, 1.0, 0.68);
  const packMesh = new THREE.Mesh(packGeo, packMat);
  packMesh.position.set(0, 0.92, -0.37);
  packMesh.castShadow = !isLowPower;
  bodyGroup.add(packMesh);

  const tankCapGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.1, 14);
  const capL = new THREE.Mesh(tankCapGeo, trimMat);
  capL.position.set(-0.11, 1.26, -0.37);
  const capR = new THREE.Mesh(tankCapGeo, trimMat);
  capR.position.set(0.11, 1.26, -0.37);
  bodyGroup.add(capL, capR);

  // 5. Rounded Helmet Dorsal Crest / Comms Fin
  const crestGeo = new THREE.CapsuleGeometry(0.042, 0.18, 6, 10);
  crestGeo.rotateX(Math.PI / 2);
  const crestMesh = new THREE.Mesh(crestGeo, trimMat);
  crestMesh.position.set(0, 1.71, -0.02);
  bodyGroup.add(crestMesh);

  // 6 & 7. Left & Right Articulated Legs + Rounded Boots
  const makeLeg = (sideX: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(sideX, 0.42, 0);

    const thighGeo = new THREE.CylinderGeometry(0.135, 0.125, 0.34, 14);
    const thigh = new THREE.Mesh(thighGeo, suitMat);
    thigh.position.set(0, -0.17, 0);
    thigh.castShadow = !isLowPower;
    legPivot.add(thigh);

    const bootGeo = new THREE.CapsuleGeometry(0.105, 0.12, 6, 12);
    bootGeo.rotateX(Math.PI / 2);
    bootGeo.scale(1.05, 0.72, 1.0);
    const boot = new THREE.Mesh(bootGeo, trimMat);
    boot.position.set(0, -0.35, 0.045);
    boot.castShadow = !isLowPower;
    legPivot.add(boot);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.17);
  const rightLeg = makeLeg(0.17);
  bodyGroup.add(leftLeg, rightLeg);

  // 8. Selection / Role Ring (subtle floor ring)
  const ringGeo = new THREE.RingGeometry(0.48, 0.56, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: suit.num,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.025;
  group.add(ringMesh);

  // 9. Soft Contact Shadow Grounding Disc
  const shadGeo = new THREE.PlaneGeometry(1.3, 1.3);
  shadGeo.rotateX(-Math.PI / 2);
  const shadMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const shadowMesh = new THREE.Mesh(shadGeo, shadMat);
  shadowMesh.position.y = 0.015;
  group.add(shadowMesh);

  // 10. Cosmetic Slots (Hats, Clothes/Outfits, Companion Pet, Hidden Shield, Morph Cocoon)
  const hatSlot = new THREE.Group();
  const outfitSlot = new THREE.Group();
  bodyGroup.add(hatSlot, outfitSlot);

  const petSlot = new THREE.Group();
  petSlot.position.set(-0.82, 0, -0.74);
  group.add(petSlot);

  // Shield is always invisible on the character model per user request
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  shieldMesh.visible = false;
  group.add(shieldMesh);

  // Shapeshifter Metamorphosis Cocoon VFX (visible during morph animation!)
  const cocoonMesh = new THREE.Group();
  const podShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.76, 20, 16),
    new THREE.MeshStandardMaterial({
      color: 0xd946ef,
      emissive: 0xa21caf,
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.56,
      roughness: 0.18,
      metalness: 0.25,
      side: THREE.DoubleSide,
    })
  );
  podShell.scale.set(0.95, 1.48, 0.95);
  podShell.position.y = 0.98;
  const swirlA = new THREE.Mesh(
    new THREE.TorusGeometry(0.74, 0.042, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xf0abfc, transparent: true, opacity: 0.9 })
  );
  swirlA.position.y = 0.85;
  swirlA.rotation.x = Math.PI / 2 - 0.32;
  const swirlB = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.036, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.85 })
  );
  swirlB.position.y = 1.24;
  swirlB.rotation.x = Math.PI / 2 + 0.36;
  cocoonMesh.add(podShell, swirlA, swirlB);
  cocoonMesh.visible = false;
  group.add(cocoonMesh);

  return {
    group,
    bodyGroup,
    leftLeg,
    rightLeg,
    visorMesh,
    ringMesh,
    shadowMesh,
    hatSlot,
    outfitSlot,
    petSlot,
    shieldMesh,
    cocoonMesh,
    suitMat,
    packMat,
    visorMat,
  };
}

export function createKillBurstMesh(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 1.35, 24),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  const slashA = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.09, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.95 })
  );
  slashA.position.y = 1.0;
  slashA.rotation.z = 0.65;
  const slashB = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.09, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
  );
  slashB.position.y = 1.0;
  slashB.rotation.z = -0.65;
  g.add(ring, slashA, slashB);
  return g;
}

// Composite 5-part Dead Body with classic severed lower suit & protruding bone
export function createDeadBodyMesh(
  suit: SuitColor,
  shadowTexture: THREE.Texture
): THREE.Group {
  const group = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({
    color: suit.num,
    roughness: 0.45,
    metalness: 0.08,
  });
  const darkMeatMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.7,
    metalness: 0.0,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.35,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.3,
    metalness: 0.75,
  });

  // Lower severed torso lying slightly tilted
  const halfGeo = new THREE.CylinderGeometry(0.41, 0.36, 0.55, 18);
  const halfMesh = new THREE.Mesh(halfGeo, suitMat);
  halfMesh.position.set(0, 0.38, 0);
  halfMesh.rotation.z = 0.12;
  group.add(halfMesh);

  // Dark severed top cap
  const meatGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.06, 18);
  const meatMesh = new THREE.Mesh(meatGeo, darkMeatMat);
  meatMesh.position.set(-0.03, 0.65, 0);
  meatMesh.rotation.z = 0.12;
  group.add(meatMesh);

  // Protruding bone shaft + dual condyle spheres
  const boneShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.44, 12), boneMat);
  boneShaft.position.set(-0.05, 0.84, 0);
  boneShaft.rotation.z = 0.12;
  group.add(boneShaft);

  const knobGeo = new THREE.SphereGeometry(0.11, 12, 12);
  const knobA = new THREE.Mesh(knobGeo, boneMat);
  knobA.position.set(-0.08, 1.04, 0.07);
  const knobB = new THREE.Mesh(knobGeo, boneMat);
  knobB.position.set(-0.08, 1.04, -0.07);
  group.add(knobA, knobB);

  // Legs
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.32), bootMat);
  legL.position.set(-0.16, 0.08, 0.05);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.32), bootMat);
  legR.position.set(0.16, 0.08, 0.05);
  group.add(legL, legR);

  // Contact shadow
  const shad = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    })
  );
  shad.rotation.x = -Math.PI / 2;
  shad.position.y = 0.015;
  group.add(shad);

  return group;
}

export interface StationSceneObjects {
  stationGroup: THREE.Group;
  roomLights: THREE.PointLight[];
  taskBeaconMeshes: Map<string, THREE.Mesh>;
  reactorRings: THREE.Mesh[];
  medScanRing: THREE.Mesh | null;
  sabotageOverlays: {
    lightsBeacon: THREE.Mesh;
    reactorBeacon: THREE.Mesh;
  };
  starField: THREE.Points;
}

export function buildStationScene(
  textures: ProceduralTextures,
  isLowPower: boolean
): StationSceneObjects {
  const stationGroup = new THREE.Group();
  const roomLights: THREE.PointLight[] = [];
  const taskBeaconMeshes = new Map<string, THREE.Mesh>();
  const reactorRings: THREE.Mesh[] = [];
  let medScanRing: THREE.Mesh | null = null;

  // 1. Exterior Deep-Space Starfield
  const starCount = isLowPower ? 450 : 1200;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 65 + Math.random() * 85;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe2e8f0,
    size: 0.55,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
  });
  const starField = new THREE.Points(starGeo, starMat);
  stationGroup.add(starField);

  // 2. Walkable Room & Corridor Floors (with metallic bump relief)
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.deckFloor,
    bumpMap: textures.deckFloor,
    bumpScale: 0.032,
    roughness: 0.46,
    metalness: 0.38,
  });

  for (const zone of ROOM_ZONES) {
    const w = zone.maxX - zone.minX;
    const d = zone.maxZ - zone.minZ;
    const floorGeo = new THREE.PlaneGeometry(w, d);
    floorGeo.rotateX(-Math.PI / 2);

    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set((zone.minX + zone.maxX) / 2, 0, (zone.minZ + zone.maxZ) / 2);
    floor.receiveShadow = true;
    stationGroup.add(floor);

    if (!zone.isHallway) {
      // Room perimeter floor accent strip (offset +0.02 Y to prevent Z-fighting)
      const trimMat = new THREE.MeshStandardMaterial({
        color: zone.accentColor,
        emissive: zone.accentColor,
        emissiveIntensity: 0.36,
        roughness: 0.32,
        metalness: 0.55,
      });
      const borderT = 0.14;
      const topStrip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.03, borderT), trimMat);
      topStrip.position.set((zone.minX + zone.maxX) / 2, 0.02, zone.minZ + 0.4);
      const botStrip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.03, borderT), trimMat);
      botStrip.position.set((zone.minX + zone.maxX) / 2, 0.02, zone.maxZ - 0.4);
      stationGroup.add(topStrip, botStrip);

      // Dedicated warm/cool interior PointLight per major room
      const light = new THREE.PointLight(0xdbeafe, 14, 24, 1.5);
      light.position.set((zone.minX + zone.maxX) / 2, 3.2, (zone.minZ + zone.maxZ) / 2);
      stationGroup.add(light);
      roomLights.push(light);
    }
  }

  // 3. Station Bulkhead Walls (layered metallic armor + bump depth)
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.bulkheadWall,
    bumpMap: textures.bulkheadWall,
    bumpScale: 0.045,
    roughness: 0.38,
    metalness: 0.56,
  });

  const capMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.72,
  });

  for (const w of STATION_WALLS) {
    const width = w.maxX - w.minX;
    const depth = w.maxZ - w.minZ;
    const height = w.height ?? 3.6;

    // Skip interior props (handled below with custom composite models)
    if (height < 2.2 || (w.minX === -31.2 && w.maxX === -28.8)) continue;

    const wallGeo = new THREE.BoxGeometry(width, height, depth);
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.position.set((w.minX + w.maxX) / 2, height / 2, (w.minZ + w.maxZ) / 2);
    wallMesh.castShadow = !isLowPower;
    wallMesh.receiveShadow = true;
    stationGroup.add(wallMesh);

    // Top dark metallic parapet cap for architectural depth
    const capMesh = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.14, depth + 0.06), capMat);
    capMesh.position.set((w.minX + w.maxX) / 2, height + 0.07, (w.minZ + w.maxZ) / 2);
    stationGroup.add(capMesh);
  }

  // 4. Cafeteria Central Meeting Table & Emergency Button (Composite 5-Part)
  const tableGroup = new THREE.Group();
  tableGroup.position.set(EMERGENCY_BUTTON_POS.x, 0, EMERGENCY_BUTTON_POS.z);

  const pedMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.45 });
  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 0.85, 8), pedMat);
  tableBase.position.y = 0.425;
  tableBase.castShadow = !isLowPower;
  tableGroup.add(tableBase);

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.55, 0.22, 8), topMat);
  tableTop.position.y = 0.96;
  tableTop.castShadow = !isLowPower;
  tableTop.receiveShadow = true;
  tableGroup.add(tableTop);

  // Hazard collar around emergency housing
  const collarMat = new THREE.MeshStandardMaterial({ map: textures.hazardTrim, roughness: 0.5, metalness: 0.2 });
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 0.14, 16), collarMat);
  collar.position.y = 1.12;
  tableGroup.add(collar);

  // Glowing Red Emergency Button
  const btnMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.2,
  });
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.18, 20), btnMat);
  btn.position.y = 1.24;
  tableGroup.add(btn);

  // Protective glass cover
  const glassDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.54, 0.34, 16),
    isLowPower
      ? new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.32,
          roughness: 0.12,
          depthWrite: false,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.32,
          roughness: 0.08,
          clearcoat: 1.0,
          depthWrite: false,
        })
  );
  glassDome.position.y = 1.32;
  tableGroup.add(glassDome);
  stationGroup.add(tableGroup);

  // 5. Reactor Twin Containment Core (Composite Animated Assembly)
  const reactorGroup = new THREE.Group();
  reactorGroup.position.set(-30, 0, 0);
  const coreCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.95, 3.6, 20),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.2,
      metalness: 0.85,
    })
  );
  coreCol.position.y = 1.8;
  reactorGroup.add(coreCol);

  const energyMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.15,
    metalness: 0.1,
  });
  const energyRod = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.4, 16), energyMat);
  energyRod.position.y = 1.8;
  reactorGroup.add(energyRod);

  for (let i = 0; i < 3; i++) {
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.09, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.8,
      })
    );
    torus.position.y = 0.9 + i * 0.95;
    torus.rotation.x = Math.PI / 2 + (i - 1) * 0.25;
    reactorGroup.add(torus);
    reactorRings.push(torus);
  }
  stationGroup.add(reactorGroup);

  // 6. Storage Cargo Crates Cluster
  const crateGroup = new THREE.Group();
  crateGroup.position.set(0, 0, 19);
  const crateMatA = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72, metalness: 0.18 });
  const crateMatB = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.65 });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 1.5), crateMatA);
  c1.position.set(-0.6, 0.65, -0.4);
  c1.castShadow = !isLowPower;
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 1.3), crateMatB);
  c2.position.set(0.65, 0.8, 0.35);
  c2.castShadow = !isLowPower;
  const c3 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 1.0), crateMatA);
  c3.position.set(-0.4, 1.7, -0.35);
  crateGroup.add(c1, c2, c3);
  stationGroup.add(crateGroup);

  // 7. MedBay Bio-Scan Platform
  const scanGroup = new THREE.Group();
  scanGroup.position.set(-19.5, 0, -8.5);
  const padMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.45, 0.14, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.75 })
  );
  padMesh.position.y = 0.07;
  scanGroup.add(padMesh);

  const ringScan = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.05, 8, 32),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    })
  );
  ringScan.rotation.x = Math.PI / 2;
  ringScan.position.y = 0.22;
  scanGroup.add(ringScan);
  medScanRing = ringScan;
  stationGroup.add(scanGroup);

  // 8. Interactive Task Consoles & Floor Beacons
  const consoleFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.8,
    roughness: 0.15,
  });

  const consoleStandGeo = new THREE.BoxGeometry(0.95, 1.25, 0.55);
  const consoleScreenGeo = new THREE.BoxGeometry(0.76, 0.48, 0.08);
  const taskBeaconGeo = new THREE.RingGeometry(0.75, 0.92, 24);

  for (const t of TASK_STATIONS) {
    const tGroup = new THREE.Group();
    tGroup.position.set(t.x, 0, t.z);
    tGroup.rotation.y = t.facingY;

    if (t.kind !== 'medscan') {
      const stand = new THREE.Mesh(consoleStandGeo, consoleFrameMat);
      stand.position.y = 0.625;
      stand.castShadow = !isLowPower;
      tGroup.add(stand);

      const screen = new THREE.Mesh(consoleScreenGeo, screenMat);
      screen.position.set(0, 1.08, 0.27);
      screen.rotation.x = -0.35;
      tGroup.add(screen);
    }

    // Subtle holographic task ring indicator (visible when task is assigned to player)
    const beacon = new THREE.Mesh(
      taskBeaconGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      })
    );
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.y = 0.03;
    beacon.visible = false;
    tGroup.add(beacon);
    taskBeaconMeshes.set(t.id, beacon);

    stationGroup.add(tGroup);
  }

  // 9. Floor Vents (Composite Grated Hatches with shared geometries)
  const ventFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 });
  const ventSlatsMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.8, metalness: 0.3 });
  const ventFrameGeo = new THREE.BoxGeometry(1.35, 0.05, 1.05);
  const ventSlatGeo = new THREE.BoxGeometry(1.08, 0.06, 0.08);
  for (const v of VENTS) {
    const vGroup = new THREE.Group();
    vGroup.position.set(v.x, 0.025, v.z);

    const frame = new THREE.Mesh(ventFrameGeo, ventFrameMat);
    vGroup.add(frame);

    for (let s = -0.36; s <= 0.37; s += 0.18) {
      const slat = new THREE.Mesh(ventSlatGeo, ventSlatsMat);
      slat.position.z = s;
      vGroup.add(slat);
    }
    stationGroup.add(vGroup);
  }

  // 10. Sabotage Fix Panels (Electrical Lights Breaker + Reactor Override)
  const makeFixBeacon = (x: number, z: number, color: number) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.15, 24),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.04, z);
    ring.visible = false;
    stationGroup.add(ring);

    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 1.3, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.8 })
    );
    panel.position.set(x, 0.65, z);
    stationGroup.add(panel);

    return ring;
  };

  const lightsBeacon = makeFixBeacon(SABOTAGE_FIX_PANELS.lights.x, SABOTAGE_FIX_PANELS.lights.z, 0xf59e0b);
  const reactorBeacon = makeFixBeacon(SABOTAGE_FIX_PANELS.reactor.x, SABOTAGE_FIX_PANELS.reactor.z, 0xef4444);

  // 11. Cafeteria Crew Wardrobe / Dressing Station (Clothes & Hats Locker)
  const wardrobeGroup = new THREE.Group();
  wardrobeGroup.position.set(WARDROBE_POS.x, 0, WARDROBE_POS.z);
  wardrobeGroup.rotation.y = Math.PI / 4;

  const lockerBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 2.5, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 })
  );
  lockerBody.position.y = 1.25;
  lockerBody.castShadow = !isLowPower;
  wardrobeGroup.add(lockerBody);

  const mirrorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.75, 0.08),
    isLowPower
      ? new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.45,
          roughness: 0.15,
          metalness: 0.55,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.38,
          roughness: 0.08,
          metalness: 0.65,
          clearcoat: 1.0,
        })
  );
  mirrorGlass.position.set(0, 1.32, 0.44);
  wardrobeGroup.add(mirrorGlass);

  const hangerBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.5, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 })
  );
  hangerBar.rotation.z = Math.PI / 2;
  hangerBar.position.set(0, 2.15, 0.52);
  wardrobeGroup.add(hangerBar);

  const wardrobePadRing = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.65, 28),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    })
  );
  wardrobePadRing.rotation.x = -Math.PI / 2;
  wardrobePadRing.position.y = 0.03;
  wardrobeGroup.add(wardrobePadRing);

  stationGroup.add(wardrobeGroup);

  // 12. Ship Overhead Roof / Ceiling Panels, Structural Trusses & Ceiling Lights
  // Uses FrontSide oriented downward (+PI/2) so interior camera sees the full enclosed ship ceiling,
  // while the elevated third-person camera above y=3.75 stays unobstructed via backface culling!
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.55,
    metalness: 0.55,
    side: THREE.FrontSide,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.38,
    metalness: 0.72,
  });
  const ceilingLightMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.95,
    roughness: 0.15,
    side: THREE.FrontSide,
  });

  for (const zone of ROOM_ZONES) {
    const w = zone.maxX - zone.minX;
    const d = zone.maxZ - zone.minZ;
    const cx = (zone.minX + zone.maxX) / 2;
    const cz = (zone.minZ + zone.maxZ) / 2;

    const roofPlate = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilingMat);
    roofPlate.rotation.x = Math.PI / 2; // normal points downward (-Y)
    roofPlate.position.set(cx, 3.74, cz);
    stationGroup.add(roofPlate);

    if (!zone.isHallway) {
      // Recessed glowing ceiling light fixture visible from inside room
      const lightPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(3.4, w * 0.32), Math.min(1.4, d * 0.2)),
        ceilingLightMat
      );
      lightPanel.rotation.x = Math.PI / 2;
      lightPanel.position.set(cx, 3.71, cz);
      stationGroup.add(lightPanel);
    }
  }

  // 13. Realistic Interior Decor: Bio-Planters, Cafeteria Tables, Space Viewport, MedBay Pods,
  // Security Monitors, Electrical Transformers, Storage Fuel Drums, & Corridor Doorway Thresholds
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.78 });
  const steelLightMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.28, metalness: 0.72 });
  const planterSoilMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.9 });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x047857,
    emissiveIntensity: 0.35,
    roughness: 0.48,
  });
  const holoCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.05,
    roughness: 0.15,
  });
  const holoAmberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const bioTubeGlassMat = new THREE.MeshStandardMaterial({
    color: 0xa7f3d0,
    emissive: 0x10b981,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.42,
    roughness: 0.12,
  });

  // 13a. Corner Bio-Planters in Cafeteria (tucked along walls)
  const planterGeo = new THREE.CylinderGeometry(0.46, 0.38, 0.56, 12);
  const soilGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.08, 12);
  const leafGeo = new THREE.DodecahedronGeometry(0.32, 0);
  const planterSpots: [number, number][] = [
    [-4.2, -8.3],
    [4.2, -8.3],
    [8.3, -4.4],
    [8.3, 4.4],
  ];
  for (const [px, pz] of planterSpots) {
    const pGrp = new THREE.Group();
    pGrp.position.set(px, 0, pz);
    const pot = new THREE.Mesh(planterGeo, steelLightMat);
    pot.position.y = 0.28;
    const soil = new THREE.Mesh(soilGeo, planterSoilMat);
    soil.position.y = 0.55;
    const foliageA = new THREE.Mesh(leafGeo, foliageMat);
    foliageA.position.set(0, 0.85, 0);
    const foliageB = new THREE.Mesh(leafGeo, foliageMat);
    foliageB.scale.set(0.7, 0.85, 0.7);
    foliageB.position.set(0.16, 1.05, -0.08);
    pGrp.add(pot, soil, foliageA, foliageB);
    stationGroup.add(pGrp);
  }

  // 13b. Cafeteria Corner Crew Booths (non-blocking corner furnishings)
  const boothTopGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.09, 14);
  const boothLegGeo = new THREE.CylinderGeometry(0.12, 0.22, 0.72, 10);
  const boothSeatGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.44, 10);
  const boothSpots: [number, number][] = [
    [6.7, -6.7],
    [6.7, 6.7],
    [-6.7, 6.7],
  ];
  for (const [bx, bz] of boothSpots) {
    const bGrp = new THREE.Group();
    bGrp.position.set(bx, 0, bz);
    const top = new THREE.Mesh(boothTopGeo, steelLightMat);
    top.position.y = 0.76;
    const leg = new THREE.Mesh(boothLegGeo, steelDarkMat);
    leg.position.y = 0.36;
    const s1 = new THREE.Mesh(boothSeatGeo, steelDarkMat);
    s1.position.set(-0.98, 0.22, 0);
    const s2 = new THREE.Mesh(boothSeatGeo, steelDarkMat);
    s2.position.set(0, 0.22, -0.98);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.16, 8), holoCyanMat);
    mug.position.set(0.25, 0.88, -0.18);
    bGrp.add(top, leg, s1, s2, mug);
    stationGroup.add(bGrp);
  }

  // 13c. Wall Holographic Telemetry Screens (Cafeteria, Security, Navigation)
  const wallScreens: { x: number; y: number; z: number; rotY: number; w: number; h: number; amber?: boolean }[] = [
    { x: 5.5, y: 2.05, z: -8.92, rotY: 0, w: 2.6, h: 1.15 },
    { x: -8.92, y: 2.05, z: 5.4, rotY: Math.PI / 2, w: 2.6, h: 1.15 },
    { x: -24.92, y: 1.95, z: 5.5, rotY: Math.PI / 2, w: 3.4, h: 1.25 },
    { x: -20.5, y: 2.0, z: -12.92, rotY: 0, w: 2.4, h: 1.1 },
    { x: 16.5, y: 2.0, z: 21.92, rotY: Math.PI, w: 2.4, h: 1.1, amber: true },
  ];
  for (const sc of wallScreens) {
    const sGrp = new THREE.Group();
    sGrp.position.set(sc.x, sc.y, sc.z);
    sGrp.rotation.y = sc.rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(sc.w + 0.16, sc.h + 0.16, 0.08), steelDarkMat);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(sc.w, sc.h),
      sc.amber ? holoAmberMat : holoCyanMat
    );
    glass.position.z = 0.045;
    sGrp.add(frame, glass);
    stationGroup.add(sGrp);
  }

  // 13d. Navigation Panoramic Deep-Space Viewport Window (North wall z = -21.92)
  const viewportGrp = new THREE.Group();
  viewportGrp.position.set(0, 2.05, -21.91);
  const vpFrame = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.95, 0.12), steelDarkMat);
  const vpCosmic = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 1.6),
    new THREE.MeshBasicMaterial({ color: 0x050b18 })
  );
  vpCosmic.position.z = 0.07;
  const vpHorizon = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 0.35),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.45 })
  );
  vpHorizon.position.set(0, -0.52, 0.075);
  const vpPlanet = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 20),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  vpPlanet.position.set(-2.2, 0.25, 0.078);
  viewportGrp.add(vpFrame, vpCosmic, vpHorizon, vpPlanet);
  for (let mx = -2.8; mx <= 2.81; mx += 2.8) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.14), steelLightMat);
    mullion.position.set(mx, 0, 0.04);
    viewportGrp.add(mullion);
  }
  stationGroup.add(viewportGrp);

  // 13e. MedBay Twin Emerald Stasis Cryo-Pods (along West wall)
  const podXs: [number, number][] = [
    [-24.2, -10.5],
    [-24.2, -6.2],
  ];
  for (const [px, pz] of podXs) {
    const pod = new THREE.Group();
    pod.position.set(px, 0, pz);
    const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.75, 0.36, 16), steelDarkMat);
    baseCap.position.y = 0.18;
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.68, 0.32, 16), steelDarkMat);
    topCap.position.y = 2.68;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 2.2, 16), bioTubeGlassMat);
    tube.position.y = 1.44;
    const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.0, 10), foliageMat);
    coreGlow.position.y = 1.44;
    pod.add(baseCap, topCap, tube, coreGlow);
    stationGroup.add(pod);
  }

  // 13f. Storage Fuel Barrels & O2 Oxygenator Tanks & Electrical Coil & Shields Beacon
  const barrelRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.45 });
  const barrelAmberMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.45 });
  const drumGeo = new THREE.CylinderGeometry(0.38, 0.38, 1.05, 12);
  const drumSpots: { x: number; z: number; red?: boolean }[] = [
    { x: 7.8, z: 14.8, red: true },
    { x: 7.1, z: 15.4 },
    { x: -7.8, z: 23.6, red: true },
    { x: 33.0, z: 5.4, red: true },
    { x: 26.2, z: 5.5 },
  ];
  for (const d of drumSpots) {
    const drum = new THREE.Mesh(drumGeo, d.red ? barrelRedMat : barrelAmberMat);
    drum.position.set(d.x, 0.525, d.z);
    stationGroup.add(drum);
  }

  // O2 Scrubbers along East wall
  for (const oz of [-5.2, -7.2]) {
    const oxyTank = new THREE.Group();
    oxyTank.position.set(25.1, 0, oz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.1, 14), bioTubeGlassMat);
    body.position.y = 1.25;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.25, 14), steelDarkMat);
    cap.position.y = 0.125;
    oxyTank.add(body, cap);
    stationGroup.add(oxyTank);
  }

  // Electrical Transformer Cabinet (East wall)
  const elecBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.3, 2.6), steelDarkMat);
  elecBox.position.set(19.3, 1.15, 16.5);
  const elecCoil = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 2.0), holoAmberMat);
  elecCoil.position.set(18.82, 1.35, 16.5);
  stationGroup.add(elecBox, elecCoil);

  // Shields Emitter Pylon (SE Shields)
  const shieldCol = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 2.6, 12), steelDarkMat);
  shieldCol.position.set(24.9, 1.3, 10.8);
  const shieldCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.6, 12), holoCyanMat);
  shieldCore.position.set(24.9, 1.45, 10.8);
  stationGroup.add(shieldCol, shieldCore);

  // 13g. Corridor Doorway Illuminated Threshold Bars (guides spatial orientation cleanly)
  const doorThresholdMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.48,
  });
  const doorThresholds: { x: number; z: number; w: number; d: number }[] = [
    { x: 0, z: -9.05, w: 3.8, d: 0.14 },
    { x: 0, z: 9.05, w: 3.8, d: 0.14 },
    { x: -9.05, z: 0, w: 0.14, d: 3.8 },
    { x: 9.05, z: 0, w: 0.14, d: 3.8 },
    { x: 0, z: -12.0, w: 3.8, d: 0.14 },
    { x: 0, z: 13.0, w: 3.8, d: 0.14 },
    { x: 25.0, z: 0, w: 0.14, d: 3.8 },
  ];
  for (const dt of doorThresholds) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(dt.w, 0.025, dt.d), doorThresholdMat);
    strip.position.set(dt.x, 0.015, dt.z);
    stationGroup.add(strip);
  }

  return {
    stationGroup,
    roomLights,
    taskBeaconMeshes,
    reactorRings,
    medScanRing,
    sabotageOverlays: { lightsBeacon, reactorBeacon },
    starField,
  };
}
