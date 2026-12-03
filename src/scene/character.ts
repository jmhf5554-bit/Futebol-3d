import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CharacterFinish } from '../types/scene';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  leftHand: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHand: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
  contactShadow: THREE.Mesh;
  primaryMaterial: THREE.MeshStandardMaterial;
  soleMaterial: THREE.MeshStandardMaterial;
  setFinish: (finish: CharacterFinish) => void;
  dispose: () => void;
}

export interface CharacterAnimationState {
  walkPhase: number;
  speedNormalized: number;
  kickTimer: number;
  celebrateTimer: number;
  idleTime: number;
  headYawTarget: number;
  headPitchTarget: number;
  onFootstep?: () => void;
}

function createLatheLimb(
  rBottom: number,
  rMid: number,
  rTop: number,
  height: number,
  radialSegments = 16,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -t * height;
    const r =
      t < 0.5
        ? THREE.MathUtils.lerp(rTop, rMid, THREE.MathUtils.smoothstep(t * 2, 0, 1))
        : THREE.MathUtils.lerp(rMid, rBottom, THREE.MathUtils.smoothstep((t - 0.5) * 2, 0, 1));
    pts.push(new THREE.Vector2(Math.max(0.002, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

function bakeTransform(
  geo: THREE.BufferGeometry,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
  m.compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    q,
    new THREE.Vector3(scale[0], scale[1], scale[2]),
  );
  g.applyMatrix4(m);
  geo.dispose();
  return g;
}

function buildSculptedHand(
  material: THREE.Material,
  side: 1 | -1,
  geometriesToDispose: THREE.BufferGeometry[],
): THREE.Group {
  const hand = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];

  const palmRaw = new THREE.SphereGeometry(0.056, 14, 10);
  parts.push(bakeTransform(palmRaw, [0, -0.05, 0], [0, 0, 0], [0.95, 1.12, 0.56]));

  const fingerOffsets = [
    { x: -0.036 * side, y: -0.105, rotZ: 0.22 * side, scale: 0.92 },
    { x: -0.012 * side, y: -0.115, rotZ: 0.07 * side, scale: 1.05 },
    { x: 0.014 * side, y: -0.112, rotZ: -0.06 * side, scale: 0.98 },
    { x: 0.037 * side, y: -0.102, rotZ: -0.22 * side, scale: 0.82 },
  ];

  fingerOffsets.forEach((f) => {
    const fGeo = new THREE.CapsuleGeometry(0.013, 0.048, 4, 8);
    parts.push(bakeTransform(fGeo, [f.x, f.y, 0.004], [0.12, 0, f.rotZ], [f.scale, f.scale, f.scale]));
  });

  const thumbGeo = new THREE.CapsuleGeometry(0.014, 0.036, 4, 8);
  parts.push(bakeTransform(thumbGeo, [-0.052 * side, -0.055, 0.018], [0.25, 0, 0.72 * side]));

  const mergedHand = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  geometriesToDispose.push(mergedHand);

  const handMesh = new THREE.Mesh(mergedHand, material);
  handMesh.castShadow = true;
  hand.add(handMesh);

  return hand;
}

function buildChunkyShoe(
  bodyMat: THREE.Material,
  soleMat: THREE.Material,
  geometriesToDispose: THREE.BufferGeometry[],
): THREE.Group {
  const shoe = new THREE.Group();

  const heelRaw = new THREE.SphereGeometry(0.118, 16, 12);
  const heel = bakeTransform(heelRaw, [0, -0.045, -0.01], [0, 0, 0], [1.0, 0.88, 1.08]);

  const toeRaw = new THREE.SphereGeometry(0.124, 16, 12);
  const toe = bakeTransform(toeRaw, [0, -0.062, 0.095], [0, 0, 0], [1.06, 0.76, 1.28]);

  const cuffRaw = new THREE.CylinderGeometry(0.088, 0.106, 0.075, 16);
  const cuff = bakeTransform(cuffRaw, [0, 0.008, -0.005]);

  const upperMerged = mergeGeometries([heel, toe, cuff], false);
  heel.dispose();
  toe.dispose();
  cuff.dispose();
  geometriesToDispose.push(upperMerged);

  const upperMesh = new THREE.Mesh(upperMerged, bodyMat);
  upperMesh.castShadow = true;
  shoe.add(upperMesh);

  const soleGeo = new THREE.CylinderGeometry(0.122, 0.128, 0.032, 16);
  soleGeo.scale(1.06, 1, 1.56);
  geometriesToDispose.push(soleGeo);
  const sole = new THREE.Mesh(soleGeo, soleMat);
  sole.position.set(0, -0.132, 0.048);
  sole.castShadow = true;
  shoe.add(sole);

  return shoe;
}

export function buildCharacterRig(
  contactShadowTex: THREE.Texture,
  initialFinish: CharacterFinish = 'clay-white',
): CharacterRig {
  const geometriesToDispose: THREE.BufferGeometry[] = [];

  // MeshStandardMaterial renders ~3x faster than MeshPhysicalMaterial while preserving rich studio shading
  const primaryMaterial = new THREE.MeshStandardMaterial({
    color: 0xf1f3f6,
    roughness: 0.72,
    metalness: 0.04,
    envMapIntensity: 0.85,
  });

  const soleMaterial = new THREE.MeshStandardMaterial({
    color: 0xd9dfe8,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.5,
  });

  const applyFinish = (finish: CharacterFinish) => {
    if (finish === 'clay-white') {
      primaryMaterial.color.setHex(0xf1f3f6);
      primaryMaterial.roughness = 0.72;
      primaryMaterial.metalness = 0.04;
      primaryMaterial.envMapIntensity = 0.85;
      soleMaterial.color.setHex(0xd6dce6);
    } else if (finish === 'gloss-vinyl') {
      primaryMaterial.color.setHex(0xf8fafc);
      primaryMaterial.roughness = 0.18;
      primaryMaterial.metalness = 0.08;
      primaryMaterial.envMapIntensity = 1.35;
      soleMaterial.color.setHex(0x334155);
    } else {
      primaryMaterial.color.setHex(0xdbeafe);
      primaryMaterial.roughness = 0.48;
      primaryMaterial.metalness = 0.05;
      primaryMaterial.envMapIntensity = 0.95;
      soleMaterial.color.setHex(0x93c5fd);
    }
    primaryMaterial.needsUpdate = true;
  };
  applyFinish(initialFinish);

  const root = new THREE.Group();

  const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
  geometriesToDispose.push(shadowGeo);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.004;
  root.add(contactShadow);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.61, 0);
  root.add(bodyGroup);

  const pelvisGeo = new THREE.SphereGeometry(0.205, 18, 14);
  pelvisGeo.scale(1.06, 0.72, 0.88);
  geometriesToDispose.push(pelvisGeo);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, primaryMaterial);
  pelvisMesh.position.set(0, 0.02, 0);
  pelvisMesh.castShadow = true;
  bodyGroup.add(pelvisMesh);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.05, 0);
  bodyGroup.add(torsoGroup);

  const torsoPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.18, 0.015),
    new THREE.Vector2(0.205, 0.08),
    new THREE.Vector2(0.192, 0.22),
    new THREE.Vector2(0.212, 0.36),
    new THREE.Vector2(0.202, 0.44),
    new THREE.Vector2(0.135, 0.49),
    new THREE.Vector2(0.068, 0.525),
    new THREE.Vector2(0.002, 0.535),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);
  torsoGeo.scale(1.08, 1.0, 0.82);
  torsoGeo.computeVertexNormals();
  geometriesToDispose.push(torsoGeo);

  const torsoMesh = new THREE.Mesh(torsoGeo, primaryMaterial);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.51, 0);
  torsoGroup.add(headGroup);

  const neckRaw = new THREE.CylinderGeometry(0.072, 0.095, 0.1, 14);
  const neckBaked = bakeTransform(neckRaw, [0, 0.035, 0]);
  const headRaw = new THREE.SphereGeometry(0.315, 24, 18);
  const headBaked = bakeTransform(headRaw, [0, 0.365, 0.01], [0, 0, 0], [1.0, 1.04, 0.98]);
  const headMerged = mergeGeometries([neckBaked, headBaked], false);
  neckBaked.dispose();
  headBaked.dispose();
  geometriesToDispose.push(headMerged);

  const headMesh = new THREE.Mesh(headMerged, primaryMaterial);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  const buildArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.245 * side, 0.42, 0);
    torsoGroup.add(shoulder);

    const shoulderBallRaw = new THREE.SphereGeometry(0.074, 14, 10);
    const shoulderBall = bakeTransform(shoulderBallRaw, [0, 0, 0]);
    const upperArmRaw = createLatheLimb(0.056, 0.068, 0.072, 0.22, 14);
    const upperArmBaked = bakeTransform(upperArmRaw, [0, 0, 0]);
    const upperMerged = mergeGeometries([shoulderBall, upperArmBaked], false);
    shoulderBall.dispose();
    upperArmBaked.dispose();
    geometriesToDispose.push(upperMerged);

    const upperArmMesh = new THREE.Mesh(upperMerged, primaryMaterial);
    upperArmMesh.castShadow = true;
    shoulder.add(upperArmMesh);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.22, 0);
    shoulder.add(elbow);

    const elbowBallRaw = new THREE.SphereGeometry(0.055, 12, 10);
    const elbowBall = bakeTransform(elbowBallRaw, [0, 0, 0]);
    const forearmRaw = createLatheLimb(0.044, 0.053, 0.056, 0.21, 14);
    const forearmBaked = bakeTransform(forearmRaw, [0, 0, 0]);
    const forearmMerged = mergeGeometries([elbowBall, forearmBaked], false);
    elbowBall.dispose();
    forearmBaked.dispose();
    geometriesToDispose.push(forearmMerged);

    const forearmMesh = new THREE.Mesh(forearmMerged, primaryMaterial);
    forearmMesh.castShadow = true;
    elbow.add(forearmMesh);

    const hand = buildSculptedHand(primaryMaterial, side, geometriesToDispose);
    hand.position.set(0, -0.205, 0);
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  const buildLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(0.118 * side, -0.02, 0);
    bodyGroup.add(hip);

    const hipBallRaw = new THREE.SphereGeometry(0.095, 14, 10);
    const hipBall = bakeTransform(hipBallRaw, [0, 0, 0]);
    const thighRaw = createLatheLimb(0.084, 0.098, 0.102, 0.23, 16);
    const thighBaked = bakeTransform(thighRaw, [0, 0, 0]);
    const thighMerged = mergeGeometries([hipBall, thighBaked], false);
    hipBall.dispose();
    thighBaked.dispose();
    geometriesToDispose.push(thighMerged);

    const thighMesh = new THREE.Mesh(thighMerged, primaryMaterial);
    thighMesh.castShadow = true;
    hip.add(thighMesh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.23, 0);
    hip.add(knee);

    const kneeBallRaw = new THREE.SphereGeometry(0.082, 14, 10);
    const kneeBall = bakeTransform(kneeBallRaw, [0, 0, 0]);
    const shinRaw = createLatheLimb(0.082, 0.08, 0.085, 0.21, 16);
    const shinBaked = bakeTransform(shinRaw, [0, 0, 0]);
    const shinMerged = mergeGeometries([kneeBall, shinBaked], false);
    kneeBall.dispose();
    shinBaked.dispose();
    geometriesToDispose.push(shinMerged);

    const shinMesh = new THREE.Mesh(shinMerged, primaryMaterial);
    shinMesh.castShadow = true;
    knee.add(shinMesh);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.21, 0);
    knee.add(ankle);

    const shoe = buildChunkyShoe(primaryMaterial, soleMaterial, geometriesToDispose);
    ankle.add(shoe);

    return { hip, knee, ankle };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  const rig: CharacterRig = {
    root,
    bodyGroup,
    torsoGroup,
    headGroup,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    leftHand: leftArm.hand,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    rightHand: rightArm.hand,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    leftAnkle: leftLeg.ankle,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    rightAnkle: rightLeg.ankle,
    contactShadow,
    primaryMaterial,
    soleMaterial,
    setFinish: applyFinish,
    dispose: () => {
      geometriesToDispose.forEach((g) => g.dispose());
      primaryMaterial.dispose();
      soleMaterial.dispose();
      shadowMat.dispose();
    },
  };

  return rig;
}

let prevWalkSin = 0;

export function updateCharacterKinematics(
  rig: CharacterRig,
  state: CharacterAnimationState,
  dt: number,
) {
  const moveBlend = THREE.MathUtils.clamp(state.speedNormalized, 0, 1);

  const strideFreq = 7.4;
  if (moveBlend > 0.02) {
    state.walkPhase += dt * strideFreq * (0.45 + 0.65 * moveBlend);
  }

  const s = Math.sin(state.walkPhase);
  const c = Math.cos(state.walkPhase);

  if (moveBlend > 0.25 && ((prevWalkSin <= 0 && s > 0) || (prevWalkSin >= 0 && s < 0))) {
    state.onFootstep?.();
  }
  prevWalkSin = s;

  const idleWave = Math.sin(state.idleTime * 2.6) * 0.14;
  const idleBreath = Math.sin(state.idleTime * 1.9) * 0.012;

  const legSwing = 0.56 * moveBlend;
  const armSwing = 0.48 * moveBlend;

  const leftHipX = s * legSwing;
  const rightHipX = -s * legSwing;

  const leftKneeX = Math.max(0, -c * 0.68) * moveBlend + 0.08 * moveBlend;
  const rightKneeX = Math.max(0, c * 0.68) * moveBlend + 0.08 * moveBlend;

  const leftAnkleX = Math.sin(state.walkPhase + 0.8) * 0.22 * moveBlend;
  const rightAnkleX = Math.sin(state.walkPhase + Math.PI + 0.8) * 0.22 * moveBlend;

  const idleHipZ = 0.08;

  let kickHipX = 0;
  let kickKneeX = 0;
  let kickTorsoLean = 0;
  let kickArmBalance = 0;
  if (state.kickTimer > 0) {
    const kProgress = 1 - state.kickTimer / 0.34;
    const swing =
      kProgress < 0.3
        ? THREE.MathUtils.lerp(0, 0.55, kProgress / 0.3)
        : kProgress < 0.65
          ? THREE.MathUtils.lerp(0.55, -1.15, (kProgress - 0.3) / 0.35)
          : THREE.MathUtils.lerp(-1.15, 0, (kProgress - 0.65) / 0.35);
    kickHipX = swing;
    kickKneeX = kProgress < 0.45 ? 0.65 * (1 - kProgress) : 0.1;
    kickTorsoLean = -swing * 0.22;
    kickArmBalance = swing * 0.4;
  }

  let celebFactor = 0;
  let celebJump = 0;
  if (state.celebrateTimer > 0) {
    celebFactor = Math.min(1, state.celebrateTimer * 2);
    celebJump = Math.abs(Math.sin(state.celebrateTimer * 10)) * 0.16 * celebFactor;
  }

  const dampRate = 14;
  rig.leftHip.rotation.x = THREE.MathUtils.damp(
    rig.leftHip.rotation.x,
    THREE.MathUtils.lerp(0, leftHipX, moveBlend),
    dampRate,
    dt,
  );
  rig.leftHip.rotation.z = THREE.MathUtils.damp(
    rig.leftHip.rotation.z,
    THREE.MathUtils.lerp(idleHipZ, 0.03, moveBlend),
    dampRate,
    dt,
  );
  rig.leftKnee.rotation.x = THREE.MathUtils.damp(
    rig.leftKnee.rotation.x,
    THREE.MathUtils.lerp(0.04, leftKneeX, moveBlend),
    dampRate,
    dt,
  );
  rig.leftAnkle.rotation.x = THREE.MathUtils.damp(
    rig.leftAnkle.rotation.x,
    THREE.MathUtils.lerp(-0.02, leftAnkleX, moveBlend),
    dampRate,
    dt,
  );

  rig.rightHip.rotation.x = THREE.MathUtils.damp(
    rig.rightHip.rotation.x,
    THREE.MathUtils.lerp(0, rightHipX, moveBlend) + kickHipX,
    18,
    dt,
  );
  rig.rightHip.rotation.z = THREE.MathUtils.damp(
    rig.rightHip.rotation.z,
    THREE.MathUtils.lerp(-idleHipZ, -0.03, moveBlend),
    dampRate,
    dt,
  );
  rig.rightKnee.rotation.x = THREE.MathUtils.damp(
    rig.rightKnee.rotation.x,
    Math.max(THREE.MathUtils.lerp(0.04, rightKneeX, moveBlend), kickKneeX),
    18,
    dt,
  );
  rig.rightAnkle.rotation.x = THREE.MathUtils.damp(
    rig.rightAnkle.rotation.x,
    THREE.MathUtils.lerp(-0.02, rightAnkleX, moveBlend),
    16,
    dt,
  );

  const idleLeftShoulderX = -1.05 + idleWave * 0.35;
  const idleLeftShoulderZ = 0.25 + idleWave * 0.25;
  const idleLeftElbowX = -0.65;
  const idleLeftHandZ = idleWave;

  const idleRightShoulderX = 0.14;
  const idleRightShoulderZ = -0.48;
  const idleRightElbowX = -0.95;

  const walkLeftShoulderX = -s * armSwing;
  const walkRightShoulderX = s * armSwing;
  const walkElbowX = -0.42 - Math.abs(c) * 0.18;

  let targetLS_X = THREE.MathUtils.lerp(idleLeftShoulderX, walkLeftShoulderX, moveBlend) - kickArmBalance;
  let targetLS_Z = THREE.MathUtils.lerp(idleLeftShoulderZ, 0.14, moveBlend);
  let targetLE_X = THREE.MathUtils.lerp(idleLeftElbowX, walkElbowX, moveBlend);

  let targetRS_X = THREE.MathUtils.lerp(idleRightShoulderX, walkRightShoulderX, moveBlend) + kickArmBalance;
  let targetRS_Z = THREE.MathUtils.lerp(idleRightShoulderZ, -0.14, moveBlend);
  let targetRE_X = THREE.MathUtils.lerp(idleRightElbowX, walkElbowX, moveBlend);

  if (celebFactor > 0.01) {
    targetLS_X = THREE.MathUtils.lerp(targetLS_X, -2.5, celebFactor);
    targetLS_Z = THREE.MathUtils.lerp(targetLS_Z, 0.45, celebFactor);
    targetRS_X = THREE.MathUtils.lerp(targetRS_X, -2.5, celebFactor);
    targetRS_Z = THREE.MathUtils.lerp(targetRS_Z, -0.45, celebFactor);
    targetLE_X = THREE.MathUtils.lerp(targetLE_X, -0.25, celebFactor);
    targetRE_X = THREE.MathUtils.lerp(targetRE_X, -0.25, celebFactor);
  }

  rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, targetLS_X, 11, dt);
  rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, targetLS_Z, 11, dt);
  rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, targetLE_X, 11, dt);
  rig.leftHand.rotation.z = THREE.MathUtils.damp(
    rig.leftHand.rotation.z,
    THREE.MathUtils.lerp(idleLeftHandZ, 0, moveBlend),
    10,
    dt,
  );

  rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, targetRS_X, 11, dt);
  rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, targetRS_Z, 11, dt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, targetRE_X, 11, dt);
  rig.rightElbow.rotation.y = THREE.MathUtils.damp(
    rig.rightElbow.rotation.y,
    THREE.MathUtils.lerp(-0.42, 0, moveBlend),
    11,
    dt,
  );

  const walkBob = Math.abs(c) * 0.045 * moveBlend;
  rig.bodyGroup.position.y = THREE.MathUtils.damp(
    rig.bodyGroup.position.y,
    0.61 + walkBob + idleBreath * 0.4 + celebJump,
    16,
    dt,
  );
  rig.bodyGroup.rotation.y = THREE.MathUtils.damp(
    rig.bodyGroup.rotation.y,
    s * 0.09 * moveBlend,
    12,
    dt,
  );
  rig.bodyGroup.rotation.z = THREE.MathUtils.damp(
    rig.bodyGroup.rotation.z,
    -c * 0.035 * moveBlend,
    12,
    dt,
  );

  rig.torsoGroup.rotation.x = THREE.MathUtils.damp(
    rig.torsoGroup.rotation.x,
    0.09 * moveBlend + kickTorsoLean,
    12,
    dt,
  );
  rig.torsoGroup.rotation.y = THREE.MathUtils.damp(
    rig.torsoGroup.rotation.y,
    -s * 0.14 * moveBlend,
    12,
    dt,
  );

  rig.headGroup.rotation.y = THREE.MathUtils.damp(
    rig.headGroup.rotation.y,
    THREE.MathUtils.clamp(state.headYawTarget, -0.55, 0.55),
    8,
    dt,
  );
  rig.headGroup.rotation.x = THREE.MathUtils.damp(
    rig.headGroup.rotation.x,
    THREE.MathUtils.clamp(state.headPitchTarget, -0.22, 0.3) + idleBreath * 1.5,
    8,
    dt,
  );

  const shadowScale = THREE.MathUtils.clamp(1 - celebJump * 1.8, 0.72, 1);
  rig.contactShadow.scale.setScalar(shadowScale);
}
