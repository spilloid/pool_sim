import { describe, expect, it } from "vitest";
import { physicsConfig } from "../config/gameConfig";
import { createAiShotPlan, createInitialSnapshot, createMatchState, ensureCueBallReady, resolveTurn } from "./poolGame";
import type { BallState, GameSnapshot, MatchState, TableConfig } from "../types";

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

const cloneBalls = (balls: BallState[]): BallState[] => balls.map((ball) => ({ ...ball }));

const deactivate = (snapshot: GameSnapshot, ids: number[]): GameSnapshot => ({
  ...snapshot,
  balls: snapshot.balls.map((ball) =>
    ids.includes(ball.id)
      ? { ...ball, active: false, vx: 0, vy: 0, spin: 0 }
      : { ...ball }
  )
});

describe("pool match rules", () => {
  it("assigns suits from the first pocketed object ball and keeps the turn", () => {
    const base = createInitialSnapshot(table, physicsConfig);
    const before = cloneBalls(base.balls);
    const after = deactivate(base, [2]);

    const resolved = resolveTurn(createMatchState("player"), before, after.balls);

    expect(resolved.match.playerSuit).toBe("solid");
    expect(resolved.match.aiSuit).toBe("stripe");
    expect(resolved.match.currentTurn).toBe("player");
    expect(resolved.match.playerScore).toBe(1);
  });

  it("passes the turn after failing to pocket the active suit", () => {
    const base = createInitialSnapshot(table, physicsConfig);
    const match: MatchState = {
      ...createMatchState("player"),
      playerSuit: "solid",
      aiSuit: "stripe"
    };

    const resolved = resolveTurn(match, cloneBalls(base.balls), cloneBalls(base.balls));

    expect(resolved.match.currentTurn).toBe("ai");
    expect(resolved.match.turnNumber).toBe(2);
  });

  it("awards an early eight ball pocket to the opponent", () => {
    const base = createInitialSnapshot(table, physicsConfig);
    const match: MatchState = {
      ...createMatchState("player"),
      playerSuit: "solid",
      aiSuit: "stripe"
    };
    const after = deactivate(base, [9]);

    const resolved = resolveTurn(match, cloneBalls(base.balls), after.balls);

    expect(resolved.match.gameOver).toBe(true);
    expect(resolved.match.winner).toBe("ai");
  });

  it("respots the cue ball for the next shooter after a scratch", () => {
    const base = createInitialSnapshot(table, physicsConfig);
    base.balls[0].active = false;

    const respotted = ensureCueBallReady(base);
    const cueBall = respotted.balls.find((ball) => ball.isCue);

    expect(cueBall?.active).toBe(true);
    expect(cueBall?.x).toBeCloseTo(table.left + (table.right - table.left) * 0.25);
  });
});

describe("ai shot planning", () => {
  it("targets a legal suit when the 50/50 roll favors correct progress", () => {
    const base = createInitialSnapshot(table, physicsConfig);
    const match: MatchState = {
      ...createMatchState("ai"),
      playerSuit: "solid",
      aiSuit: "stripe"
    };

    const plan = createAiShotPlan(base, match, () => 0.2);
    const target = base.balls.find((ball) => ball.id === plan.targetBallId);

    expect(plan.shouldMakeProgress).toBe(true);
    expect(target?.suit).toBe("stripe");
    expect(plan.targetPocket).not.toBeNull();
    expect(plan.shot).not.toBeNull();
  });

  it("can choose an incorrect target when the roll misses", () => {
    const base = createInitialSnapshot(table, physicsConfig);
    const match: MatchState = {
      ...createMatchState("ai"),
      playerSuit: "solid",
      aiSuit: "stripe"
    };

    const plan = createAiShotPlan(base, match, () => 0.8);
    const target = base.balls.find((ball) => ball.id === plan.targetBallId);

    expect(plan.shouldMakeProgress).toBe(false);
    expect(target?.suit).toBe("solid");
  });

  it("still returns a believable physical shot instead of relying on post-shot assistance", () => {
    const base = createInitialSnapshot(table, physicsConfig);
    const match: MatchState = {
      ...createMatchState("ai"),
      playerSuit: "solid",
      aiSuit: "stripe"
    };

    const plan = createAiShotPlan(base, match, () => 0.2);

    expect(plan.shot?.start.x).toBeCloseTo(base.balls[0].x);
    expect(plan.shot?.start.y).toBeCloseTo(base.balls[0].y);
    expect(plan.shot?.end.x).not.toBeCloseTo(plan.shot?.start.x ?? 0);
    expect(plan.shot?.end.y).not.toBeUndefined();
  });
});
