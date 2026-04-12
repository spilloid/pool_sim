import { getTablePockets } from "../config/gameConfig";
import type { BallState, PhysicsConfig, TableConfig } from "../types";

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const magnitude = (x: number, y: number): number => Math.hypot(x, y);
const moveToward = (value: number, target: number, maxDelta: number): number => {
  if (value < target) {
    return Math.min(target, value + maxDelta);
  }
  return Math.max(target, value - maxDelta);
};

const isWithinPocketMouth = (ball: BallState, table: TableConfig): { left: boolean; right: boolean; top: boolean; bottom: boolean } => {
  const [topLeft, topMiddle, topRight, bottomLeft, bottomMiddle, bottomRight] = getTablePockets(table);
  // Wider mouth so balls near a pocket corner/side can pass through the cushion cleanly.
  const cornerMouthRadius = table.pocketRadius * 1.45;
  const sideMouthHalfWidth = table.pocketRadius * 1.2;
  const sideMouthDepth = table.pocketRadius * 1.3;

  const nearTopLeft = Math.hypot(ball.x - topLeft.x, ball.y - topLeft.y) <= cornerMouthRadius;
  const nearTopRight = Math.hypot(ball.x - topRight.x, ball.y - topRight.y) <= cornerMouthRadius;
  const nearBottomLeft = Math.hypot(ball.x - bottomLeft.x, ball.y - bottomLeft.y) <= cornerMouthRadius;
  const nearBottomRight = Math.hypot(ball.x - bottomRight.x, ball.y - bottomRight.y) <= cornerMouthRadius;
  const nearTopMiddle =
    Math.abs(ball.x - topMiddle.x) <= sideMouthHalfWidth &&
    Math.abs(ball.y - topMiddle.y) <= sideMouthDepth;
  const nearBottomMiddle =
    Math.abs(ball.x - bottomMiddle.x) <= sideMouthHalfWidth &&
    Math.abs(ball.y - bottomMiddle.y) <= sideMouthDepth;

  return {
    left: nearTopLeft || nearBottomLeft,
    right: nearTopRight || nearBottomRight,
    top: nearTopLeft || nearTopMiddle || nearTopRight,
    bottom: nearBottomLeft || nearBottomMiddle || nearBottomRight
  };
};

const applyPocketGravity = (ball: BallState, table: TableConfig, dtSec: number): void => {
  if (!ball.active) {
    return;
  }

  const pockets = getTablePockets(table);
  // Wider influence so balls feel the pull earlier; stronger acceleration so
  // a ball that visually overlaps the pocket hole reliably falls in.
  const influenceRadius = table.pocketRadius * 2.8 + ball.radius * 2.4;
  let strongestPull = 0;
  let pullX = 0;
  let pullY = 0;

  for (const pocket of pockets) {
    const dx = pocket.x - ball.x;
    const dy = pocket.y - ball.y;
    const distance = magnitude(dx, dy);
    if (distance > influenceRadius || distance === 0) {
      continue;
    }

    const closeness = 1 - distance / influenceRadius;
    const pullStrength = closeness * closeness;
    if (pullStrength <= strongestPull) {
      continue;
    }

    strongestPull = pullStrength;
    pullX = dx / distance;
    pullY = dy / distance;
  }

  if (strongestPull === 0) {
    return;
  }

  const acceleration = 1400 * strongestPull;
  ball.vx += pullX * acceleration * dtSec;
  ball.vy += pullY * acceleration * dtSec;
};

const applyFriction = (ball: BallState, dtSec: number, config: PhysicsConfig): void => {
  if (!ball.active) {
    return;
  }

  const speed = magnitude(ball.vx, ball.vy);
  if (speed === 0) {
    return;
  }

  const deceleration = config.frictionCoefficient * config.gravityEquivalent;
  const nextSpeed = Math.max(0, speed - deceleration * dtSec);
  const targetSpin = nextSpeed * config.rollingSpinFactor;
  ball.spin = moveToward(ball.spin, targetSpin, config.spinDecay * dtSec * Math.max(1, speed * 0.08));
  ball.rotation += ball.spin * dtSec;

  if (nextSpeed <= config.stopSpeedEpsilon) {
    ball.vx = 0;
    ball.vy = 0;
    ball.spin = moveToward(ball.spin, 0, config.spinDecay * dtSec * 2.4);
    return;
  }

  const scale = nextSpeed / speed;
  ball.vx *= scale;
  ball.vy *= scale;
};

const sinkBall = (ball: BallState): void => {
  ball.active = false;
  ball.vx = 0;
  ball.vy = 0;
  ball.spin = 0;
};

const shouldCaptureInPocket = (ball: BallState, table: TableConfig): boolean => {
  const pockets = getTablePockets(table);
  // How far inside the capture zone triggers an unconditional sink.
  const guaranteedDepth = ball.radius * table.pocketAutoSinkMargin;

  for (const pocket of pockets) {
    const dx = pocket.x - ball.x;
    const dy = pocket.y - ball.y;
    const distance = magnitude(dx, dy);

    if (distance > table.pocketCaptureRadius) {
      continue;
    }

    // Deep inside the pocket hole — always sink regardless of speed.
    if (distance <= table.pocketCaptureRadius - guaranteedDepth) {
      return true;
    }

    // Near the pocket rim — sink if moving slowly enough or heading inward.
    const speed = magnitude(ball.vx, ball.vy);
    const rimSpeedLimit = Math.max(200, table.pocketCaptureRadius * 60);
    if (speed <= rimSpeedLimit) {
      return true;
    }

    const inwardSpeed = ((ball.vx * dx) + (ball.vy * dy)) / Math.max(distance, 0.0001);
    if (inwardSpeed > speed * 0.25) {
      return true;
    }
  }

  return false;
};

const resolveWallCollision = (ball: BallState, table: TableConfig, config: PhysicsConfig): void => {
  if (!ball.active) {
    return;
  }

  const pocketMouth = isWithinPocketMouth(ball, table);

  if (ball.x - ball.radius < table.left && !pocketMouth.left) {
    ball.x = table.left + ball.radius;
    ball.vx = Math.abs(ball.vx) * config.cushionRestitution;
    ball.vy += ball.spin * config.cushionSpinInfluence;
    ball.spin *= 0.72;
  } else if (ball.x + ball.radius > table.right && !pocketMouth.right) {
    ball.x = table.right - ball.radius;
    ball.vx = -Math.abs(ball.vx) * config.cushionRestitution;
    ball.vy -= ball.spin * config.cushionSpinInfluence;
    ball.spin *= 0.72;
  }

  if (ball.y - ball.radius < table.top && !pocketMouth.top) {
    ball.y = table.top + ball.radius;
    ball.vy = Math.abs(ball.vy) * config.cushionRestitution;
    ball.vx -= ball.spin * config.cushionSpinInfluence;
    ball.spin *= 0.72;
  } else if (ball.y + ball.radius > table.bottom && !pocketMouth.bottom) {
    ball.y = table.bottom - ball.radius;
    ball.vy = -Math.abs(ball.vy) * config.cushionRestitution;
    ball.vx += ball.spin * config.cushionSpinInfluence;
    ball.spin *= 0.72;
  }
};

const resolveBallCollision = (a: BallState, b: BallState, config: PhysicsConfig): void => {
  if (!a.active || !b.active) {
    return;
  }

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = magnitude(dx, dy);
  const minDistance = a.radius + b.radius;

  if (distance >= minDistance) {
    return;
  }

  const safeDistance = distance || 0.0001;
  const nx = dx / safeDistance;
  const ny = dy / safeDistance;
  const overlap = minDistance - safeDistance;
  const totalMass = a.mass + b.mass;

  a.x -= (overlap * nx * (b.mass / totalMass));
  a.y -= (overlap * ny * (b.mass / totalMass));
  b.x += (overlap * nx * (a.mass / totalMass));
  b.y += (overlap * ny * (a.mass / totalMass));

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const relativeNormalVelocity = rvx * nx + rvy * ny;

  if (relativeNormalVelocity >= 0) {
    return;
  }

  const impulse = (-(1 + config.ballRestitution) * relativeNormalVelocity) / ((1 / a.mass) + (1 / b.mass));
  const impulseX = impulse * nx;
  const impulseY = impulse * ny;

  a.vx -= impulseX / a.mass;
  a.vy -= impulseY / a.mass;
  b.vx += impulseX / b.mass;
  b.vy += impulseY / b.mass;

  const tx = -ny;
  const ty = nx;
  const relativeTangentVelocity = rvx * tx + rvy * ty;
  const spinDelta = relativeTangentVelocity * config.collisionSpinTransfer;
  a.spin -= spinDelta;
  b.spin += spinDelta;
};

export const stepPoolPhysics = (
  balls: BallState[],
  table: TableConfig,
  config: PhysicsConfig,
  dtSec: number
): void => {
  const safeDt = clamp(dtSec, 0, config.maxFrameStepMs / 1000);

  for (const ball of balls) {
    applyFriction(ball, safeDt, config);
    applyPocketGravity(ball, table, safeDt);
    ball.x += ball.vx * safeDt;
    ball.y += ball.vy * safeDt;

    if (shouldCaptureInPocket(ball, table)) {
      sinkBall(ball);
      continue;
    }

    resolveWallCollision(ball, table, config);
  }

  for (let i = 0; i < balls.length; i += 1) {
    for (let j = i + 1; j < balls.length; j += 1) {
      resolveBallCollision(balls[i], balls[j], config);
    }
  }

  for (const ball of balls) {
    if (magnitude(ball.vx, ball.vy) <= config.stopSpeedEpsilon) {
      ball.vx = 0;
      ball.vy = 0;
    }
    if (Math.abs(ball.spin) <= 0.01) {
      ball.spin = 0;
    }
  }
};

export const hasMovingBalls = (balls: BallState[], speedThreshold = 0.1): boolean =>
  balls.some((ball) => ball.active && magnitude(ball.vx, ball.vy) > speedThreshold);
