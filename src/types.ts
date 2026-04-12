export interface Vector2Like {
  x: number;
  y: number;
}

export interface BallState {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  color: number;
  label: string;
  active: boolean;
  isCue: boolean;
}

export interface ShotInput {
  start: Vector2Like;
  end: Vector2Like;
}

export interface TableConfig {
  width: number;
  height: number;
  cushionThickness: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface PhysicsConfig {
  frictionCoefficient: number;
  gravityEquivalent: number;
  ballRestitution: number;
  cushionRestitution: number;
  stopSpeedEpsilon: number;
  maxShotPower: number;
  shotPowerScale: number;
  fixedTimeStepMs: number;
  maxFrameStepMs: number;
}

export interface GameSnapshot {
  table: TableConfig;
  physics: PhysicsConfig;
  balls: BallState[];
}
