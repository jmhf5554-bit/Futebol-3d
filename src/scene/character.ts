import * as THREE from 'three';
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
  primaryMaterial: THREE.MeshPhysicalMaterial;
  soleMaterial: THREE.MeshStandardMaterial;
  setFinish: (finish: CharacterFinish) => void;
  dispose: () => void;
}

export interface CharacterAnimationState {
  walkPhase: number;
  speedNormalized: number; // 0 (idle) to 1+ (walking/jogging)
  kickTimer: number; // > 0 when performing kick
  celebrateTimer: number; // > 0 when celebrating a goal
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
  radialSegments = 24,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -t * height; // builds downward from pivot at y = 0
    // Smooth organic interpolation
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

function buildSculptedHand(
  material: THREE.Material,
  side: 1 | -1, // 1 = left (+X), -1 = right (-X)
  geometriesToDispose: THREE.BufferGeometry[],
): THREE.Group {
  const hand = new THREE.Group();

  // Soft rounded palm
  const palmGeo = new THREE.SphereGeometry(0.056, 20, 16);
  palmGeo.scale(0.95, 1.12, 0.56);
  geometriesToDispose.push(palmGeo);
  const palm = new THREE.Mesh(palmGeo, material);
  palm.position.set(0, -0.05, 0);
  palm.castShadow = true;
  palm.receiveShadow = true;
  hand.add(palm);

  // Thumb + 4 fingers (matching reference pose!)
  const fingerGeo = new THREE.CapsuleGeometry(0.013, 0.048, 8, 12);
  const thumbGeo = new THREE.CapsuleGeometry(0.014, 0.036, 8, 12);
  geometriesToDispose.push(fingerGeo, thumbGeo);

  const fingerOffsets = [
    { x: -0.036 * side, y: -0.105, rotZ: 0.22 * side, scale: 0.92 }, // index
    { x: -0.012 * side, y: -0.115, rotZ: 0.07 * side, scale: 1.05 }, // middle
    { x: 0.014 * side, y: -0.112, rotZ: -0.06 * side, scale: 0.98 }, // ring
    { x: 0.037 * side, y: -0.102, rotZ: -0.22 * side, scale: 0.82 }, // pinky
  ];

  fingerOffsets.forEach((f) => {
    const finger = new THREE.Mesh(fingerGeo, material);
    finger.position.set(f.x, f.y, 0.004);
    finger.rotation.z = f.rotZ;
    finger.rotation.x = 0.12;
    finger.scale.setScalar(f.scale);
    finger.castShadow = true;
    hand.add(finger);
  });

  // Thumb angled inward/forward
  const thumb = new THREE.Mesh(thumbGeo, material);
  thumb.position.set(-0.052 * side, -0.055, 0.018);
  thumb.rotation.z = 0.72 * side;
  thumb.rotation.x = 0.25;
  thumb.castShadow = true;
  hand.add(thumb);

  return hand;
}

function buildChunkyShoe(
  bodyMat: THREE.Material,
  soleMat: THREE.Material,
  geometriesToDispose: THREE.BufferGeometry[],
): THREE.Group {
  const shoe = new THREE.Group();

  // Bulbous upper shoe body (matches chunky rounded boots in reference image)
  const heelGeo = new THREE.SphereGeometry(0.118, 24, 18);
  heelGeo.scale(1.0, 0.88, 1.08);
  geometriesToDispose.push(heelGeo);
  const heel = new THREE.Mesh(heelGeo, bodyMat);
  heel.position.set(0, -0.045, -0.01);
  heel.castShadow = true;
  heel.receiveShadow = true;
  shoe.add(heel);

  // Rounded wide toe dome extending toward +Z (character faces +Z)
  const toeGeo = new THREE.SphereGeometry(0.124, 24, 18);
  toeGeo.scale(1.06, 0.76, 1.28);
  geometriesToDispose.push(toeGeo);
  const toe = new THREE.Mesh(toeGeo, bodyMat);
  toe.position.set(0, -0.062, 0.095);
  toe.castShadow = true;
  toe.receiveShadow = true;
  shoe.add(toe);

  // Ankle collar flare
  const cuffGeo = new THREE.CylinderGeometry(0.088, 0.106, 0.075, 22);
  geometriesToDispose.push(cuffGeo);
  const cuff = new THREE.Mesh(cuffGeo, bodyMat);
  cuff.position.set(0, 0.008, -0.005);
  cuff.castShadow = true;
  shoe.add(cuff);

  // Flat bottom rubber outsole (varied roughness >= 0.25 from body)
  const soleGeo = new THREE.CylinderGeometry(0.122, 0.128, 0.032, 24);
  soleGeo.scale(1.06, 1, 1.56);
  geometriesToDispose.push(soleGeo);
  const sole = new THREE.Mesh(soleGeo, soleMat);
  sole.position.set(0, -0.132, 0.048);
  sole.castShadow = true;
  sole.receiveShadow = true;
  shoe.add(sole);

  return shoe;
}

export function buildCharacterRig(
  contactShadowTex: THREE.Texture,
  initialFinish: CharacterFinish = 'clay-white',
): CharacterRig {
  const geometriesToDispose: THREE.BufferGeometry[] = [];

  const primaryMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf1f3f6,
    roughness: 0.74,
    metalness: 0.02,
    sheen: 0.35,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xffffff),
  });

  const soleMaterial = new THREE.MeshStandardMaterial({
    color: 0xd9dfe8,
    roughness: 0.96,
    metalness: 0.0,
  });

  const applyFinish = (finish: CharacterFinish) => {
    if (finish === 'clay-white') {
      primaryMaterial.color.setHex(0xf1f3f6);
      primaryMaterial.roughness = 0.74;
      primaryMaterial.metalness = 0.02;
      primaryMaterial.clearcoat = 0.0;
      primaryMaterial.sheen = 0.35;
      soleMaterial.color.setHex(0xd6dce6);
    } else if (finish === 'gloss-vinyl') {
      primaryMaterial.color.setHex(0xf8fafc);
      primaryMaterial.roughness = 0.2;
      primaryMaterial.metalness = 0.06;
      primaryMaterial.clearcoat = 0.92;
      primaryMaterial.clearcoatRoughness = 0.1;
      primaryMaterial.sheen = 0.0;
      soleMaterial.color.setHex(0x334155);
    } else {
      primaryMaterial.color.setHex(0xdbeafe);
      primaryMaterial.roughness = 0.52;
      primaryMaterial.metalness = 0.04;
      primaryMaterial.clearcoat = 0.25;
      primaryMaterial.clearcoatRoughness = 0.3;
      primaryMaterial.sheen = 0.45;
      soleMaterial.color.setHex(0x93c5fd);
    }
    primaryMaterial.needsUpdate = true;
  };
  applyFinish(initialFinish);

  const root = new THREE.Group();

  // Contact shadow disc grounded at y = 0.004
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

  // Pelvis / hip center sits at y = 0.61 when standing flush on floor
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.61, 0);
  root.add(bodyGroup);

  // Pelvis rounded cap
  const pelvisGeo = new THREE.SphereGeometry(0.205, 28, 20);
  pelvisGeo.scale(1.06, 0.72, 0.88);
  geometriesToDispose.push(pelvisGeo);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, primaryMaterial);
  pelvisMesh.position.set(0, 0.02, 0);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  bodyGroup.add(pelvisMesh);

  // Torso group pivoted at waist (y = 0.06 inside bodyGroup)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.05, 0);
  bodyGroup.add(torsoGroup);

  // Sculpted smooth barrel torso via LatheGeometry (total height 0.48)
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
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 32);
  torsoGeo.scale(1.08, 1.0, 0.82);
  torsoGeo.computeVertexNormals();
  geometriesToDispose.push(torsoGeo);

  const torsoMesh = new THREE.Mesh(torsoGeo, primaryMaterial);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Neck + Head group pivoted at y = 0.51 inside torsoGroup
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.51, 0);
  torsoGroup.add(headGroup);

  const neckGeo = new THREE.CylinderGeometry(0.072, 0.095, 0.1, 22);
  geometriesToDispose.push(neckGeo);
  const neckMesh = new THREE.Mesh(neckGeo, primaryMaterial);
  neckMesh.position.set(0, 0.035, 0);
  neckMesh.castShadow = true;
  headGroup.add(neckMesh);

  // Large iconic stylized spherical head (radius ~0.315, slightly taller ovoid)
  const headGeo = new THREE.SphereGeometry(0.315, 36, 28);
  headGeo.scale(1.0, 1.04, 0.98);
  geometriesToDispose.push(headGeo);
  const headMesh = new THREE.Mesh(headGeo, primaryMaterial);
  headMesh.position.set(0, 0.365, 0.01);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Helper to build Left (+X) or Right (-X) Arm
  const buildArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.245 * side, 0.42, 0);
    torsoGroup.add(shoulder);

    const shoulderBallGeo = new THREE.SphereGeometry(0.074, 20, 16);
    geometriesToDispose.push(shoulderBallGeo);
    const shoulderBall = new THREE.Mesh(shoulderBallGeo, primaryMaterial);
    shoulderBall.castShadow = true;
    shoulder.add(shoulderBall);

    const upperArmGeo = createLatheLimb(0.056, 0.068, 0.072, 0.22, 22);
    geometriesToDispose.push(upperArmGeo);
    const upperArm = new THREE.Mesh(upperArmGeo, primaryMaterial);
    upperArm.castShadow = true;
    upperArm.receiveShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.22, 0);
    shoulder.add(elbow);

    const elbowBallGeo = new THREE.SphereGeometry(0.055, 18, 14);
    geometriesToDispose.push(elbowBallGeo);
    const elbowBall = new THREE.Mesh(elbowBallGeo, primaryMaterial);
    elbowBall.castShadow = true;
    elbow.add(elbowBall);

    const forearmGeo = createLatheLimb(0.044, 0.053, 0.056, 0.21, 20);
    geometriesToDispose.push(forearmGeo);
    const forearm = new THREE.Mesh(forearmGeo, primaryMaterial);
    forearm.castShadow = true;
    forearm.receiveShadow = true;
    elbow.add(forearm);

    const hand = buildSculptedHand(primaryMaterial, side, geometriesToDispose);
    hand.position.set(0, -0.205, 0);
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // Helper to build Left (+X) or Right (-X) Leg
  const buildLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(0.118 * side, -0.02, 0);
    bodyGroup.add(hip);

    const hipBallGeo = new THREE.SphereGeometry(0.095, 20, 16);
    geometriesToDispose.push(hipBallGeo);
    const hipBall = new THREE.Mesh(hipBallGeo, primaryMaterial);
    hipBall.castShadow = true;
    hip.add(hipBall);

    const thighGeo = createLatheLimb(0.084, 0.098, 0.102, 0.23, 24);
    geometriesToDispose.push(thighGeo);
    const thigh = new THREE.Mesh(thighGeo, primaryMaterial);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.23, 0);
    hip.add(knee);

    const kneeBallGeo = new THREE.SphereGeometry(0.082, 18, 14);
    geometriesToDispose.push(kneeBallGeo);
    const kneeBall = new THREE.Mesh(kneeBallGeo, primaryMaterial);
    kneeBall.castShadow = true;
    knee.add(kneeBall);

    const shinGeo = createLatheLimb(0.082, 0.08, 0.085, 0.21, 24);
    geometriesToDispose.push(shinGeo);
    const shin = new THREE.Mesh(shinGeo, primaryMaterial);
    shin.castShadow = true;
    shin.receiveShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.21, 0);
    knee.add(ankle);

    const shoe = buildChunkyShoe(primaryMaterial, soleMaterial, geometriesToDispose);
    ankle.add(shoe);

    return { hip, knee, ankle };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  // Total standing vertical check:
  // bodyGroup y = 0.61 -> hip y = -0.02 (0.59) -> knee y = -0.23 (0.36) -> ankle y = -0.21 (0.15) -> sole bottom at -0.148 (~0.002 flush on court)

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

  // Advance walk phase smoothly when moving
  const strideFreq = 7.4;
  if (moveBlend > 0.02) {
    state.walkPhase += dt * strideFreq * (0.45 + 0.65 * moveBlend);
  }

  const s = Math.sin(state.walkPhase);
  const c = Math.cos(state.walkPhase);

  // Footstep sound trigger on zero-crossings during walk
  if (moveBlend > 0.25 && ((prevWalkSin <= 0 && s > 0) || (prevWalkSin >= 0 && s < 0))) {
    state.onFootstep?.();
  }
  prevWalkSin = s;

  // Idle greeting pose (directly inspired by attached reference image:
  // Right hand near hip, left arm raised forward waving gently!)
  const idleWave = Math.sin(state.idleTime * 2.6) * 0.14;
  const idleBreath = Math.sin(state.idleTime * 1.9) * 0.012;

  // Walk targets
  const legSwing = 0.56 * moveBlend;
  const armSwing = 0.48 * moveBlend;

  const leftHipX = s * legSwing;
  const rightHipX = -s * legSwing;

  // Knee bends more during forward swing recovery
  const leftKneeX = Math.max(0, -c * 0.68) * moveBlend + 0.08 * moveBlend;
  const rightKneeX = Math.max(0, c * 0.68) * moveBlend + 0.08 * moveBlend;

  // Ankle roll
  const leftAnkleX = Math.sin(state.walkPhase + 0.8) * 0.22 * moveBlend;
  const rightAnkleX = Math.sin(state.walkPhase + Math.PI + 0.8) * 0.22 * moveBlend;

  // Idle stance angles (standing slightly wide like the photo)
  const idleHipZ = 0.08;

  // Kick overlay (right leg kicks forward!)
  let kickHipX = 0;
  let kickKneeX = 0;
  let kickTorsoLean = 0;
  let kickArmBalance = 0;
  if (state.kickTimer > 0) {
    const kProgress = 1 - state.kickTimer / 0.34; // 0 -> 1
    // Wind up (0..0.3), snap forward (0.3..0.65), settle (0.65..1.0)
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

  // Celebration overlay
  let celebFactor = 0;
  let celebJump = 0;
  if (state.celebrateTimer > 0) {
    celebFactor = Math.min(1, state.celebrateTimer * 2);
    celebJump = Math.abs(Math.sin(state.celebrateTimer * 10)) * 0.16 * celebFactor;
  }

  // Blend Legs (Idle <-> Walk <-> Kick)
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

  // Arms: Idle pose vs Walk swing vs Celebrate
  // Reference photo: Right arm bent at elbow with hand on hip; Left arm raised forward waving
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

  // Pelvis vertical bounce (2x stride frequency) + sway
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

  // Torso forward lean & counter-twist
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

  // Head look toward target (ball) + gentle idle tilt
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

  // Contact shadow shrinks subtly during jump
  const shadowScale = THREE.MathUtils.clamp(1 - celebJump * 1.8, 0.72, 1);
  rig.contactShadow.scale.setScalar(shadowScale);
}
