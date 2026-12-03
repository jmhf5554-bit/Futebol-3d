import * as THREE from 'three';
import type { BallType } from '../types/scene';
import {
  COURT_LENGTH,
  COURT_WIDTH,
  GOAL_DEPTH,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  createBasketballTexture,
  createSoccerBallTexture,
} from './textures';

export const BALL_RADIUS = 0.22;

export interface BallAssembly {
  group: THREE.Group;
  sphereMesh: THREE.Mesh;
  contactShadow: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  setBallType: (type: BallType) => void;
  dispose: () => void;
}

export interface BallPhysicsCallbacks {
  onBounce?: (speedY: number) => void;
  onGoal?: (side: 'north' | 'south') => void;
}

const _rollAxis = new THREE.Vector3();
const _rotQuat = new THREE.Quaternion();

export function buildBallAssembly(
  maxAnisotropy: number,
  contactShadowTex: THREE.Texture,
  initialType: BallType = 'soccer',
): BallAssembly {
  const group = new THREE.Group();

  let soccerTex = createSoccerBallTexture(maxAnisotropy);
  let basketTex = createBasketballTexture(maxAnisotropy);

  const sphereGeo = new THREE.SphereGeometry(BALL_RADIUS, 32, 24);
  const ballMat = new THREE.MeshStandardMaterial({
    map: initialType === 'soccer' ? soccerTex : basketTex,
    roughness: initialType === 'soccer' ? 0.42 : 0.65,
    metalness: 0.04,
  });

  const sphereMesh = new THREE.Mesh(sphereGeo, ballMat);
  sphereMesh.castShadow = true;
  sphereMesh.receiveShadow = true;
  group.add(sphereMesh);

  // Separate grounded contact shadow beneath the ball
  const shadowGeo = new THREE.PlaneGeometry(0.65, 0.65);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.005;
  group.add(contactShadow);

  const position = new THREE.Vector3(0, BALL_RADIUS, 1.4);
  const velocity = new THREE.Vector3(0, 0, 0);

  sphereMesh.position.copy(position);
  contactShadow.position.set(position.x, 0.005, position.z);

  const setBallType = (type: BallType) => {
    ballMat.map = type === 'soccer' ? soccerTex : basketTex;
    ballMat.roughness = type === 'soccer' ? 0.42 : 0.65;
    ballMat.needsUpdate = true;
  };

  return {
    group,
    sphereMesh,
    contactShadow,
    position,
    velocity,
    setBallType,
    dispose: () => {
      sphereGeo.dispose();
      ballMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      soccerTex.dispose();
      basketTex.dispose();
    },
  };
}

export function updateBallPhysics(
  ball: BallAssembly,
  dt: number,
  callbacks: BallPhysicsCallbacks,
) {
  const gravity = -18.5;
  ball.velocity.y += gravity * dt;

  // Integrate position
  ball.position.addScaledVector(ball.velocity, dt);

  // Ground bounce & friction
  if (ball.position.y <= BALL_RADIUS) {
    ball.position.y = BALL_RADIUS;
    if (ball.velocity.y < -1.1) {
      callbacks.onBounce?.(ball.velocity.y);
      ball.velocity.y = -ball.velocity.y * 0.66;
    } else {
      ball.velocity.y = 0;
    }
    // Court surface rolling resistance
    const groundDamping = Math.exp(-1.9 * dt);
    ball.velocity.x *= groundDamping;
    ball.velocity.z *= groundDamping;
  } else {
    // Air drag
    const airDamping = Math.exp(-0.28 * dt);
    ball.velocity.x *= airDamping;
    ball.velocity.z *= airDamping;
  }

  // Clamp very small speeds to 0
  if (Math.hypot(ball.velocity.x, ball.velocity.z) < 0.025 && ball.position.y <= BALL_RADIUS + 0.01) {
    ball.velocity.x = 0;
    ball.velocity.z = 0;
  }

  // Goal detection & Court perimeter collisions
  const goalLineZ = COURT_LENGTH * 0.44;
  const halfGoalW = GOAL_WIDTH / 2 - BALL_RADIUS * 0.4;
  const maxSideX = COURT_WIDTH / 2 + 0.25;
  const maxEndZ = COURT_LENGTH / 2 + 0.25;

  // Check if ball entered either goal mouth
  const inGoalMouthX = Math.abs(ball.position.x) < halfGoalW && ball.position.y < GOAL_HEIGHT - BALL_RADIUS;
  if (inGoalMouthX && ball.position.z < -goalLineZ - BALL_RADIUS * 0.6 && ball.position.z > -goalLineZ - GOAL_DEPTH) {
    // Inside North goal!
    if (ball.position.z < -goalLineZ - GOAL_DEPTH + BALL_RADIUS) {
      ball.position.z = -goalLineZ - GOAL_DEPTH + BALL_RADIUS;
      ball.velocity.z = Math.abs(ball.velocity.z) * 0.25;
    }
    if (Math.abs(ball.velocity.z) > 0.35 || ball.position.z < -goalLineZ - 0.3) {
      callbacks.onGoal?.('north');
    }
  } else if (
    inGoalMouthX &&
    ball.position.z > goalLineZ + BALL_RADIUS * 0.6 &&
    ball.position.z < goalLineZ + GOAL_DEPTH
  ) {
    // Inside South goal!
    if (ball.position.z > goalLineZ + GOAL_DEPTH - BALL_RADIUS) {
      ball.position.z = goalLineZ + GOAL_DEPTH - BALL_RADIUS;
      ball.velocity.z = -Math.abs(ball.velocity.z) * 0.25;
    }
    if (Math.abs(ball.velocity.z) > 0.35 || ball.position.z > goalLineZ + 0.3) {
      callbacks.onGoal?.('south');
    }
  } else {
    // Outer fence/curb bounce
    if (ball.position.x > maxSideX) {
      ball.position.x = maxSideX;
      ball.velocity.x = -Math.abs(ball.velocity.x) * 0.72;
    } else if (ball.position.x < -maxSideX) {
      ball.position.x = -maxSideX;
      ball.velocity.x = Math.abs(ball.velocity.x) * 0.72;
    }

    if (ball.position.z > maxEndZ) {
      ball.position.z = maxEndZ;
      ball.velocity.z = -Math.abs(ball.velocity.z) * 0.72;
    } else if (ball.position.z < -maxEndZ) {
      ball.position.z = -maxEndZ;
      ball.velocity.z = Math.abs(ball.velocity.z) * 0.72;
    }
  }

  // Apply realistic rolling rotation from horizontal velocity
  const speedXZ = Math.hypot(ball.velocity.x, ball.velocity.z);
  if (speedXZ > 0.005) {
    _rollAxis.set(ball.velocity.z, 0, -ball.velocity.x).normalize();
    const angle = (speedXZ * dt) / BALL_RADIUS;
    _rotQuat.setFromAxisAngle(_rollAxis, angle);
    ball.sphereMesh.quaternion.premultiply(_rotQuat);
  }

  // Sync mesh & shadow transforms
  ball.sphereMesh.position.copy(ball.position);
  ball.contactShadow.position.set(ball.position.x, 0.005, ball.position.z);
  const heightRatio = THREE.MathUtils.clamp((ball.position.y - BALL_RADIUS) / 2.2, 0, 1);
  const shadowScale = THREE.MathUtils.lerp(1.0, 0.45, heightRatio);
  ball.contactShadow.scale.setScalar(shadowScale);
  (ball.contactShadow.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.lerp(0.5, 0.14, heightRatio);
}
