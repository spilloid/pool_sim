import type { PhysicsConfig, Pocket, TableConfig } from "../types";

export const BALL_RADIUS = 13;
export const BALL_MASS = 1;
export const POCKET_RADIUS = 29;
export const POCKET_CAPTURE_RADIUS = 18;
export const POCKET_AUTO_SINK_MARGIN = 0.25;

export const createTableConfig = (width: number, height: number): TableConfig => ({
  width,
  height,
  cushionThickness: 56,
  left: 92,
  right: width - 92,
  top: 84,
  bottom: height - 84,
  pocketRadius: POCKET_RADIUS,
  pocketCaptureRadius: POCKET_CAPTURE_RADIUS,
  pocketAutoSinkMargin: POCKET_AUTO_SINK_MARGIN
});

export const getTablePockets = (table: TableConfig): Pocket[] => {
  const middleX = (table.left + table.right) / 2;

  return [
    { x: table.left, y: table.top },
    { x: middleX, y: table.top },
    { x: table.right, y: table.top },
    { x: table.left, y: table.bottom },
    { x: middleX, y: table.bottom },
    { x: table.right, y: table.bottom }
  ];
};

export const physicsConfig: PhysicsConfig = {
  frictionCoefficient: 0.18,
  gravityEquivalent: 980,
  ballRestitution: 0.96,
  cushionRestitution: 0.9,
  rollingSpinFactor: 0.065,
  spinDecay: 7.5,
  cushionSpinInfluence: 0.22,
  collisionSpinTransfer: 0.012,
  stopSpeedEpsilon: 4,
  maxShotPower: 1200,
  shotPowerScale: 5.2,
  fixedTimeStepMs: 1000 / 120,
  maxFrameStepMs: 33.333
};
