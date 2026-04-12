export interface Vector2Like {
  x: number;
  y: number;
}

export type BallSuit = "cue" | "solid" | "stripe" | "eight";

export interface Pocket {
  x: number;
  y: number;
}

export interface BallState {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  rotation: number;
  radius: number;
  mass: number;
  color: number;
  label: string;
  number: number;
  suit: BallSuit;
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
  pocketRadius: number;
  pocketCaptureRadius: number;
  pocketAutoSinkMargin: number;
}

export interface PhysicsConfig {
  frictionCoefficient: number;
  gravityEquivalent: number;
  ballRestitution: number;
  cushionRestitution: number;
  rollingSpinFactor: number;
  spinDecay: number;
  cushionSpinInfluence: number;
  collisionSpinTransfer: number;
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
