import type { PhysicsConfig, Pocket, TableConfig } from "../types";

export const BALL_RADIUS = 13;
export const BALL_MASS = 1;
export const POCKET_RADIUS = 29;
// Capture radius matches visual pocket size so a ball clearly overlapping the hole will sink.
export const POCKET_CAPTURE_RADIUS = 26;
export const POCKET_AUTO_SINK_MARGIN = 0.5;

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
  // Standard billiards: corner pockets sit right at the cushion corner junction,
  // side pockets sit at the cushion face midpoint. Small inset keeps centers
  // just inside the rail so the hole graphic straddles the cushion edge naturally.
  const cornerInset = table.pocketRadius * 0.28;
  const sideInset = table.pocketRadius * 0.28;

  return [
    { x: table.left - cornerInset, y: table.top - cornerInset },
    { x: middleX, y: table.top - sideInset },
    { x: table.right + cornerInset, y: table.top - cornerInset },
    { x: table.left - cornerInset, y: table.bottom + cornerInset },
    { x: middleX, y: table.bottom + sideInset },
    { x: table.right + cornerInset, y: table.bottom + cornerInset }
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
