import type { BallState, PhysicsConfig, TableConfig } from "../types";

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const magnitude = (x: number, y: number): number => Math.hypot(x, y);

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

  if (nextSpeed <= config.stopSpeedEpsilon) {
    ball.vx = 0;
    ball.vy = 0;
    return;
  }

  const scale = nextSpeed / speed;
  ball.vx *= scale;
  ball.vy *= scale;
};

const resolveWallCollision = (ball: BallState, table: TableConfig, config: PhysicsConfig): void => {
  if (!ball.active) {
    return;
  }

  if (ball.x - ball.radius < table.left) {
    ball.x = table.left + ball.radius;
    ball.vx = Math.abs(ball.vx) * config.cushionRestitution;
  } else if (ball.x + ball.radius > table.right) {
    ball.x = table.right - ball.radius;
    ball.vx = -Math.abs(ball.vx) * config.cushionRestitution;
  }

  if (ball.y - ball.radius < table.top) {
    ball.y = table.top + ball.radius;
    ball.vy = Math.abs(ball.vy) * config.cushionRestitution;
  } else if (ball.y + ball.radius > table.bottom) {
    ball.y = table.bottom - ball.radius;
    ball.vy = -Math.abs(ball.vy) * config.cushionRestitution;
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
    ball.x += ball.vx * safeDt;
    ball.y += ball.vy * safeDt;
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
  }
};

export const hasMovingBalls = (balls: BallState[], speedThreshold = 0.1): boolean =>
  balls.some((ball) => ball.active && magnitude(ball.vx, ball.vy) > speedThreshold);
