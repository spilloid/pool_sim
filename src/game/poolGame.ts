import { BALL_MASS, BALL_RADIUS } from "../config/gameConfig";
import type { BallState, GameSnapshot, PhysicsConfig, ShotInput, TableConfig, Vector2Like } from "../types";
import { hasMovingBalls } from "../physics/poolPhysics";

const OBJECT_COLORS = [
  0xf4d03f,
  0x2e86de,
  0xe67e22,
  0x8e44ad,
  0xd35400,
  0x16a085,
  0x8c6239,
  0x2c3e50
];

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
      radius: BALL_RADIUS,
      mass: BALL_MASS,
      color: 0xffffff,
      label: "cue",
      active: true,
      isCue: true
    }
  ];

  let id = 2;
  let colorIndex = 0;

  for (let row = 0; row < rackBallCount; row += 1) {
    for (let column = 0; column <= row; column += 1) {
      balls.push({
        id,
        x: rackStartX + row * BALL_RADIUS * 1.85,
        y: centerY - row * BALL_RADIUS + column * BALL_RADIUS * 2,
        vx: 0,
        vy: 0,
        radius: BALL_RADIUS,
        mass: BALL_MASS,
        color: OBJECT_COLORS[colorIndex % OBJECT_COLORS.length],
        label: `object-${id - 1}`,
        active: true,
        isCue: false
      });
      id += 1;
      colorIndex += 1;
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

export const canTakeShot = (snapshot: GameSnapshot): boolean => !hasMovingBalls(snapshot.balls, snapshot.physics.stopSpeedEpsilon);

export const getCueBall = (balls: BallState[]): BallState => {
  const cueBall = balls.find((ball) => ball.isCue && ball.active);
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

  const cueBall = getCueBall(snapshot.balls);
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
  return true;
};

export const cloneBalls = (balls: BallState[]): BallState[] => balls.map(cloneBall);
