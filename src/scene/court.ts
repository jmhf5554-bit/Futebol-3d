import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CourtStyle } from '../types/scene';
import {
  COURT_LENGTH,
  COURT_WIDTH,
  GOAL_DEPTH,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  createCourtTexture,
  createNetTexture,
  createParkGroundTexture,
} from './textures';

export interface CourtEnvironment {
  group: THREE.Group;
  courtFloor: THREE.Mesh;
  setCourtStyle: (style: CourtStyle) => void;
  dispose: () => void;
}

function bake(
  geo: THREE.BufferGeometry,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
  m.compose(new THREE.Vector3(pos[0], pos[1], pos[2]), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  geo.dispose();
  return g;
}

function createGoalAssembly(
  zPos: number,
  facingDir: 1 | -1,
  postMat: THREE.Material,
  netMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const goal = new THREE.Group();
  goal.position.set(0, 0, zPos);
  if (facingDir === -1) {
    goal.rotation.y = Math.PI;
  }

  const halfW = GOAL_WIDTH / 2;
  const r = 0.05;
  const topDepth = GOAL_DEPTH * 0.68;
  const tubeParts: THREE.BufferGeometry[] = [];

  // Posts & Crossbar
  tubeParts.push(bake(new THREE.CylinderGeometry(r, r, GOAL_HEIGHT, 10), [-halfW, GOAL_HEIGHT / 2, 0]));
  tubeParts.push(bake(new THREE.CylinderGeometry(r, r, GOAL_HEIGHT, 10), [halfW, GOAL_HEIGHT / 2, 0]));
  tubeParts.push(
    bake(new THREE.CylinderGeometry(r, r, GOAL_WIDTH + r * 2, 10), [0, GOAL_HEIGHT, 0], [0, 0, Math.PI / 2]),
  );

  // Back base & side base
  tubeParts.push(
    bake(new THREE.CylinderGeometry(0.036, 0.036, GOAL_WIDTH, 8), [0, 0.036, -GOAL_DEPTH], [0, 0, Math.PI / 2]),
  );
  [-halfW, halfW].forEach((x) => {
    tubeParts.push(
      bake(new THREE.CylinderGeometry(0.036, 0.036, GOAL_DEPTH, 8), [x, 0.036, -GOAL_DEPTH / 2], [Math.PI / 2, 0, 0]),
    );
    tubeParts.push(
      bake(new THREE.CylinderGeometry(0.032, 0.032, topDepth, 8), [x, GOAL_HEIGHT, -topDepth / 2], [Math.PI / 2, 0, 0]),
    );
    const diagLen = Math.hypot(GOAL_HEIGHT, GOAL_DEPTH - topDepth);
    tubeParts.push(
      bake(
        new THREE.CylinderGeometry(0.03, 0.03, diagLen, 8),
        [x, GOAL_HEIGHT / 2, -(GOAL_DEPTH + topDepth) / 2],
        [Math.atan2(GOAL_DEPTH - topDepth, GOAL_HEIGHT), 0, 0],
      ),
    );
  });
  tubeParts.push(
    bake(new THREE.CylinderGeometry(0.032, 0.032, GOAL_WIDTH, 8), [0, GOAL_HEIGHT, -topDepth], [0, 0, Math.PI / 2]),
  );

  const mergedFrame = mergeGeometries(tubeParts, false);
  tubeParts.forEach((p) => p.dispose());
  geometries.push(mergedFrame);

  const frameMesh = new THREE.Mesh(mergedFrame, postMat);
  frameMesh.castShadow = true;
  goal.add(frameMesh);

  // Net panels
  const backNetGeo = new THREE.PlaneGeometry(GOAL_WIDTH, GOAL_HEIGHT);
  geometries.push(backNetGeo);
  const backNet = new THREE.Mesh(backNetGeo, netMat);
  backNet.position.set(0, GOAL_HEIGHT / 2, -(GOAL_DEPTH + topDepth) / 2);
  backNet.rotation.x = Math.atan2(GOAL_DEPTH - topDepth, GOAL_HEIGHT);
  goal.add(backNet);

  const topNetGeo = new THREE.PlaneGeometry(GOAL_WIDTH, topDepth);
  geometries.push(topNetGeo);
  const topNet = new THREE.Mesh(topNetGeo, netMat);
  topNet.rotation.x = -Math.PI / 2;
  topNet.position.set(0, GOAL_HEIGHT - 0.01, -topDepth / 2);
  goal.add(topNet);

  const sideNetGeo = new THREE.PlaneGeometry(GOAL_DEPTH * 0.85, GOAL_HEIGHT);
  geometries.push(sideNetGeo);
  [-halfW, halfW].forEach((x) => {
    const sn = new THREE.Mesh(sideNetGeo, netMat);
    sn.rotation.y = Math.PI / 2;
    sn.position.set(x, GOAL_HEIGHT / 2, -GOAL_DEPTH * 0.45);
    goal.add(sn);
  });

  return goal;
}

export function buildCourtEnvironment(
  maxAnisotropy: number,
  initialStyle: CourtStyle = 'futsal-blue',
): CourtEnvironment {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. Surrounding park ground
  const parkTex = createParkGroundTexture(maxAnisotropy);
  textures.push(parkTex);
  const parkGeo = new THREE.CircleGeometry(90, 40);
  geometries.push(parkGeo);
  const parkMat = new THREE.MeshStandardMaterial({
    map: parkTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  materials.push(parkMat);
  const parkGround = new THREE.Mesh(parkGeo, parkMat);
  parkGround.rotation.x = -Math.PI / 2;
  parkGround.position.y = -0.06;
  parkGround.receiveShadow = false; // Court slab receives crisp shadows; park doesn't need per-pixel shadow lookup
  group.add(parkGround);

  // 2. Concrete Plaza Apron
  const apronGeo = new THREE.BoxGeometry(COURT_WIDTH + 3.4, 0.06, COURT_LENGTH + 3.4);
  geometries.push(apronGeo);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.88,
    metalness: 0.02,
  });
  materials.push(apronMat);
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.y = -0.03;
  apron.receiveShadow = true;
  group.add(apron);

  // 3. Main Court Playing Surface
  let currentCourtTex = createCourtTexture(initialStyle, maxAnisotropy);
  const courtGeo = new THREE.PlaneGeometry(COURT_LENGTH, COURT_WIDTH);
  geometries.push(courtGeo);
  const courtMat = new THREE.MeshStandardMaterial({
    map: currentCourtTex,
    roughness: initialStyle === 'hardwood' ? 0.38 : 0.72,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  materials.push(courtMat);

  const courtFloor = new THREE.Mesh(courtGeo, courtMat);
  courtFloor.rotation.order = 'YXZ';
  courtFloor.rotation.x = -Math.PI / 2;
  courtFloor.rotation.z = Math.PI / 2;
  courtFloor.position.y = 0.002;
  courtFloor.receiveShadow = true;
  group.add(courtFloor);

  // 4. Goals (merged frame geometry)
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.25,
  });
  const netTex = createNetTexture();
  textures.push(netTex);
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    roughness: 0.85,
    depthWrite: false,
  });
  materials.push(postMat, netMat);

  const goalLineZ = COURT_LENGTH * 0.44;
  group.add(createGoalAssembly(-goalLineZ, 1, postMat, netMat, geometries));
  group.add(createGoalAssembly(goalLineZ, -1, postMat, netMat, geometries));

  // 5. Merged Perimeter Curbs & Top Side Rails
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.6,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.78,
    metalness: 0.1,
  });
  materials.push(railMat, curbMat);

  const sideX = COURT_WIDTH / 2 + 0.55;
  const endZ = COURT_LENGTH / 2 + 0.55;

  const curbParts = [
    bake(new THREE.BoxGeometry(0.18, 0.16, COURT_LENGTH + 1.1), [-sideX, 0.08, 0]),
    bake(new THREE.BoxGeometry(0.18, 0.16, COURT_LENGTH + 1.1), [sideX, 0.08, 0]),
    bake(new THREE.BoxGeometry(COURT_WIDTH + 1.2, 0.16, 0.18), [0, 0.08, -endZ]),
    bake(new THREE.BoxGeometry(COURT_WIDTH + 1.2, 0.16, 0.18), [0, 0.08, endZ]),
  ];
  const mergedCurbs = mergeGeometries(curbParts, false);
  curbParts.forEach((p) => p.dispose());
  geometries.push(mergedCurbs);
  const curbMesh = new THREE.Mesh(mergedCurbs, curbMat);
  curbMesh.receiveShadow = true;
  group.add(curbMesh);

  // Fence posts via InstancedMesh
  const postHeight = 1.05;
  const fencePostGeo = new THREE.CylinderGeometry(0.038, 0.042, postHeight, 8);
  geometries.push(fencePostGeo);
  const fencePositions: THREE.Vector3[] = [];
  for (let z = -endZ; z <= endZ + 0.01; z += 2.88) {
    fencePositions.push(new THREE.Vector3(-sideX, postHeight / 2, z));
    fencePositions.push(new THREE.Vector3(sideX, postHeight / 2, z));
  }
  const fenceInstanced = new THREE.InstancedMesh(fencePostGeo, railMat, fencePositions.length);
  const dummy = new THREE.Object3D();
  fencePositions.forEach((pos, idx) => {
    dummy.position.copy(pos);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    fenceInstanced.setMatrixAt(idx, dummy.matrix);
  });
  fenceInstanced.instanceMatrix.needsUpdate = true;
  fenceInstanced.computeBoundingSphere();
  group.add(fenceInstanced);

  const railParts = [
    bake(new THREE.CylinderGeometry(0.028, 0.028, COURT_LENGTH + 1.1, 8), [-sideX, postHeight, 0], [Math.PI / 2, 0, 0]),
    bake(new THREE.CylinderGeometry(0.028, 0.028, COURT_LENGTH + 1.1, 8), [sideX, postHeight, 0], [Math.PI / 2, 0, 0]),
  ];
  const mergedRails = mergeGeometries(railParts, false);
  railParts.forEach((p) => p.dispose());
  geometries.push(mergedRails);
  group.add(new THREE.Mesh(mergedRails, railMat));

  // 6. 4 Corner Floodlight Poles (merged static parts)
  const poleParts: THREE.BufferGeometry[] = [];
  const lensParts: THREE.BufferGeometry[] = [];
  const lightCorners = [
    [-sideX - 0.5, -endZ - 0.5],
    [sideX + 0.5, -endZ - 0.5],
    [-sideX - 0.5, endZ + 0.5],
    [sideX + 0.5, endZ + 0.5],
  ];
  lightCorners.forEach(([lx, lz]) => {
    const yaw = Math.atan2(-lx, -lz);
    poleParts.push(bake(new THREE.CylinderGeometry(0.07, 0.11, 6.2, 8), [lx, 3.1, lz]));
    const headOffsetX = Math.sin(yaw) * 0.15;
    const headOffsetZ = Math.cos(yaw) * 0.15;
    poleParts.push(bake(new THREE.BoxGeometry(0.75, 0.24, 0.3), [lx + headOffsetX, 6.15, lz + headOffsetZ], [0, yaw, 0]));
    lensParts.push(
      bake(
        new THREE.PlaneGeometry(0.66, 0.18),
        [lx + headOffsetX * 1.6, 6.04, lz + headOffsetZ * 1.6],
        [Math.PI / 2 + 0.45, yaw, 0],
      ),
    );
  });

  const mergedPoles = mergeGeometries(poleParts, false);
  const mergedLenses = mergeGeometries(lensParts, false);
  poleParts.forEach((p) => p.dispose());
  lensParts.forEach((p) => p.dispose());
  geometries.push(mergedPoles, mergedLenses);

  const lensMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  materials.push(lensMat);
  group.add(new THREE.Mesh(mergedPoles, railMat));
  group.add(new THREE.Mesh(mergedLenses, lensMat));

  // 7. Two Sideline Benches (merged planks + legs)
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.72,
    metalness: 0.02,
  });
  materials.push(woodMat);

  const plankParts: THREE.BufferGeometry[] = [];
  const legParts: THREE.BufferGeometry[] = [];
  [-4.2, 4.2].forEach((bz) => {
    const bx = sideX + 0.85;
    plankParts.push(bake(new THREE.BoxGeometry(0.45, 0.06, 2.8), [bx, 0.42, bz]));
    legParts.push(bake(new THREE.BoxGeometry(0.36, 0.4, 0.08), [bx, 0.2, bz - 1.0]));
    legParts.push(bake(new THREE.BoxGeometry(0.36, 0.4, 0.08), [bx, 0.2, bz + 1.0]));
  });
  const mergedPlanks = mergeGeometries(plankParts, false);
  const mergedLegs = mergeGeometries(legParts, false);
  plankParts.forEach((p) => p.dispose());
  legParts.forEach((p) => p.dispose());
  geometries.push(mergedPlanks, mergedLegs);
  group.add(new THREE.Mesh(mergedPlanks, woodMat));
  group.add(new THREE.Mesh(mergedLegs, railMat));

  // 8. Surrounding Park Trees (InstancedMesh, zero shadow overhead on outer perimeter)
  const treeCount = 20;
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.8, 7);
  const crownGeo = new THREE.DodecahedronGeometry(1.15, 0);
  geometries.push(trunkGeo, crownGeo);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78553a, roughness: 0.9 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  materials.push(trunkMat, crownMat);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);

  const paletteGreens = [
    new THREE.Color(0x4d7c3f),
    new THREE.Color(0x5b8c47),
    new THREE.Color(0x3f6b36),
    new THREE.Color(0x6b9a52),
  ];

  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + (i % 2) * 0.08;
    const radius = 19.0 + (i % 3) * 4.0;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * (radius * 1.15);
    const scale = 0.85 + ((i * 7) % 10) * 0.03;

    dummy.position.set(tx, 0.85 * scale - 0.06, tz);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 2.35 * scale - 0.06, tz);
    dummy.rotation.set((i % 3) * 0.2, angle, 0);
    dummy.scale.set(scale * 1.05, scale * 1.15, scale * 1.05);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
    crowns.setColorAt(i, paletteGreens[i % paletteGreens.length]);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);

  const setCourtStyle = (style: CourtStyle) => {
    const nextTex = createCourtTexture(style, maxAnisotropy);
    currentCourtTex.dispose();
    currentCourtTex = nextTex;
    courtMat.map = currentCourtTex;
    courtMat.roughness = style === 'hardwood' ? 0.38 : 0.72;
    courtMat.needsUpdate = true;
  };

  return {
    group,
    courtFloor,
    setCourtStyle,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      currentCourtTex.dispose();
    },
  };
}
