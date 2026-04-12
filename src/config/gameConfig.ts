import type { PhysicsConfig, TableConfig } from "../types";

export const BALL_RADIUS = 13;
export const BALL_MASS = 1;

export const createTableConfig = (width: number, height: number): TableConfig => ({
  width,
  height,
  cushionThickness: 56,
  left: 92,
  right: width - 92,
  top: 84,
  bottom: height - 84
});

export const physicsConfig: PhysicsConfig = {
  frictionCoefficient: 0.18,
  gravityEquivalent: 980,
  ballRestitution: 0.96,
  cushionRestitution: 0.9,
  stopSpeedEpsilon: 4,
  maxShotPower: 1200,
  shotPowerScale: 5.2,
  fixedTimeStepMs: 1000 / 120,
  maxFrameStepMs: 33.333
};
