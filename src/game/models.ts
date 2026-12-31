import * as THREE from 'three';
import { WALL_HEIGHT } from './catalog';
import { TextureLibrary } from './textures';

export interface DoorPivot {
  pivot: THREE.Group;
  axis: 'y' | 'x';
  openAngle: number;
  slideZ?: number;
}

export interface BuiltModel {
  group: THREE.Group;
  emissives: THREE.MeshStandardMaterial[];
  pointLights: THREE.PointLight[];
  waterMesh?: THREE.Mesh;
  doorPivots?: DoorPivot[];
  tvScreenMat?: THREE.MeshStandardMaterial;
  interiorLight?: THREE.PointLight;
  burnerMats?: THREE.MeshStandardMaterial[];
  discoRig?: THREE.Group;
  carRig?: THREE.Group;
  carWheels?: THREE.Object3D[];
}

// Helper: creates a box mesh positioned with its bottom at yBottom
function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  yBottom = 0,
  z = 0,
  castShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, yBottom + h / 2, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function cyl(
  rTop: number,
  rBot: number,
  h: number,
  seg: number,
  mat: THREE.Material,
  x = 0,
  yBottom = 0,
  z = 0,
  castShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  m.position.set(x, yBottom + h / 2, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function stdMat(color: THREE.ColorRepresentation, roughness = 0.7, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

export function buildFurnitureModel(
  catalogId: string,
  primaryHex: string,
  textures: TextureLibrary,
  isSoftwareGl: boolean,
): BuiltModel {
  const group = new THREE.Group();
  const emissives: THREE.MeshStandardMaterial[] = [];
  const pointLights: THREE.PointLight[] = [];
  const doorPivots: DoorPivot[] = [];
  const burnerMats: THREE.MeshStandardMaterial[] = [];
  const carWheels: THREE.Object3D[] = [];
  let waterMesh: THREE.Mesh | undefined;
  let tvScreenMat: THREE.MeshStandardMaterial | undefined;
  let interiorLight: THREE.PointLight | undefined;
  let discoRig: THREE.Group | undefined;
  let carRig: THREE.Group | undefined;

  const primary = stdMat(primaryHex, 0.78, 0.04);
  const darkWood = stdMat('#4a3525', 0.62, 0.05);
  const oakWood = stdMat('#b48657', 0.58, 0.04);
  const steel = stdMat('#b9c0c7', 0.25, 0.86);
  const darkMetal = stdMat('#2c3138', 0.34, 0.78);
  const brass = stdMat('#c89f54', 0.22, 0.9);
  const ceramic = stdMat('#f1efe9', 0.18, 0.05);
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xdff2f8,
    roughness: 0.06,
    metalness: 0.05,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 0.42,
    depthWrite: false,
  });

  const makeLampGlow = (hex = 0xffdd9c, intensity = 1.6, dist = 8.5, y = 1.5, x = 0, z = 0) => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfff5dc,
      emissive: hex,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.0,
    });
    emissives.push(mat);
    const pl = new THREE.PointLight(hex, intensity * 0.25, dist, 1.8);
    pl.position.set(x, y, z);
    pl.userData.baseIntensity = intensity;
    pl.castShadow = false;
    group.add(pl);
    pointLights.push(pl);
    return mat;
  };

  const addLegs = (w: number, d: number, legH: number, legR: number, mat: THREE.Material, inset = 0.1) => {
    const xs = [-w / 2 + inset, w / 2 - inset];
    const zs = [-d / 2 + inset, d / 2 - inset];
    for (const x of xs) {
      for (const z of zs) {
        group.add(cyl(legR * 0.8, legR, legH, 8, mat, x, 0, z));
      }
    }
  };

  switch (catalogId) {
    case 'sofa_modern': {
      const fab = stdMat(primaryHex, 0.92, 0.0);
      const cushion = stdMat(primaryHex, 0.88, 0.0);
      const pillowMat = stdMat('#ebe5db', 0.9, 0.0);
      addLegs(2.2, 0.82, 0.14, 0.04, darkWood, 0.12);
      group.add(box(2.35, 0.18, 0.92, darkWood, 0, 0.13, 0));
      group.add(box(2.05, 0.18, 0.84, fab, 0, 0.3, 0.04));
      group.add(box(2.35, 0.44, 0.22, fab, 0, 0.31, -0.35));
      group.add(box(0.18, 0.38, 0.88, fab, -1.08, 0.3, 0.02));
      group.add(box(0.18, 0.38, 0.88, fab, 1.08, 0.3, 0.02));
      // 3 back cushions & 2 throw pillows
      for (let i = -1; i <= 1; i++) {
        group.add(box(0.62, 0.34, 0.14, cushion, i * 0.65, 0.47, -0.18));
      }
      const p1 = box(0.32, 0.28, 0.1, pillowMat, -0.78, 0.48, -0.02);
      p1.rotation.y = 0.35;
      p1.rotation.z = -0.15;
      group.add(p1);
      const p2 = box(0.32, 0.28, 0.1, pillowMat, 0.78, 0.48, -0.02);
      p2.rotation.y = -0.35;
      p2.rotation.z = 0.15;
      group.add(p2);
      break;
    }

    case 'sofa_sectional': {
      const fab = stdMat(primaryHex, 0.9, 0.0);
      const trim = stdMat('#3c2d21', 0.55, 0.08);
      const pillowMat = stdMat('#b97d56', 0.86, 0.0);
      // Main run
      group.add(box(3.15, 0.14, 0.96, trim, 0, 0, -0.6));
      group.add(box(3.12, 0.22, 0.92, fab, 0, 0.14, -0.6));
      group.add(box(3.12, 0.45, 0.22, fab, 0, 0.36, -0.96));
      group.add(box(0.2, 0.42, 0.94, fab, -1.46, 0.14, -0.6));
      // Chaise wing
      group.add(box(1.05, 0.14, 1.45, trim, 1.05, 0, 0.58));
      group.add(box(1.02, 0.22, 1.42, fab, 1.05, 0.14, 0.58));
      group.add(box(0.2, 0.42, 2.25, fab, 1.48, 0.14, 0.18));
      for (let i = 0; i < 4; i++) {
        group.add(box(0.68, 0.36, 0.15, fab, -1.05 + i * 0.7, 0.38, -0.78));
      }
      const p1 = box(0.34, 0.3, 0.1, pillowMat, -1.15, 0.39, -0.58);
      p1.rotation.y = 0.42;
      group.add(p1);
      const p2 = box(0.34, 0.3, 0.1, pillowMat, 1.18, 0.39, -0.52);
      p2.rotation.y = -0.36;
      group.add(p2);
      break;
    }

    case 'armchair': {
      const fab = stdMat(primaryHex, 0.88, 0.0);
      addLegs(0.76, 0.74, 0.24, 0.032, oakWood, 0.08);
      group.add(box(0.76, 0.14, 0.74, fab, 0, 0.24, 0));
      group.add(box(0.72, 0.16, 0.68, fab, 0, 0.36, 0.02));
      const back = box(0.72, 0.42, 0.16, fab, 0, 0.42, -0.28);
      back.rotation.x = -0.14;
      group.add(back);
      group.add(box(0.08, 0.06, 0.64, oakWood, -0.38, 0.52, -0.02));
      group.add(box(0.08, 0.06, 0.64, oakWood, 0.38, 0.52, -0.02));
      group.add(box(0.06, 0.26, 0.06, oakWood, -0.38, 0.28, 0.26));
      group.add(box(0.06, 0.26, 0.06, oakWood, 0.38, 0.28, 0.26));
      break;
    }

    case 'coffee_table': {
      addLegs(1.24, 0.68, 0.38, 0.03, primary, 0.06);
      group.add(box(1.32, 0.05, 0.72, primary, 0, 0.15, 0));
      group.add(box(1.36, 0.04, 0.76, darkMetal, 0, 0.36, 0));
      group.add(box(1.32, 0.028, 0.72, glass, 0, 0.4, 0, false));
      // Decorative tray + ceramic bowl
      group.add(box(0.36, 0.03, 0.26, oakWood, -0.24, 0.428, 0));
      group.add(cyl(0.1, 0.06, 0.08, 12, ceramic, -0.24, 0.458, 0));
      group.add(box(0.26, 0.04, 0.2, stdMat('#4d6073', 0.7, 0.0), 0.28, 0.428, 0.08));
      break;
    }

    case 'tv_unit': {
      const credenza = stdMat(primaryHex, 0.54, 0.08);
      addLegs(2.0, 0.42, 0.18, 0.025, darkMetal, 0.1);
      group.add(box(2.15, 0.38, 0.48, credenza, 0, 0.18, 0));
      // Cabinet door seams & brass pulls
      group.add(box(0.68, 0.32, 0.02, credenza, -0.7, 0.21, 0.245));
      group.add(box(0.68, 0.32, 0.02, credenza, 0, 0.21, 0.245));
      group.add(box(0.68, 0.32, 0.02, credenza, 0.7, 0.21, 0.245));
      group.add(box(0.12, 0.02, 0.03, brass, -0.45, 0.36, 0.265));
      group.add(box(0.12, 0.02, 0.03, brass, 0.45, 0.36, 0.265));
      // Soundbar
      group.add(box(1.15, 0.06, 0.11, darkMetal, 0, 0.56, 0.12));
      // TV Stand & Slim Panel
      group.add(box(0.54, 0.03, 0.24, darkMetal, 0, 0.56, -0.04));
      group.add(box(0.14, 0.16, 0.05, darkMetal, 0, 0.59, -0.08));
      group.add(box(1.66, 0.94, 0.045, darkMetal, 0, 0.7, -0.08));
      const tvMat = new THREE.MeshStandardMaterial({
        map: textures.getTvScreenTexture(),
        emissiveMap: textures.getTvScreenTexture(),
        emissive: 0xffffff,
        emissiveIntensity: 0.12,
        roughness: 0.22,
        metalness: 0.15,
      });
      tvScreenMat = tvMat;
      emissives.push(tvMat);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 0.86), tvMat);
      screen.position.set(0, 1.17, -0.055);
      group.add(screen);
      break;
    }

    case 'bookshelf': {
      const wood = stdMat(primaryHex, 0.62, 0.04);
      group.add(box(0.06, 2.08, 0.4, wood, -0.7, 0, 0));
      group.add(box(0.06, 2.08, 0.4, wood, 0.7, 0, 0));
      group.add(box(1.42, 2.08, 0.03, darkWood, 0, 0, -0.19));
      const bookColors = ['#a64f41', '#4d6f82', '#c8a359', '#4c6e58', '#d9d3c7', '#6c5a75'];
      for (let s = 0; s < 5; s++) {
        const sy = 0.06 + s * 0.48;
        group.add(box(1.36, 0.04, 0.38, wood, 0, sy, 0));
        if (s < 4) {
          let bx = -0.56;
          for (let b = 0; b < 7; b++) {
            const bw = 0.055 + ((s * 7 + b * 3) % 4) * 0.015;
            const bh = 0.24 + ((s * 5 + b * 11) % 5) * 0.028;
            if (bx + bw > 0.56) break;
            const bm = stdMat(bookColors[(s + b) % bookColors.length], 0.76, 0.0);
            group.add(box(bw, bh, 0.22, bm, bx + bw / 2, sy + 0.04, 0.02));
            bx += bw + 0.025 + (b === 3 ? 0.14 : 0);
          }
        }
      }
      // Interactive hinged glass/wood cabinet doors on lower half of bookshelf
      const leftShelfPivot = new THREE.Group();
      leftShelfPivot.position.set(-0.67, 0.08, 0.2);
      leftShelfPivot.add(box(0.66, 0.94, 0.03, wood, 0.33, 0, 0));
      leftShelfPivot.add(box(0.48, 0.72, 0.035, glass, 0.33, 0.11, 0, false));
      leftShelfPivot.add(box(0.03, 0.18, 0.04, brass, 0.59, 0.38, 0.025));
      group.add(leftShelfPivot);
      doorPivots.push({ pivot: leftShelfPivot, axis: 'y', openAngle: -1.85 });

      const rightShelfPivot = new THREE.Group();
      rightShelfPivot.position.set(0.67, 0.08, 0.2);
      rightShelfPivot.add(box(0.66, 0.94, 0.03, wood, -0.33, 0, 0));
      rightShelfPivot.add(box(0.48, 0.72, 0.035, glass, -0.33, 0.11, 0, false));
      rightShelfPivot.add(box(0.03, 0.18, 0.04, brass, -0.59, 0.38, 0.025));
      group.add(rightShelfPivot);
      doorPivots.push({ pivot: rightShelfPivot, axis: 'y', openAngle: 1.85 });
      break;
    }

    case 'area_rug': {
      const rugMat = stdMat(primaryHex, 0.96, 0.0);
      const borderMat = stdMat('#8d7c68', 0.96, 0.0);
      group.add(box(2.96, 0.025, 2.16, borderMat, 0, 0.01, 0, false));
      group.add(box(2.68, 0.03, 1.88, rugMat, 0, 0.012, 0, false));
      break;
    }

    case 'bed_queen': {
      const linen = stdMat(primaryHex, 0.9, 0.0);
      const sheet = stdMat('#f0ede6', 0.92, 0.0);
      const head = stdMat('#5f554c', 0.85, 0.0);
      // Base frame + legs
      addLegs(1.88, 2.18, 0.12, 0.038, darkWood, 0.1);
      group.add(box(1.94, 0.2, 2.24, oakWood, 0, 0.12, 0));
      // Tall upholstered headboard
      group.add(box(2.04, 1.15, 0.16, head, 0, 0.12, -1.04));
      group.add(box(1.94, 0.86, 0.04, stdMat('#6f6459', 0.88, 0.0), 0, 0.36, -0.95));
      // Mattress
      group.add(box(1.82, 0.26, 2.02, sheet, 0, 0.32, 0.04));
      // Duvet folded across bottom 2/3
      group.add(box(1.88, 0.22, 1.48, linen, 0, 0.38, 0.34));
      // Folded throw blanket
      group.add(box(1.9, 0.08, 0.45, stdMat('#8d725d', 0.9, 0.0), 0, 0.56, 0.78));
      // Four layered pillows
      group.add(box(0.76, 0.16, 0.44, sheet, -0.44, 0.58, -0.68));
      group.add(box(0.76, 0.16, 0.44, sheet, 0.44, 0.58, -0.68));
      group.add(box(0.46, 0.18, 0.32, linen, -0.42, 0.62, -0.42));
      group.add(box(0.46, 0.18, 0.32, linen, 0.42, 0.62, -0.42));
      break;
    }

    case 'nightstand': {
      const wood = stdMat(primaryHex, 0.56, 0.05);
      addLegs(0.5, 0.42, 0.16, 0.022, darkMetal, 0.05);
      group.add(box(0.56, 0.38, 0.46, wood, 0, 0.16, 0));
      group.add(box(0.48, 0.14, 0.02, wood, 0, 0.36, 0.235));
      group.add(box(0.48, 0.14, 0.02, wood, 0, 0.19, 0.235));
      group.add(box(0.09, 0.018, 0.024, brass, 0, 0.43, 0.25));
      group.add(box(0.09, 0.018, 0.024, brass, 0, 0.26, 0.25));
      // Table lamp
      group.add(cyl(0.06, 0.09, 0.22, 12, ceramic, 0, 0.54, 0));
      const shadeMat = makeLampGlow(0xffdca0, 1.3, 6.5, 0.9, 0, 0);
      group.add(cyl(0.11, 0.16, 0.22, 16, shadeMat, 0, 0.74, 0, false));
      break;
    }

    case 'wardrobe': {
      const wood = stdMat(primaryHex, 0.56, 0.05);
      const inner = stdMat('#30251c', 0.85, 0.02);
      group.add(box(1.78, 0.1, 0.62, darkWood, 0, 0, 0));
      // Hollow carcass (left, right, back, shelf, hanging rod + clothes)
      group.add(box(0.08, 2.08, 0.6, wood, -0.85, 0.1, 0));
      group.add(box(0.08, 2.08, 0.6, wood, 0.85, 0.1, 0));
      group.add(box(1.78, 2.08, 0.06, inner, 0, 0.1, -0.27));
      group.add(box(1.62, 0.04, 0.52, wood, 0, 0.56, 0));
      group.add(box(1.62, 0.04, 0.52, wood, 0, 1.72, 0));
      // Hanging steel rod & folded clothes
      const rod = cyl(0.02, 0.02, 1.6, 10, steel, 0, 1.56, 0);
      rod.rotation.z = Math.PI / 2;
      rod.position.y = 1.58;
      group.add(rod);
      const shirtCols = ['#3c6e8f', '#8c3b4a', '#d7d1c7', '#4a6e54', '#c9a66b'];
      for (let i = 0; i < 5; i++) {
        group.add(box(0.18, 0.62, 0.34, stdMat(shirtCols[i], 0.88, 0), -0.5 + i * 0.24, 0.94, 0));
      }
      group.add(box(0.42, 0.16, 0.36, stdMat('#dfd9cf', 0.9, 0), -0.42, 0.6, 0));
      group.add(box(0.42, 0.16, 0.36, stdMat('#64748b', 0.9, 0), 0.36, 0.6, 0));
      group.add(box(1.82, 0.06, 0.64, darkWood, 0, 2.18, 0));

      // Interactive hinged left & right doors
      const leftDoor = new THREE.Group();
      leftDoor.position.set(-0.84, 0.14, 0.3);
      leftDoor.add(box(0.83, 1.98, 0.035, wood, 0.415, 0, 0));
      leftDoor.add(box(0.03, 0.44, 0.04, brass, 0.76, 0.82, 0.025));
      group.add(leftDoor);
      doorPivots.push({ pivot: leftDoor, axis: 'y', openAngle: -1.9 });

      const rightDoor = new THREE.Group();
      rightDoor.position.set(0.84, 0.14, 0.3);
      rightDoor.add(box(0.83, 1.98, 0.035, wood, -0.415, 0, 0));
      rightDoor.add(box(0.03, 0.44, 0.04, brass, -0.76, 0.82, 0.025));
      group.add(rightDoor);
      doorPivots.push({ pivot: rightDoor, axis: 'y', openAngle: 1.9 });
      break;
    }

    case 'study_desk': {
      const top = stdMat(primaryHex, 0.52, 0.05);
      group.add(box(1.56, 0.06, 0.72, top, 0, 0.72, 0));
      group.add(box(0.05, 0.72, 0.64, darkMetal, -0.7, 0, 0));
      group.add(box(0.36, 0.72, 0.64, top, 0.56, 0, 0));
      // Monitor
      group.add(box(0.24, 0.025, 0.18, steel, -0.15, 0.78, -0.14));
      group.add(box(0.05, 0.18, 0.04, steel, -0.15, 0.8, -0.16));
      group.add(box(0.68, 0.42, 0.035, darkMetal, -0.15, 0.9, -0.16));
      const scrMat = makeLampGlow(0x88c8ff, 0.5, 3.2, 1.1, -0.15, 0.05);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.63, 0.37), scrMat);
      scr.position.set(-0.15, 1.11, -0.14);
      group.add(scr);
      // Office chair
      group.add(cyl(0.04, 0.04, 0.42, 8, darkMetal, -0.1, 0.06, 0.58));
      group.add(cyl(0.24, 0.24, 0.05, 5, darkMetal, -0.1, 0.02, 0.58));
      group.add(box(0.46, 0.08, 0.44, stdMat('#3c4650', 0.84, 0.0), -0.1, 0.46, 0.58));
      group.add(box(0.44, 0.48, 0.07, stdMat('#3c4650', 0.84, 0.0), -0.1, 0.52, 0.78));
      break;
    }

    case 'dining_table': {
      const wood = stdMat(primaryHex, 0.54, 0.04);
      const chairMat = stdMat('#535c66', 0.84, 0.0);
      addLegs(2.15, 1.0, 0.74, 0.045, darkWood, 0.16);
      group.add(box(2.35, 0.07, 1.12, wood, 0, 0.74, 0));
      // Centerpiece vase
      group.add(cyl(0.07, 0.09, 0.24, 12, ceramic, 0, 0.81, 0));
      const floralTop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), stdMat('#4f7840', 0.8, 0.0));
      floralTop.position.set(0, 1.08, 0);
      group.add(floralTop);
      // 4 chairs tucked neatly along sides
      const chairCoords: Array<[number, number, number]> = [
        [-0.58, 0.68, Math.PI],
        [0.58, 0.68, Math.PI],
        [-0.58, -0.68, 0],
        [0.58, -0.68, 0],
      ];
      for (const [cx, cz, ry] of chairCoords) {
        const cg = new THREE.Group();
        cg.position.set(cx, 0, cz);
        cg.rotation.y = ry;
        cg.add(box(0.42, 0.06, 0.42, chairMat, 0, 0.44, 0));
        cg.add(box(0.42, 0.4, 0.06, chairMat, 0, 0.48, -0.18));
        cg.add(cyl(0.02, 0.02, 0.44, 6, darkWood, -0.16, 0, -0.16));
        cg.add(cyl(0.02, 0.02, 0.44, 6, darkWood, 0.16, 0, -0.16));
        cg.add(cyl(0.02, 0.02, 0.44, 6, darkWood, -0.16, 0, 0.16));
        cg.add(cyl(0.02, 0.02, 0.44, 6, darkWood, 0.16, 0, 0.16));
        group.add(cg);
      }
      break;
    }

    case 'dining_chair': {
      const seat = stdMat(primaryHex, 0.72, 0.04);
      addLegs(0.42, 0.42, 0.45, 0.024, darkWood, 0.04);
      group.add(box(0.46, 0.06, 0.44, seat, 0, 0.45, 0));
      group.add(box(0.44, 0.42, 0.06, seat, 0, 0.49, -0.19));
      break;
    }

    case 'kitchen_counter': {
      const cab = stdMat(primaryHex, 0.52, 0.05);
      const stone = stdMat('#dcd8d1', 0.25, 0.08);
      group.add(box(1.94, 0.1, 0.62, darkMetal, 0, 0, -0.02));
      group.add(box(1.96, 0.78, 0.66, cab, 0, 0.1, 0));
      group.add(box(2.02, 0.06, 0.72, stone, 0, 0.88, 0.01));
      // Cabinet door panels & pulls
      for (let i = 0; i < 3; i++) {
        const cx = -0.62 + i * 0.62;
        group.add(box(0.56, 0.68, 0.02, cab, cx, 0.15, 0.335));
        group.add(box(0.14, 0.02, 0.03, brass, cx, 0.72, 0.355));
      }
      // Sink basin & gooseneck faucet
      group.add(box(0.56, 0.02, 0.4, steel, 0.28, 0.935, 0.0));
      group.add(cyl(0.018, 0.022, 0.28, 8, steel, 0.28, 0.94, -0.22));
      group.add(box(0.03, 0.03, 0.18, steel, 0.28, 1.19, -0.13));
      break;
    }

    case 'kitchen_stove': {
      const body = stdMat(primaryHex, 0.36, 0.65);
      group.add(box(1.02, 0.9, 0.68, body, 0, 0, 0));
      // Interactive oven door hinged at bottom
      const ovenPivot = new THREE.Group();
      ovenPivot.position.set(0, 0.16, 0.345);
      ovenPivot.add(box(0.88, 0.54, 0.04, body, 0, 0, 0));
      ovenPivot.add(box(0.74, 0.36, 0.045, glass, 0, 0.08, 0, false));
      ovenPivot.add(box(0.68, 0.03, 0.05, steel, 0, 0.46, 0.03));
      group.add(ovenPivot);
      doorPivots.push({ pivot: ovenPivot, axis: 'x', openAngle: 1.35 });
      // 4 burners with cooking glow materials
      const burnerCoords = [[-0.25, -0.14], [0.25, -0.14], [-0.25, 0.14], [0.25, 0.14]];
      for (const [bx, bz] of burnerCoords) {
        const bm = new THREE.MeshStandardMaterial({
          color: '#2c3138',
          emissive: 0xff5a1f,
          emissiveIntensity: 0,
          roughness: 0.4,
          metalness: 0.7,
        });
        burnerMats.push(bm);
        group.add(cyl(0.11, 0.12, 0.03, 14, bm, bx, 0.9, bz));
      }
      // Overhead chimney hood
      group.add(box(1.04, 0.14, 0.54, steel, 0, 1.68, -0.07));
      group.add(box(0.36, 0.55, 0.32, steel, 0, 1.82, -0.16));
      break;
    }

    case 'fridge': {
      const metal = stdMat(primaryHex, 0.26, 0.76);
      const interiorMat = new THREE.MeshStandardMaterial({
        color: '#f2f7fb',
        emissive: 0xdff2ff,
        emissiveIntensity: 0.32,
        roughness: 0.4,
      });
      // Outer shell + bright interior shelves & food props
      group.add(box(0.98, 1.92, 0.7, metal, 0, 0.02, -0.03));
      group.add(box(0.86, 1.12, 0.03, interiorMat, 0, 0.74, 0.31, false));
      group.add(box(0.84, 0.03, 0.38, glass, 0, 1.12, 0.16, false));
      group.add(box(0.84, 0.03, 0.38, glass, 0, 1.44, 0.16, false));
      // Milk carton, juice bottle & fruit bowl inside
      group.add(box(0.12, 0.24, 0.1, stdMat('#ffffff', 0.4, 0.05), -0.22, 1.15, 0.2));
      group.add(cyl(0.05, 0.05, 0.24, 10, stdMat('#f97316', 0.35, 0.05), 0.18, 1.15, 0.2));
      group.add(cyl(0.14, 0.1, 0.08, 12, ceramic, 0, 0.78, 0.22));
      const fLight = new THREE.PointLight(0xeef8ff, 0, 4.2, 2);
      fLight.position.set(0, 1.45, 0.45);
      group.add(fLight);
      interiorLight = fLight;

      // Interactive French doors
      const fLeft = new THREE.Group();
      fLeft.position.set(-0.47, 0.72, 0.36);
      fLeft.add(box(0.46, 1.18, 0.045, metal, 0.23, 0, 0));
      fLeft.add(box(0.03, 0.48, 0.04, darkMetal, 0.4, 0.26, 0.035));
      fLeft.add(box(0.18, 0.26, 0.02, darkMetal, 0.2, 0.42, 0.028));
      group.add(fLeft);
      doorPivots.push({ pivot: fLeft, axis: 'y', openAngle: -1.85 });

      const fRight = new THREE.Group();
      fRight.position.set(0.47, 0.72, 0.36);
      fRight.add(box(0.46, 1.18, 0.045, metal, -0.23, 0, 0));
      fRight.add(box(0.03, 0.48, 0.04, darkMetal, -0.4, 0.26, 0.035));
      group.add(fRight);
      doorPivots.push({ pivot: fRight, axis: 'y', openAngle: 1.85 });

      // Lower freezer drawer (slides forward when open)
      const freezer = new THREE.Group();
      freezer.position.set(0, 0.06, 0.36);
      freezer.add(box(0.94, 0.62, 0.045, metal, 0, 0, 0));
      freezer.add(box(0.48, 0.03, 0.04, darkMetal, 0, 0.52, 0.035));
      group.add(freezer);
      doorPivots.push({ pivot: freezer, axis: 'x', openAngle: 0, slideZ: 0.34 });
      break;
    }

    case 'kitchen_island': {
      const cab = stdMat(primaryHex, 0.44, 0.08);
      const top = stdMat('#edeae4', 0.2, 0.08);
      group.add(box(2.26, 0.88, 0.88, cab, 0, 0, -0.1));
      group.add(box(2.38, 0.07, 1.14, top, 0, 0.88, 0));
      // Waterfall sides
      group.add(box(0.07, 0.94, 1.14, top, -1.155, 0, 0));
      group.add(box(0.07, 0.94, 1.14, top, 1.155, 0, 0));
      // Two barstools tucked on front
      for (const sx of [-0.58, 0.58]) {
        group.add(cyl(0.025, 0.03, 0.64, 8, darkMetal, sx, 0, 0.52));
        group.add(cyl(0.18, 0.18, 0.05, 16, darkWood, sx, 0.64, 0.52));
      }
      break;
    }

    case 'bathtub': {
      const tub = stdMat(primaryHex, 0.16, 0.06);
      const water = stdMat('#5cc6dc', 0.1, 0.12);
      group.add(box(1.72, 0.56, 0.84, tub, 0, 0, 0));
      group.add(box(1.52, 0.06, 0.64, water, 0, 0.48, 0, false));
      // Rounded rim ends
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 16), tub);
      rim.position.set(0, 0.58, 0);
      rim.scale.set(7, 3.2, 1);
      rim.rotation.x = Math.PI / 2;
      group.add(rim);
      // Floor-mounted brass mixer
      group.add(cyl(0.025, 0.04, 0.86, 10, brass, 0.9, 0, 0));
      group.add(box(0.18, 0.03, 0.03, brass, 0.81, 0.82, 0));
      break;
    }

    case 'shower': {
      const frame = stdMat(primaryHex, 0.32, 0.72);
      group.add(box(1.22, 0.1, 1.22, ceramic, 0, 0, 0));
      group.add(box(1.2, 2.15, 0.04, glass, 0, 0.1, 0.58, false));
      group.add(box(0.04, 2.15, 1.2, glass, 0.58, 0.1, 0, false));
      // Frame mullions
      group.add(box(1.22, 0.05, 0.06, frame, 0, 2.22, 0.58));
      group.add(box(0.06, 0.05, 1.22, frame, 0.58, 2.22, 0));
      group.add(box(0.06, 2.25, 0.06, frame, 0.58, 0, 0.58));
      // Back tiled accent wall + rain shower head
      group.add(box(1.2, 2.15, 0.06, stdMat('#cfd5d9', 0.4, 0.05), 0, 0.1, -0.58));
      group.add(cyl(0.02, 0.02, 1.85, 8, steel, -0.15, 0.25, -0.52));
      group.add(cyl(0.14, 0.14, 0.03, 14, steel, -0.15, 2.02, -0.34));
      break;
    }

    case 'vanity_sink': {
      const cab = stdMat(primaryHex, 0.56, 0.05);
      group.add(box(1.24, 0.54, 0.54, cab, 0, 0.26, 0));
      group.add(box(1.28, 0.06, 0.58, ceramic, 0, 0.8, 0));
      group.add(box(0.56, 0.08, 0.34, ceramic, 0, 0.86, 0.02));
      group.add(cyl(0.018, 0.02, 0.18, 8, brass, 0, 0.86, -0.18));
      // Backlit circular mirror
      const mirrorGlow = makeLampGlow(0xfff2d6, 0.6, 4.0, 1.5, 0, -0.16);
      const glowRing = cyl(0.42, 0.42, 0.03, 24, mirrorGlow, 0, 1.48, -0.24, false);
      glowRing.rotation.x = Math.PI / 2;
      group.add(glowRing);
      const mirrorDisc = cyl(0.38, 0.38, 0.04, 24, stdMat('#d5e2e9', 0.05, 0.92), 0, 1.48, -0.22, false);
      mirrorDisc.rotation.x = Math.PI / 2;
      group.add(mirrorDisc);
      break;
    }

    case 'toilet': {
      const por = stdMat(primaryHex, 0.18, 0.05);
      group.add(cyl(0.19, 0.15, 0.42, 14, por, 0, 0, 0.12));
      group.add(box(0.38, 0.05, 0.44, por, 0, 0.42, 0.12));
      group.add(box(0.4, 0.44, 0.22, por, 0, 0.36, -0.2));
      group.add(box(0.09, 0.02, 0.04, steel, 0, 0.81, -0.2));
      break;
    }

    case 'floor_lamp': {
      const metal = stdMat(primaryHex, 0.28, 0.85);
      group.add(cyl(0.22, 0.24, 0.05, 18, darkMetal, 0, 0, -0.1));
      group.add(cyl(0.022, 0.028, 1.68, 8, metal, 0, 0.05, -0.1));
      group.add(box(0.03, 0.03, 0.52, metal, 0, 1.72, 0.14));
      const bulbMat = makeLampGlow(0xffdca0, 2.2, 10.5, 1.56, 0, 0.36);
      group.add(cyl(0.14, 0.21, 0.22, 16, bulbMat, 0, 1.52, 0.36, false));
      break;
    }

    case 'pendant_light': {
      const metal = stdMat(primaryHex, 0.26, 0.88);
      // Suspend gracefully near ceiling height
      const topY = WALL_HEIGHT - 0.14;
      group.add(cyl(0.14, 0.14, 0.05, 16, metal, 0, topY - 0.05, 0, false));
      group.add(cyl(0.015, 0.015, 0.65, 6, darkMetal, 0, topY - 0.68, 0, false));
      group.add(cyl(0.44, 0.44, 0.03, 20, metal, 0, topY - 0.72, 0, false));
      const globeMat = makeLampGlow(0xffdfa6, 3.0, 13.5, topY - 0.82, 0, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const g = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), globeMat);
        g.position.set(Math.cos(a) * 0.38, topY - 0.76, Math.sin(a) * 0.38);
        group.add(g);
      }
      break;
    }

    case 'potted_plant': {
      const pot = stdMat('#d4cdc2', 0.82, 0.02);
      const soil = stdMat('#4a3728', 0.96, 0.0);
      const leaf = stdMat(primaryHex, 0.72, 0.0);
      group.add(cyl(0.24, 0.18, 0.42, 14, pot, 0, 0, 0));
      group.add(cyl(0.21, 0.21, 0.04, 12, soil, 0, 0.39, 0));
      group.add(cyl(0.025, 0.035, 0.72, 6, darkWood, 0, 0.42, 0));
      const leafOffsets = [
        [0, 1.18, 0, 0.24],
        [-0.2, 0.94, 0.12, 0.19],
        [0.2, 1.02, -0.1, 0.18],
        [0.06, 0.86, 0.22, 0.16],
        [-0.12, 1.08, -0.18, 0.17],
      ];
      for (const [lx, ly, lz, r] of leafOffsets) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leaf);
        m.position.set(lx, ly, lz);
        m.scale.set(1.15, 0.8, 1.1);
        m.castShadow = true;
        group.add(m);
      }
      break;
    }

    case 'wall_art': {
      const artTex = textures.getArtTexture(primaryHex);
      const artMat = new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.65, metalness: 0.0 });
      // Mounted at eye height (1.65m center)
      group.add(box(1.42, 1.02, 0.055, darkWood, 0, 1.12, 0));
      const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), artMat);
      canvasMesh.position.set(0, 1.63, 0.032);
      group.add(canvasMesh);
      break;
    }

    case 'stairs': {
      const tread = stdMat(primaryHex, 0.56, 0.04);
      const stringer = darkMetal;
      const steps = 12;
      const rise = WALL_HEIGHT / steps;
      const run = 3.4 / steps;
      for (let i = 0; i < steps; i++) {
        group.add(box(1.36, 0.065, run * 1.08, tread, 0, (i + 0.5) * rise, 1.6 - i * run));
      }
      // Side steel rails
      for (const sx of [-0.68, 0.68]) {
        const beam = box(0.06, 0.18, 4.65, stringer, sx, WALL_HEIGHT * 0.45, -0.05);
        beam.rotation.x = Math.atan2(WALL_HEIGHT, 3.4);
        group.add(beam);
        const rail = box(0.04, 0.04, 4.65, darkMetal, sx, WALL_HEIGHT * 0.45 + 0.92, -0.05);
        rail.rotation.x = Math.atan2(WALL_HEIGHT, 3.4);
        group.add(rail);
      }
      break;
    }

    case 'swimming_pool': {
      const coping = stdMat('#dcd7ce', 0.65, 0.02);
      const basin = stdMat('#1c6f89', 0.35, 0.05);
      // Coping stone deck frame (raised slightly so no z-fighting with lawn)
      group.add(box(6.4, 0.16, 0.42, coping, 0, 0, -1.69));
      group.add(box(6.4, 0.16, 0.42, coping, 0, 0, 1.69));
      group.add(box(0.42, 0.16, 3.0, coping, -2.99, 0, 0));
      group.add(box(0.42, 0.16, 3.0, coping, 2.99, 0, 0));
      // Inner blue tiled floor
      group.add(box(5.6, 0.04, 3.0, basin, 0, 0.02, 0, false));
      // Animated water plane
      const wTex = textures.getPoolWaterTexture();
      const wMat = new THREE.MeshPhysicalMaterial({
        color: primaryHex,
        map: wTex,
        roughness: 0.12,
        metalness: 0.15,
        transparent: true,
        opacity: 0.86,
        emissive: 0x0f5f78,
        emissiveIntensity: 0.2,
      });
      emissives.push(wMat);
      waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.58, 2.98), wMat);
      waterMesh.rotation.x = -Math.PI / 2;
      waterMesh.position.y = 0.115;
      waterMesh.receiveShadow = true;
      group.add(waterMesh);
      // Stainless ladder
      for (const lz of [-0.28, 0.28]) {
        group.add(cyl(0.022, 0.022, 0.56, 8, steel, 2.65, 0.12, lz));
        group.add(box(0.24, 0.035, 0.035, steel, 2.75, 0.65, lz));
      }
      // Subtle underwater glow light at night
      const pl = new THREE.PointLight(0x4bd2f2, 0.5, 9.5, 1.8);
      pl.position.set(0, 0.8, 0);
      pl.userData.baseIntensity = 2.4;
      group.add(pl);
      pointLights.push(pl);
      break;
    }

    case 'gazebo': {
      const wood = stdMat(primaryHex, 0.66, 0.04);
      const patio = stdMat('#cfc7ba', 0.78, 0.02);
      group.add(box(4.2, 0.12, 3.8, patio, 0, 0, 0, false));
      // 4 sturdy posts
      const px = [-1.85, 1.85];
      const pz = [-1.65, 1.65];
      for (const x of px) {
        for (const z of pz) {
          group.add(box(0.16, 2.65, 0.16, wood, x, 0.12, z));
        }
      }
      // Perimeter beams
      group.add(box(4.0, 0.2, 0.16, wood, 0, 2.68, -1.65));
      group.add(box(4.0, 0.2, 0.16, wood, 0, 2.68, 1.65));
      group.add(box(0.16, 0.2, 3.5, wood, -1.85, 2.68, 0));
      group.add(box(0.16, 0.2, 3.5, wood, 1.85, 2.68, 0));
      // Slatted roof rafters
      for (let i = -4; i <= 4; i++) {
        group.add(box(0.08, 0.12, 3.7, wood, i * 0.42, 2.86, 0));
      }
      break;
    }

    case 'parking_car': {
      const pad = stdMat('#4a5058', 0.86, 0.02);
      const paint = new THREE.MeshPhysicalMaterial({
        color: primaryHex,
        roughness: 0.24,
        metalness: 0.72,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
      });
      const tire = stdMat('#1f2328', 0.88, 0.05);
      // Paved driveway pad remains stationary when driving the car!
      group.add(box(3.2, 0.06, 5.4, pad, 0, 0, 0, false));

      const rig = new THREE.Group();
      carRig = rig;
      // Sedan body (composite 10+ parts)
      rig.add(box(1.78, 0.48, 4.18, paint, 0, 0.28, 0));
      rig.add(box(1.62, 0.44, 2.1, paint, 0, 0.74, -0.18));
      // Dark tinted greenhouse windows
      rig.add(box(1.64, 0.34, 1.92, darkMetal, 0, 0.78, -0.18));
      // 4 wheels + alloys
      const wheelPos = [[-0.86, -1.28], [0.86, -1.28], [-0.86, 1.28], [0.86, 1.28]];
      for (const [wx, wz] of wheelPos) {
        const wGrp = new THREE.Group();
        wGrp.position.set(wx, 0.32, wz);
        const w = cyl(0.32, 0.32, 0.24, 16, tire, 0, -0.16, 0);
        w.rotation.z = Math.PI / 2;
        w.position.y = 0;
        wGrp.add(w);
        const rim = cyl(0.18, 0.18, 0.26, 10, steel, 0, -0.13, 0);
        rim.rotation.z = Math.PI / 2;
        rim.position.y = 0;
        wGrp.add(rim);
        rig.add(wGrp);
        carWheels.push(wGrp);
      }
      // Headlights & taillights
      const hlMat = makeLampGlow(0xfff4d6, 0.9, 6.0, 0.56, 0, 2.2);
      rig.add(box(0.36, 0.11, 0.05, hlMat, -0.58, 0.52, 2.09, false));
      rig.add(box(0.36, 0.11, 0.05, hlMat, 0.58, 0.52, 2.09, false));
      const tlMat = stdMat('#c83430', 0.3, 0.2);
      rig.add(box(0.42, 0.1, 0.05, tlMat, -0.56, 0.56, -2.09, false));
      rig.add(box(0.42, 0.1, 0.05, tlMat, 0.56, 0.56, -2.09, false));
      group.add(rig);
      break;
    }

    case 'patio_lounger': {
      const fab = stdMat(primaryHex, 0.88, 0.0);
      for (const lx of [-0.62, 0.62]) {
        group.add(box(0.72, 0.08, 1.86, darkWood, lx, 0.24, 0));
        group.add(box(0.66, 0.07, 1.24, fab, lx, 0.32, 0.28));
        const back = box(0.66, 0.07, 0.64, fab, lx, 0.44, -0.58);
        back.rotation.x = -0.45;
        group.add(back);
        for (const dx of [-0.27, 0.27]) {
          for (const dz of [-0.77, 0.77]) {
            group.add(cyl(0.022, 0.025, 0.24, 8, darkMetal, lx + dx, 0, dz));
          }
        }
      }
      // Parasol umbrella in middle
      group.add(cyl(0.032, 0.036, 2.15, 8, darkWood, 0, 0, -0.1));
      group.add(cyl(0.08, 1.35, 0.38, 8, fab, 0, 1.98, -0.1));
      break;
    }

    case 'bbq_grill': {
      const stone = stdMat('#9d988f', 0.84, 0.02);
      const body = stdMat(primaryHex, 0.35, 0.72);
      group.add(box(1.75, 0.86, 0.72, stone, 0, 0, 0));
      group.add(box(1.82, 0.06, 0.78, darkMetal, 0, 0.86, 0));
      group.add(box(0.84, 0.34, 0.56, body, -0.32, 0.92, -0.02));
      group.add(box(0.58, 0.03, 0.05, steel, -0.32, 1.12, 0.3));
      break;
    }

    case 'tree_oak': {
      const trunk = stdMat('#694b34', 0.92, 0.0);
      const foliage = stdMat(primaryHex, 0.84, 0.0);
      group.add(cyl(0.18, 0.28, 2.1, 8, trunk, 0, 0, 0));
      const puffs = [
        [0, 2.9, 0, 1.32],
        [-0.75, 2.55, 0.45, 0.92],
        [0.82, 2.6, -0.32, 0.96],
        [0.25, 3.6, 0.22, 0.98],
        [-0.45, 3.35, -0.45, 0.84],
      ];
      for (const [px, py, pz, r] of puffs) {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), foliage);
        m.position.set(px, py, pz);
        m.castShadow = true;
        m.receiveShadow = true;
        group.add(m);
      }
      break;
    }

    case 'tree_pine': {
      const trunk = stdMat('#5f432e', 0.92, 0.0);
      const foliage = stdMat(primaryHex, 0.82, 0.0);
      group.add(cyl(0.12, 0.22, 1.4, 8, trunk, 0, 0, 0));
      for (let t = 0; t < 4; t++) {
        const cone = cyl(0.08, 1.38 - t * 0.26, 1.55 - t * 0.16, 8, foliage, 0, 1.0 + t * 0.96, 0);
        group.add(cone);
      }
      break;
    }

    case 'tree_palm': {
      const trunk = stdMat('#8e7356', 0.9, 0.0);
      const frond = stdMat(primaryHex, 0.72, 0.0);
      for (let s = 0; s < 6; s++) {
        const seg = cyl(0.14 - s * 0.01, 0.17 - s * 0.01, 0.72, 8, trunk, Math.sin(s * 0.2) * 0.16, s * 0.68, 0);
        seg.rotation.z = -0.06;
        group.add(seg);
      }
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const leaf = box(0.28, 0.05, 1.55, frond, Math.sin(a) * 0.75 + 0.14, 4.18, Math.cos(a) * 0.75);
        leaf.rotation.y = a;
        leaf.rotation.x = 0.42;
        group.add(leaf);
      }
      break;
    }

    case 'hedge': {
      const leaf = stdMat(primaryHex, 0.88, 0.0);
      group.add(box(1.96, 0.96, 0.68, leaf, 0, 0, 0));
      break;
    }

    case 'flower_bed': {
      const timber = stdMat('#7a593d', 0.82, 0.0);
      const soil = stdMat('#4d3929', 0.96, 0.0);
      const stem = stdMat('#4a753d', 0.82, 0.0);
      const petal = stdMat(primaryHex, 0.72, 0.0);
      group.add(box(2.14, 0.22, 0.92, timber, 0, 0, 0));
      group.add(box(1.98, 0.16, 0.76, soil, 0, 0.08, 0, false));
      for (let i = 0; i < 9; i++) {
        const fx = -0.78 + (i % 5) * 0.39 + ((i > 4 ? 0.18 : 0));
        const fz = i < 5 ? -0.18 : 0.18;
        const tuft = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), stem);
        tuft.position.set(fx, 0.32, fz);
        group.add(tuft);
        const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), petal);
        bloom.position.set(fx, 0.46, fz);
        group.add(bloom);
      }
      break;
    }

    case 'fence_panel': {
      const slat = stdMat(primaryHex, 0.72, 0.04);
      group.add(box(0.09, 1.26, 0.1, darkMetal, -1.04, 0, 0));
      group.add(box(0.09, 1.26, 0.1, darkMetal, 1.04, 0, 0));
      for (let i = 0; i < 6; i++) {
        group.add(box(2.04, 0.14, 0.045, slat, 0, 0.12 + i * 0.18, 0));
      }
      break;
    }

    case 'pathway_stone': {
      const stone = stdMat(primaryHex, 0.78, 0.02);
      group.add(box(0.76, 0.06, 0.56, stone, -0.5, 0, -0.12, false));
      group.add(box(0.76, 0.06, 0.56, stone, 0.5, 0, 0.12, false));
      break;
    }

    case 'bollard_lamp': {
      const post = stdMat(primaryHex, 0.35, 0.76);
      group.add(cyl(0.085, 0.095, 0.68, 12, post, 0, 0, 0));
      const glow = makeLampGlow(0xffd796, 1.9, 8.0, 0.74, 0, 0);
      group.add(cyl(0.082, 0.082, 0.14, 12, glow, 0, 0.68, 0, false));
      group.add(cyl(0.095, 0.095, 0.05, 12, post, 0, 0.82, 0));
      break;
    }

    case 'street_lamp': {
      const post = stdMat(primaryHex, 0.32, 0.78);
      group.add(cyl(0.14, 0.18, 0.22, 12, post, 0, 0, 0));
      group.add(cyl(0.045, 0.065, 3.3, 10, post, 0, 0.22, 0));
      group.add(box(0.06, 0.06, 0.48, post, 0, 3.44, 0.22));
      const glow = makeLampGlow(0xffdfa3, 3.4, 16.0, 3.36, 0, 0.42);
      group.add(box(0.24, 0.08, 0.24, glow, 0, 3.36, 0.42, false));
      break;
    }

    // ---- Prayer Hall Models ----
    case 'prayer_mat': {
      const base = stdMat(primaryHex, 0.95, 0.0);
      const gold = stdMat('#d4af55', 0.65, 0.22);
      group.add(box(0.98, 0.02, 1.56, gold, 0, 0.008, 0, false));
      group.add(box(0.86, 0.025, 1.44, base, 0, 0.01, 0, false));
      // Mihrab arch motif
      group.add(box(0.46, 0.028, 0.88, gold, 0, 0.012, -0.05, false));
      group.add(box(0.38, 0.03, 0.78, base, 0, 0.014, -0.02, false));
      const arch = cyl(0.21, 0.21, 0.03, 18, gold, 0, 0.014, -0.44, false);
      group.add(arch);
      // Tassels along both ends
      for (let i = -3; i <= 3; i++) {
        group.add(box(0.03, 0.015, 0.09, gold, i * 0.13, 0.008, -0.82, false));
        group.add(box(0.03, 0.015, 0.09, gold, i * 0.13, 0.008, 0.82, false));
      }
      break;
    }

    case 'quran_stand': {
      const wood = stdMat(primaryHex, 0.54, 0.06);
      const leftLeg = box(0.46, 0.035, 0.52, wood, 0, 0.24, 0);
      leftLeg.rotation.z = Math.PI / 5;
      group.add(leftLeg);
      const rightLeg = box(0.46, 0.035, 0.52, wood, 0, 0.24, 0);
      rightLeg.rotation.z = -Math.PI / 5;
      group.add(rightLeg);
      // Open gilded book resting on cradle
      const cover = stdMat('#1b5e4c', 0.5, 0.15);
      const page = stdMat('#f8f3e3', 0.86, 0.0);
      const bLeft = box(0.2, 0.025, 0.3, page, -0.095, 0.43, 0);
      bLeft.rotation.z = 0.55;
      group.add(bLeft);
      const bRight = box(0.2, 0.025, 0.3, page, 0.095, 0.43, 0);
      bRight.rotation.z = -0.55;
      group.add(bRight);
      group.add(box(0.42, 0.02, 0.32, cover, 0, 0.36, 0));
      break;
    }

    case 'prayer_cushion': {
      const fabric = stdMat(primaryHex, 0.9, 0.0);
      const trim = stdMat('#d4af55', 0.55, 0.2);
      group.add(box(1.26, 0.16, 0.68, fabric, 0, 0, 0));
      group.add(box(1.28, 0.03, 0.7, trim, 0, 0.14, 0));
      group.add(box(1.26, 0.3, 0.18, fabric, 0, 0.16, -0.25));
      for (const sx of [-0.52, 0.52]) {
        const bolster = cyl(0.11, 0.11, 0.56, 14, trim, sx, 0.16, 0.05);
        bolster.rotation.x = Math.PI / 2;
        bolster.position.y = 0.26;
        group.add(bolster);
      }
      break;
    }

    case 'prayer_lantern': {
      const metal = stdMat(primaryHex, 0.28, 0.85);
      group.add(cyl(0.16, 0.22, 0.12, 8, metal, 0, 0, 0));
      group.add(cyl(0.035, 0.045, 0.58, 10, metal, 0, 0.12, 0));
      group.add(cyl(0.19, 0.14, 0.1, 8, metal, 0, 0.7, 0));
      const glow = makeLampGlow(0xffd27a, 2.2, 10.0, 0.95, 0, 0);
      group.add(cyl(0.15, 0.15, 0.32, 6, glow, 0, 0.8, 0, false));
      group.add(cyl(0.04, 0.2, 0.24, 8, metal, 0, 1.12, 0));
      break;
    }

    case 'prayer_frame': {
      const frame = stdMat(primaryHex, 0.3, 0.78);
      const bg = stdMat('#133e34', 0.65, 0.06);
      group.add(box(1.22, 0.86, 0.05, frame, 0, 1.4, 0));
      group.add(box(1.06, 0.7, 0.06, bg, 0, 1.48, 0.005));
      const moon = cyl(0.2, 0.2, 0.03, 24, frame, -0.02, 1.83, 0.04);
      moon.rotation.x = Math.PI / 2;
      group.add(moon);
      const cut = cyl(0.16, 0.16, 0.035, 24, bg, 0.05, 1.85, 0.044, false);
      cut.rotation.x = Math.PI / 2;
      group.add(cut);
      break;
    }

    // ---- Party Models ----
    case 'balloon_arch': {
      const colors = [primaryHex, '#fbbf24', '#38bdf8', '#f472b6', '#a855f7', '#34d399'];
      const base = stdMat('#e2e8f0', 0.5, 0.1);
      group.add(cyl(0.22, 0.24, 0.12, 14, base, -1.25, 0, 0));
      group.add(cyl(0.22, 0.24, 0.12, 14, base, 1.25, 0, 0));
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const ang = Math.PI * t;
        const bx = Math.cos(ang) * 1.25;
        const by = 0.25 + Math.sin(ang) * 2.05;
        const col = colors[i % colors.length];
        const bMat = new THREE.MeshPhysicalMaterial({
          color: col,
          roughness: 0.18,
          metalness: 0.08,
          clearcoat: 0.85,
        });
        const r = 0.19 + (i % 3) * 0.035;
        const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), bMat);
        b.position.set(bx, by, (i % 2 === 0 ? 1 : -1) * 0.08);
        b.castShadow = true;
        group.add(b);
      }
      break;
    }

    case 'party_lights': {
      group.add(cyl(0.32, 0.36, 0.06, 16, darkMetal, 0, 0, 0));
      group.add(cyl(0.035, 0.04, 1.9, 10, steel, 0, 0.06, 0));
      group.add(box(0.86, 0.05, 0.05, darkMetal, 0, 1.96, 0));
      const rig = new THREE.Group();
      rig.position.set(0, 1.92, 0);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 16, 12),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.1, metalness: 0.96 }),
      );
      ball.position.y = 0.26;
      rig.add(ball);
      const spotCols = [0xec4899, 0x38bdf8, 0xfbbf24, 0x8b5cf6];
      for (let i = 0; i < 4; i++) {
        const sx = -0.36 + i * 0.24;
        const m = new THREE.MeshStandardMaterial({
          color: spotCols[i],
          emissive: spotCols[i],
          emissiveIntensity: 1.6,
          roughness: 0.2,
        });
        emissives.push(m);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), m);
        bulb.position.set(sx, 0, 0.04);
        rig.add(bulb);
      }
      const pLight = new THREE.PointLight(0xd946ef, 2.4, 11.0, 1.7);
      pLight.position.set(0, 0.15, 0.2);
      pLight.userData.baseIntensity = 2.8;
      rig.add(pLight);
      pointLights.push(pLight);
      discoRig = rig;
      group.add(rig);
      break;
    }

    case 'dj_speaker': {
      const cab = stdMat(primaryHex, 0.45, 0.35);
      group.add(box(0.62, 1.44, 0.5, cab, 0, 0, 0));
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.75,
        roughness: 0.25,
      });
      emissives.push(ringMat);
      for (const wy of [0.36, 0.86, 1.24]) {
        const rad = wy > 1.1 ? 0.1 : 0.19;
        const ring = cyl(rad, rad, 0.04, 20, ringMat, 0, wy, 0.245, false);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = wy;
        group.add(ring);
        const cone = cyl(rad * 0.78, rad * 0.78, 0.05, 18, darkMetal, 0, wy, 0.252, false);
        cone.rotation.x = Math.PI / 2;
        cone.position.y = wy;
        group.add(cone);
      }
      break;
    }

    case 'party_table': {
      const cloth = stdMat(primaryHex, 0.86, 0.0);
      const white = stdMat('#f8fafc', 0.55, 0.05);
      group.add(box(1.86, 0.78, 0.86, cloth, 0, 0, 0));
      group.add(box(1.9, 0.05, 0.9, white, 0, 0.78, 0));
      // Tiered birthday cake
      group.add(cyl(0.24, 0.24, 0.14, 18, stdMat('#fdf2f8', 0.5, 0), 0, 0.83, 0));
      group.add(cyl(0.16, 0.16, 0.12, 18, stdMat('#fbcfe8', 0.5, 0), 0, 0.97, 0));
      group.add(cyl(0.015, 0.015, 0.12, 8, stdMat('#fbbf24', 0.3, 0.2), 0, 1.09, 0));
      const flame = makeLampGlow(0xffc940, 1.1, 2.5, 1.24, 0, 0);
      const flameMesh = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), flame);
      flameMesh.position.set(0, 1.24, 0);
      group.add(flameMesh);
      // Cups & snack bowls
      for (const cx of [-0.62, -0.44, 0.48, 0.68]) {
        group.add(cyl(0.045, 0.036, 0.12, 10, stdMat(cx < 0 ? '#38bdf8' : '#fbbf24', 0.3, 0.1), cx, 0.83, 0.12));
      }
      group.add(cyl(0.15, 0.11, 0.07, 14, white, -0.54, 0.83, -0.18));
      group.add(cyl(0.15, 0.11, 0.07, 14, white, 0.56, 0.83, -0.18));
      break;
    }

    case 'party_banner': {
      group.add(cyl(0.18, 0.2, 0.06, 12, darkMetal, -1.2, 0, 0));
      group.add(cyl(0.18, 0.2, 0.06, 12, darkMetal, 1.2, 0, 0));
      group.add(cyl(0.03, 0.03, 2.15, 8, steel, -1.2, 0.06, 0));
      group.add(cyl(0.03, 0.03, 2.15, 8, steel, 1.2, 0.06, 0));
      group.add(box(2.46, 0.04, 0.04, steel, 0, 2.15, 0));
      const bColors = [primaryHex, '#ec4899', '#38bdf8', '#fbbf24', '#a855f7', '#34d399'];
      for (let i = 0; i < 8; i++) {
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(0.14, 0.28, 3),
          stdMat(bColors[i % bColors.length], 0.55, 0.08),
        );
        flag.rotation.x = Math.PI;
        flag.position.set(-1.0 + i * 0.285, 1.98, 0);
        group.add(flag);
      }
      group.add(box(2.26, 0.42, 0.03, stdMat(primaryHex, 0.35, 0.28), 0, 1.32, 0));
      break;
    }

    // ---- Garden Flower Models ----
    case 'flower_rose': {
      const bush = stdMat('#2f6a3b', 0.86, 0.0);
      const soil = stdMat('#4d3b2b', 0.94, 0.0);
      const rose = stdMat(primaryHex, 0.62, 0.0);
      group.add(box(1.42, 0.14, 1.05, soil, 0, 0, 0, false));
      const tufts = [[-0.4, 0.28, -0.15, 0.34], [0, 0.34, 0.05, 0.4], [0.42, 0.26, -0.1, 0.33], [0.22, 0.26, 0.25, 0.28], [-0.25, 0.25, 0.25, 0.28]];
      for (const [tx, ty, tz, r] of tufts) {
        const f = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), bush);
        f.position.set(tx, ty + 0.06, tz);
        f.castShadow = true;
        group.add(f);
      }
      const blooms = [[-0.45, 0.56, -0.1], [-0.2, 0.66, 0.2], [0.02, 0.72, -0.05], [0.28, 0.62, 0.2], [0.46, 0.54, -0.14], [-0.08, 0.55, 0.36], [0.16, 0.64, -0.25]];
      for (const [bx, by, bz] of blooms) {
        const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), rose);
        bloom.position.set(bx, by, bz);
        group.add(bloom);
      }
      break;
    }

    case 'flower_sunflower': {
      const soil = stdMat('#4d3b2b', 0.94, 0.0);
      const stem = stdMat('#3c7a36', 0.85, 0.0);
      const petal = stdMat(primaryHex, 0.6, 0.0);
      const center = stdMat('#4a2c18', 0.92, 0.0);
      group.add(box(1.56, 0.14, 1.0, soil, 0, 0, 0, false));
      const pos = [[-0.5, -0.15, 1.15], [-0.18, 0.18, 1.32], [0.18, -0.12, 1.24], [0.5, 0.14, 1.08], [0, -0.25, 1.05]];
      for (const [px, pz, h] of pos) {
        group.add(cyl(0.028, 0.036, h, 8, stem, px, 0.1, pz));
        const head = cyl(0.18, 0.18, 0.04, 12, petal, px, h + 0.05, pz + 0.04);
        head.rotation.x = Math.PI / 2 - 0.2;
        head.position.y = h + 0.08;
        group.add(head);
        const core = cyl(0.095, 0.095, 0.05, 10, center, px, h + 0.05, pz + 0.055);
        core.rotation.x = Math.PI / 2 - 0.2;
        core.position.y = h + 0.08;
        group.add(core);
      }
      break;
    }

    case 'flower_lavender': {
      const soil = stdMat('#4d3b2b', 0.94, 0.0);
      const leaf = stdMat('#496e52', 0.88, 0.0);
      const spike = stdMat(primaryHex, 0.72, 0.0);
      group.add(box(1.72, 0.12, 0.82, soil, 0, 0, 0, false));
      for (let i = -3; i <= 3; i++) {
        for (const zOff of [-0.16, 0.16]) {
          group.add(cyl(0.02, 0.04, 0.34, 6, leaf, i * 0.22, 0.08, zOff));
          group.add(cyl(0.032, 0.025, 0.28, 8, spike, i * 0.22, 0.38, zOff));
        }
      }
      break;
    }

    case 'flower_planter': {
      const clay = stdMat('#b46b4b', 0.82, 0.02);
      const foliage = stdMat('#2f6e3e', 0.86, 0.0);
      const bloomMat = stdMat(primaryHex, 0.62, 0.0);
      group.add(cyl(0.24, 0.18, 0.22, 14, clay, 0, 0, 0));
      group.add(cyl(0.36, 0.22, 0.42, 16, clay, 0, 0.22, 0));
      group.add(cyl(0.4, 0.36, 0.08, 16, clay, 0, 0.64, 0));
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), foliage);
      dome.position.set(0, 0.86, 0);
      dome.castShadow = true;
      group.add(dome);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), bloomMat);
        fl.position.set(Math.cos(a) * 0.22, 0.96 + (i % 2) * 0.12, Math.sin(a) * 0.22);
        group.add(fl);
      }
      const topFl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), bloomMat);
      topFl.position.set(0, 1.18, 0);
      group.add(topFl);
      break;
    }

    case 'flower_tulip': {
      const soil = stdMat('#4d3b2b', 0.94, 0.0);
      const border = stdMat('#cfc7ba', 0.78, 0.02);
      const stem = stdMat('#3c7c3e', 0.84, 0.0);
      const tCols = [primaryHex, '#facc15', '#ec4899', '#ffffff'];
      group.add(box(1.56, 0.14, 1.06, border, 0, 0, 0, false));
      group.add(box(1.4, 0.16, 0.9, soil, 0, 0, 0, false));
      for (let ix = -2; ix <= 2; ix++) {
        for (const iz of [-0.22, 0.18]) {
          const px = ix * 0.26 + (iz > 0 ? 0.06 : -0.06);
          group.add(cyl(0.018, 0.024, 0.36, 6, stem, px, 0.12, iz));
          const cup = new THREE.Mesh(
            new THREE.CylinderGeometry(0.065, 0.035, 0.13, 10),
            stdMat(tCols[Math.abs(ix * 2 + (iz > 0 ? 1 : 0)) % tCols.length], 0.56, 0.0),
          );
          cup.position.set(px, 0.52, iz);
          group.add(cup);
        }
      }
      break;
    }

    default: {
      group.add(box(1.0, 1.0, 1.0, primary, 0, 0, 0));
    }
  }

  return {
    group,
    emissives,
    pointLights,
    waterMesh,
    doorPivots: doorPivots.length > 0 ? doorPivots : undefined,
    tvScreenMat,
    interiorLight,
    burnerMats: burnerMats.length > 0 ? burnerMats : undefined,
    discoRig,
    carRig,
    carWheels: carWheels.length > 0 ? carWheels : undefined,
  };
}

export interface AvatarRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

export function buildAvatarRig(): AvatarRig {
  const root = new THREE.Group();
  const skin = stdMat('#d8b193', 0.78, 0.0);
  const jacket = stdMat('#3c556e', 0.72, 0.04);
  const vest = stdMat('#d9822b', 0.65, 0.04);
  const pants = stdMat('#2c323b', 0.82, 0.0);
  const hat = stdMat('#f0c44d', 0.32, 0.08);
  const boot = stdMat('#4a3728', 0.74, 0.0);

  const makeLimb = (w: number, h: number, d: number, mat: THREE.Material, x: number, yPivot: number) => {
    const g = new THREE.Group();
    g.position.set(x, yPivot, 0);
    g.add(box(w, h, d, mat, 0, -h, 0));
    return g;
  };

  const leftLeg = makeLimb(0.18, 0.78, 0.19, pants, -0.11, 0.78);
  leftLeg.add(box(0.2, 0.1, 0.27, boot, 0, -0.82, 0.04));
  const rightLeg = makeLimb(0.18, 0.78, 0.19, pants, 0.11, 0.78);
  rightLeg.add(box(0.2, 0.1, 0.27, boot, 0, -0.82, 0.04));
  root.add(leftLeg, rightLeg);

  // Torso + safety vest
  root.add(box(0.46, 0.56, 0.26, jacket, 0, 0.78, 0));
  root.add(box(0.48, 0.42, 0.28, vest, 0, 0.84, 0));

  const leftArm = makeLimb(0.14, 0.52, 0.15, jacket, -0.31, 1.32);
  leftArm.add(box(0.12, 0.12, 0.12, skin, 0, -0.6, 0));
  const rightArm = makeLimb(0.14, 0.52, 0.15, jacket, 0.31, 1.32);
  rightArm.add(box(0.12, 0.12, 0.12, skin, 0, -0.6, 0));
  root.add(leftArm, rightArm);

  // Head & Architect hard hat
  root.add(box(0.32, 0.34, 0.3, skin, 0, 1.36, 0));
  root.add(cyl(0.22, 0.24, 0.1, 14, hat, 0, 1.66, 0));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat);
  dome.position.set(0, 1.7, 0);
  dome.castShadow = true;
  root.add(dome);

  return { root, leftLeg, rightLeg, leftArm, rightArm };
}
