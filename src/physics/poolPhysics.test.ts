import { describe, expect, it } from "vitest";
import { getTablePockets, physicsConfig } from "../config/gameConfig";
import { applyShotInput, canTakeShot, createInitialSnapshot, resetSnapshot } from "../game/poolGame";
import { hasMovingBalls, stepPoolPhysics } from "./poolPhysics";
import type { BallState, GameSnapshot, ShotInput, TableConfig } from "../types";

const TEST_BALL_RADIUS = 13;

const table: TableConfig = {
  width: 900,
  height: 500,
  cushionThickness: 56,
  left: 80,
  right: 820,
  top: 80,
  bottom: 420,
  pocketRadius: 28,
  pocketCaptureRadius: 20,
  pocketAutoSinkMargin: 0.25
};

const makeBall = (overrides: Partial<BallState> = {}): BallState => ({
  id: 1,
  x: 200,
  y: 200,
  vx: 0,
  vy: 0,
  spin: 0,
  rotation: 0,
  radius: TEST_BALL_RADIUS,
  mass: 1,
  color: 0xffffff,
  label: "ball",
  number: 1,
  suit: "solid",
  active: true,
  isCue: false,
  ...overrides
});

const makeSnapshot = (): GameSnapshot => createInitialSnapshot(table, physicsConfig);

describe("poolPhysics", () => {
  it("reduces speed with friction until resting", () => {
    const ball = makeBall({ vx: 100, vy: 0 });
    stepPoolPhysics([ball], table, physicsConfig, 0.1);
    expect(ball.vx).toBeLessThan(100);
    expect(ball.vx).toBeGreaterThan(0);

    for (let index = 0; index < 100; index += 1) {
      stepPoolPhysics([ball], table, physicsConfig, 0.1);
    }

    expect(ball.vx).toBe(0);
    expect(ball.vy).toBe(0);
  });

  it("transfers momentum in a head-on collision", () => {
    const a = makeBall({ id: 1, x: 200, y: 200, vx: 150, vy: 0 });
    const b = makeBall({ id: 2, x: 225, y: 200, vx: 0, vy: 0 });

    stepPoolPhysics([a, b], table, physicsConfig, 0.016);

    expect(a.vx).toBeLessThan(150);
    expect(b.vx).toBeGreaterThan(0);
  });

  it("changes both velocity vectors in a glancing collision without leaving overlap", () => {
    const a = makeBall({ id: 1, x: 200, y: 200, vx: 120, vy: 20 });
    const b = makeBall({ id: 2, x: 223, y: 210, vx: 0, vy: 0 });

    stepPoolPhysics([a, b], table, physicsConfig, 0.016);

    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    expect(distance).toBeGreaterThanOrEqual(a.radius + b.radius - 0.001);
    expect(a.vy).not.toBe(20);
    expect(b.vx !== 0 || b.vy !== 0).toBe(true);
  });

  it("bounces off the wall with cushion restitution", () => {
    const ball = makeBall({ x: table.right - 10, y: 220, vx: 160, vy: 0 });
    stepPoolPhysics([ball], table, physicsConfig, 0.016);

    expect(ball.vx).toBeLessThan(0);
    expect(Math.abs(ball.vx)).toBeLessThan(160);
  });

  it("builds rolling spin and advances the visual rotation while moving", () => {
    const ball = makeBall({ vx: 180, vy: 0, spin: 0, rotation: 0 });

    stepPoolPhysics([ball], table, physicsConfig, 0.016);

    expect(ball.spin).toBeGreaterThan(0);
    expect(ball.rotation).toBeGreaterThan(0);
  });

  it("lets spin influence the tangent rebound off a cushion", () => {
    const withoutSpin = makeBall({ x: table.right - 10, y: 220, vx: 160, vy: 0, spin: 0 });
    const withSpin = makeBall({ x: table.right - 10, y: 220, vx: 160, vy: 0, spin: 30 });

    stepPoolPhysics([withoutSpin], table, physicsConfig, 0.016);
    stepPoolPhysics([withSpin], table, physicsConfig, 0.016);

    expect(Math.abs(withSpin.vy)).toBeGreaterThan(Math.abs(withoutSpin.vy));
  });

  it("pulls a slow ball toward a nearby pocket mouth", () => {
    const topLeftPocket = getTablePockets(table)[0];
    const ball = makeBall({
      x: topLeftPocket.x + table.pocketRadius + 6,
      y: topLeftPocket.y + table.pocketRadius + 8,
      vx: 0,
      vy: 0
    });
    const beforeDistance = Math.hypot(ball.x - topLeftPocket.x, ball.y - topLeftPocket.y);

    stepPoolPhysics([ball], table, physicsConfig, 0.016);

    const afterDistance = Math.hypot(ball.x - topLeftPocket.x, ball.y - topLeftPocket.y);
    expect(afterDistance).toBeLessThan(beforeDistance);
  });

  it("shares some tangential contact into spin during a glancing collision", () => {
    const a = makeBall({ id: 1, x: 200, y: 200, vx: 130, vy: 18, spin: 0 });
    const b = makeBall({ id: 2, x: 223, y: 210, vx: 0, vy: 0, spin: 0 });

    stepPoolPhysics([a, b], table, physicsConfig, 0.016);

    expect(Math.abs(a.spin) + Math.abs(b.spin)).toBeGreaterThan(0);
  });

  it("pockets a ball once it crosses the capture threshold", () => {
    const topLeftPocket = getTablePockets(table)[0];
    const ball = makeBall({
      x: topLeftPocket.x + table.pocketCaptureRadius - 2,
      y: topLeftPocket.y,
      vx: -60,
      vy: 0
    });

    stepPoolPhysics([ball], table, physicsConfig, 0.016);

    expect(ball.active).toBe(false);
    expect(ball.vx).toBe(0);
    expect(ball.vy).toBe(0);
  });

  it("sinks a ball that rolls over a visible side-pocket mouth instead of bouncing off the rail", () => {
    const topMiddlePocket = getTablePockets(table)[1];
    const ball = makeBall({
      x: topMiddlePocket.x,
      y: table.top + 2,
      vx: 0,
      vy: -18
    });

    for (let index = 0; index < 18; index += 1) {
      stepPoolPhysics([ball], table, physicsConfig, 0.016);
      if (!ball.active) {
        break;
      }
    }

    expect(ball.active).toBe(false);
  });

  it("definitely sinks when it travels more than 0.25 radii past the threshold", () => {
    const topLeftPocket = getTablePockets(table)[0];
    const ball = makeBall({
      x: topLeftPocket.x + table.pocketCaptureRadius - ballRadiusMargin(table) - 1,
      y: topLeftPocket.y,
      vx: 0,
      vy: 0
    });

    stepPoolPhysics([ball], table, physicsConfig, 0.016);

    expect(ball.active).toBe(false);
  });
});

describe("poolGame helpers", () => {
  it("applies shot input and starts motion", () => {
    const snapshot = makeSnapshot();
    const cueBall = snapshot.balls.find((ball) => ball.isCue);
    expect(cueBall).toBeDefined();

    const shot: ShotInput = {
      start: { x: cueBall!.x, y: cueBall!.y },
      end: { x: cueBall!.x - 80, y: cueBall!.y }
    };

    const applied = applyShotInput(snapshot, shot);
    expect(applied).toBe(true);
    expect(hasMovingBalls(snapshot.balls, snapshot.physics.stopSpeedEpsilon)).toBe(true);
  });

  it("disables new shots while balls are moving", () => {
    const snapshot = makeSnapshot();
    snapshot.balls[0].vx = 100;
    snapshot.balls[0].vy = 0;

    expect(canTakeShot(snapshot)).toBe(false);

    const applied = applyShotInput(snapshot, {
      start: { x: snapshot.balls[0].x, y: snapshot.balls[0].y },
      end: { x: snapshot.balls[0].x - 50, y: snapshot.balls[0].y }
    });

    expect(applied).toBe(false);
  });

  it("resets balls to their starting layout", () => {
    const snapshot = makeSnapshot();
    snapshot.balls[0].x += 50;
    snapshot.balls[0].vx = 250;

    const reset = resetSnapshot(snapshot);
    expect(reset.balls[0].x).not.toBe(snapshot.balls[0].x);
    expect(reset.balls[0].vx).toBe(0);
    expect(reset.balls[0].vy).toBe(0);
    expect(reset.balls).toHaveLength(snapshot.balls.length);
  });

  it("ignores pocketed balls when checking whether the table is still moving", () => {
    const snapshot = makeSnapshot();
    snapshot.balls[0].active = false;
    snapshot.balls[0].vx = 200;

    expect(hasMovingBalls(snapshot.balls, snapshot.physics.stopSpeedEpsilon)).toBe(false);
  });
});

const ballRadiusMargin = (activeTable: TableConfig): number => activeTable.pocketAutoSinkMargin * TEST_BALL_RADIUS;
