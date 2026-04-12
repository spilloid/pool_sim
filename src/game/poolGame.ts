import { BALL_MASS, BALL_RADIUS } from "../config/gameConfig";
import type { BallState, GameSnapshot, PhysicsConfig, ShotInput, TableConfig, Vector2Like } from "../types";
import { hasMovingBalls } from "../physics/poolPhysics";

const OBJECT_BALLS = [
  { number: 1, color: 0xf4d03f, suit: "solid" },
  { number: 2, color: 0x2e86de, suit: "solid" },
  { number: 3, color: 0xe74c3c, suit: "solid" },
  { number: 4, color: 0x8e44ad, suit: "solid" },
  { number: 5, color: 0xe67e22, suit: "solid" },
  { number: 6, color: 0x16a085, suit: "solid" },
  { number: 7, color: 0x8c6239, suit: "solid" },
  { number: 8, color: 0x202124, suit: "eight" },
  { number: 9, color: 0xf4d03f, suit: "stripe" },
  { number: 10, color: 0x2e86de, suit: "stripe" },
  { number: 11, color: 0xe74c3c, suit: "stripe" },
  { number: 12, color: 0x8e44ad, suit: "stripe" },
  { number: 13, color: 0xe67e22, suit: "stripe" },
  { number: 14, color: 0x16a085, suit: "stripe" },
  { number: 15, color: 0x8c6239, suit: "stripe" }
] as const;

const rackBallCount = 5;

const cloneBall = (ball: BallState): BallState => ({ ...ball });

export const createInitialBalls = (table: TableConfig): BallState[] => {
  const centerY = (table.top + table.bottom) / 2;
  const cueX = table.left + (table.right - table.left) * 0.25;
  const rackStartX = table.left + (table.right - table.left) * 0.72;

  const balls: BallState[] = [
    {
      id: 1,
      x: cueX,
      y: centerY,
      vx: 0,
      vy: 0,
      spin: 0,
      rotation: 0,
      radius: BALL_RADIUS,
      mass: BALL_MASS,
      color: 0xffffff,
      label: "cue",
      number: 0,
      suit: "cue",
      active: true,
      isCue: true
    }
  ];

  let id = 2;
  let objectBallIndex = 0;

  for (let row = 0; row < rackBallCount; row += 1) {
    for (let column = 0; column <= row; column += 1) {
      const template = OBJECT_BALLS[objectBallIndex];
      balls.push({
        id,
        x: rackStartX + row * BALL_RADIUS * 1.85,
        y: centerY - row * BALL_RADIUS + column * BALL_RADIUS * 2,
        vx: 0,
        vy: 0,
        spin: 0,
        rotation: 0,
        radius: BALL_RADIUS,
        mass: BALL_MASS,
        color: template.color,
        label: `object-${template.number}`,
        number: template.number,
        suit: template.suit,
        active: true,
        isCue: false
      });
      id += 1;
      objectBallIndex += 1;
    }
  }

  return balls;
};

export const createInitialSnapshot = (
  table: TableConfig,
  physics: PhysicsConfig
): GameSnapshot => ({
  table,
  physics,
  balls: createInitialBalls(table)
});

export const resetSnapshot = (snapshot: GameSnapshot): GameSnapshot => ({
  ...snapshot,
  balls: createInitialBalls(snapshot.table)
});

export const canTakeShot = (snapshot: GameSnapshot): boolean =>
  !!findCueBall(snapshot.balls) && !hasMovingBalls(snapshot.balls, snapshot.physics.stopSpeedEpsilon);

export const findCueBall = (balls: BallState[]): BallState | undefined =>
  balls.find((ball) => ball.isCue && ball.active);

export const getCueBall = (balls: BallState[]): BallState => {
  const cueBall = findCueBall(balls);
  if (!cueBall) {
    throw new Error("Cue ball not found.");
  }
  return cueBall;
};

const subtract = (a: Vector2Like, b: Vector2Like): Vector2Like => ({ x: a.x - b.x, y: a.y - b.y });

export const applyShotInput = (snapshot: GameSnapshot, shot: ShotInput): boolean => {
  if (!canTakeShot(snapshot)) {
    return false;
  }

  const cueBall = findCueBall(snapshot.balls);
  if (!cueBall) {
    return false;
  }
  const drag = subtract(shot.start, shot.end);
  const dragDistance = Math.hypot(drag.x, drag.y);

  if (dragDistance < 3) {
    return false;
  }

  const directionX = drag.x / dragDistance;
  const directionY = drag.y / dragDistance;
  const power = Math.min(snapshot.physics.maxShotPower, dragDistance * snapshot.physics.shotPowerScale);

  cueBall.vx = directionX * power;
  cueBall.vy = directionY * power;
  cueBall.spin = power * snapshot.physics.rollingSpinFactor;
  return true;
};

export const cloneBalls = (balls: BallState[]): BallState[] => balls.map(cloneBall);
