import * as THREE from 'three';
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

function createGoalAssembly(
  zPos: number,
  facingDir: 1 | -1, // 1 = opens toward +Z, -1 = opens toward -Z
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

  // Left & right upright posts
  const postGeo = new THREE.CylinderGeometry(r, r, GOAL_HEIGHT, 16);
  geometries.push(postGeo);

  const leftPost = new THREE.Mesh(postGeo, postMat);
  leftPost.position.set(-halfW, GOAL_HEIGHT / 2, 0);
  leftPost.castShadow = true;
  goal.add(leftPost);

  const rightPost = new THREE.Mesh(postGeo, postMat);
  rightPost.position.set(halfW, GOAL_HEIGHT / 2, 0);
  rightPost.castShadow = true;
  goal.add(rightPost);

  // Crossbar
  const crossbarGeo = new THREE.CylinderGeometry(r, r, GOAL_WIDTH + r * 2, 16);
  geometries.push(crossbarGeo);
  const crossbar = new THREE.Mesh(crossbarGeo, postMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, GOAL_HEIGHT, 0);
  crossbar.castShadow = true;
  goal.add(crossbar);

  // Back base bar & side base bars (extending toward -Z in local space)
  const backBaseGeo = new THREE.CylinderGeometry(0.036, 0.036, GOAL_WIDTH, 12);
  geometries.push(backBaseGeo);
  const backBase = new THREE.Mesh(backBaseGeo, postMat);
  backBase.rotation.z = Math.PI / 2;
  backBase.position.set(0, 0.036, -GOAL_DEPTH);
  goal.add(backBase);

  const sideBaseGeo = new THREE.CylinderGeometry(0.036, 0.036, GOAL_DEPTH, 12);
  geometries.push(sideBaseGeo);
  [-halfW, halfW].forEach((x) => {
    const sb = new THREE.Mesh(sideBaseGeo, postMat);
    sb.rotation.x = Math.PI / 2;
    sb.position.set(x, 0.036, -GOAL_DEPTH / 2);
    goal.add(sb);
  });

  // Angled top-back stanchion tubes
  const braceLen = Math.hypot(GOAL_HEIGHT, GOAL_DEPTH * 0.25);
  const braceGeo = new THREE.CylinderGeometry(0.032, 0.032, braceLen, 12);
  geometries.push(braceGeo);
  const topDepth = GOAL_DEPTH * 0.68;

  const topBackGeo = new THREE.CylinderGeometry(0.032, 0.032, GOAL_WIDTH, 12);
  geometries.push(topBackGeo);
  const topBack = new THREE.Mesh(topBackGeo, postMat);
  topBack.rotation.z = Math.PI / 2;
  topBack.position.set(0, GOAL_HEIGHT, -topDepth);
  goal.add(topBack);

  const topSideGeo = new THREE.CylinderGeometry(0.032, 0.032, topDepth, 12);
  geometries.push(topSideGeo);
  [-halfW, halfW].forEach((x) => {
    const ts = new THREE.Mesh(topSideGeo, postMat);
    ts.rotation.x = Math.PI / 2;
    ts.position.set(x, GOAL_HEIGHT, -topDepth / 2);
    goal.add(ts);

    // Back diagonal drop
    const diagLen = Math.hypot(GOAL_HEIGHT, GOAL_DEPTH - topDepth);
    const diagGeo = new THREE.CylinderGeometry(0.03, 0.03, diagLen, 12);
    geometries.push(diagGeo);
    const diag = new THREE.Mesh(diagGeo, postMat);
    diag.position.set(x, GOAL_HEIGHT / 2, -(GOAL_DEPTH + topDepth) / 2);
    diag.rotation.x = Math.atan2(GOAL_DEPTH - topDepth, GOAL_HEIGHT);
    goal.add(diag);
  });

  // Net panels (back, left, right, top)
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

  // 1. Vast surrounding park ground (y = -0.06 so zero Z-fighting)
  const parkTex = createParkGroundTexture(maxAnisotropy);
  textures.push(parkTex);
  const parkGeo = new THREE.CircleGeometry(95, 64);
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
  parkGround.receiveShadow = true;
  group.add(parkGround);

  // 2. Concrete Plaza Apron around court (y = -0.03)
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

  // 3. Main Court Playing Surface (flush top at y = 0.0)
  // Note: Texture drawn 2048 (along length) x 1024 (along width), so PlaneGeometry(COURT_LENGTH, COURT_WIDTH) rotated -PI/2 X and PI/2 Y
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

  // 4. Goals at North (-Z) and South (+Z) ends (placed at field line ~9.65m from center)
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
    opacity: 0.82,
    side: THREE.DoubleSide,
    roughness: 0.85,
    depthWrite: false,
  });
  materials.push(postMat, netMat);

  const goalLineZ = COURT_LENGTH * 0.44; // Matches padX = 6% margin inside texture!
  group.add(createGoalAssembly(-goalLineZ, 1, postMat, netMat, geometries));
  group.add(createGoalAssembly(goalLineZ, -1, postMat, netMat, geometries));

  // 5. Low Perimeter Side Rails & Corner Posts (keeps ball in play visually)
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
  const sideCurbGeo = new THREE.BoxGeometry(0.18, 0.16, COURT_LENGTH + 1.1);
  const endCurbGeo = new THREE.BoxGeometry(COURT_WIDTH + 1.2, 0.16, 0.18);
  geometries.push(sideCurbGeo, endCurbGeo);

  [-sideX, sideX].forEach((x) => {
    const curb = new THREE.Mesh(sideCurbGeo, curbMat);
    curb.position.set(x, 0.08, 0);
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
  });

  const endZ = COURT_LENGTH / 2 + 0.55;
  [-endZ, endZ].forEach((z) => {
    const curb = new THREE.Mesh(endCurbGeo, curbMat);
    curb.position.set(0, 0.08, z);
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
  });

  // Side fence posts via InstancedMesh (>20 posts)
  const postHeight = 1.05;
  const fencePostGeo = new THREE.CylinderGeometry(0.038, 0.042, postHeight, 10);
  geometries.push(fencePostGeo);
  const fencePositions: THREE.Vector3[] = [];
  for (let z = -endZ; z <= endZ + 0.01; z += 2.88) {
    fencePositions.push(new THREE.Vector3(-sideX, postHeight / 2, z));
    fencePositions.push(new THREE.Vector3(sideX, postHeight / 2, z));
  }
  const fenceInstanced = new THREE.InstancedMesh(fencePostGeo, railMat, fencePositions.length);
  fenceInstanced.castShadow = true;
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

  // Top horizontal side rails
  const topRailGeo = new THREE.CylinderGeometry(0.028, 0.028, COURT_LENGTH + 1.1, 10);
  geometries.push(topRailGeo);
  [-sideX, sideX].forEach((x) => {
    const rail = new THREE.Mesh(topRailGeo, railMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(x, postHeight, 0);
    rail.castShadow = true;
    group.add(rail);
  });

  // 6. 4 Corner Floodlight Poles
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 6.2, 12);
  const headGeo = new THREE.BoxGeometry(0.75, 0.24, 0.3);
  const lensGeo = new THREE.PlaneGeometry(0.66, 0.18);
  geometries.push(poleGeo, headGeo, lensGeo);

  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  materials.push(lensMat);

  const lightCorners = [
    [-sideX - 0.5, -endZ - 0.5],
    [sideX + 0.5, -endZ - 0.5],
    [-sideX - 0.5, endZ + 0.5],
    [sideX + 0.5, endZ + 0.5],
  ];
  lightCorners.forEach(([lx, lz]) => {
    const poleGroup = new THREE.Group();
    poleGroup.position.set(lx, 0, lz);
    poleGroup.lookAt(0, 0, 0);

    const mast = new THREE.Mesh(poleGeo, railMat);
    mast.position.y = 3.1;
    mast.castShadow = true;
    poleGroup.add(mast);

    const head = new THREE.Mesh(headGeo, railMat);
    head.position.set(0, 6.15, 0.15);
    head.rotation.x = 0.45;
    poleGroup.add(head);

    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(0, 6.08, 0.27);
    lens.rotation.x = Math.PI / 2 + 0.45;
    poleGroup.add(lens);

    group.add(poleGroup);
  });

  // 7. Two Sideline Benches outside the rail
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.72,
    metalness: 0.02,
  });
  materials.push(woodMat);
  const benchPlankGeo = new THREE.BoxGeometry(0.45, 0.06, 2.8);
  const benchLegGeo = new THREE.BoxGeometry(0.36, 0.4, 0.08);
  geometries.push(benchPlankGeo, benchLegGeo);

  [-4.2, 4.2].forEach((bz) => {
    const bench = new THREE.Group();
    bench.position.set(sideX + 0.85, 0, bz);
    const plank = new THREE.Mesh(benchPlankGeo, woodMat);
    plank.position.y = 0.42;
    plank.castShadow = true;
    plank.receiveShadow = true;
    bench.add(plank);

    [-1.0, 1.0].forEach((lz) => {
      const leg = new THREE.Mesh(benchLegGeo, railMat);
      leg.position.set(0, 0.2, lz);
      leg.castShadow = true;
      bench.add(leg);
    });
    group.add(bench);
  });

  // 8. Surrounding Park Trees (InstancedMesh trunks + foliage crowns with tint & scale variation)
  const treeCount = 26;
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.8, 10);
  const crownGeo = new THREE.DodecahedronGeometry(1.15, 1);
  geometries.push(trunkGeo, crownGeo);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78553a, roughness: 0.9 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  materials.push(trunkMat, crownMat);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const paletteGreens = [
    new THREE.Color(0x4d7c3f),
    new THREE.Color(0x5b8c47),
    new THREE.Color(0x3f6b36),
    new THREE.Color(0x6b9a52),
  ];

  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + (i % 2) * 0.08;
    const radius = 18.5 + (i % 3) * 4.2;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * (radius * 1.15);
    const scale = 0.85 + ((i * 7) % 10) * 0.03; // ±15% variation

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
