import Phaser from "phaser";
import { createTableConfig, physicsConfig } from "../config/gameConfig";
import { applyShotInput, canTakeShot, createInitialSnapshot, resetSnapshot } from "../game/poolGame";
import { hasMovingBalls, stepPoolPhysics } from "../physics/poolPhysics";
import type { BallState, GameSnapshot, ShotInput } from "../types";

const BACKGROUND_COLOR = 0x120f0a;
const RAIL_COLOR = 0x5a341d;
const FELT_COLOR = 0x1a6d42;
const LINE_COLOR = 0xe7d3a1;
const HUD_COLOR = "#f6efdb";
const GUIDE_COLOR = 0xf7f4ea;

type BallView = {
  model: BallState;
  sprite: Phaser.GameObjects.Arc;
  shine: Phaser.GameObjects.Arc;
};

export class PoolScene extends Phaser.Scene {
  private snapshot!: GameSnapshot;
  private ballViews = new Map<number, BallView>();
  private cueGuide!: Phaser.GameObjects.Graphics;
  private hudText!: Phaser.GameObjects.Text;
  private accumulatedMs = 0;
  private aimStart: Phaser.Math.Vector2 | null = null;
  private aimCurrent = new Phaser.Math.Vector2();

  constructor() {
    super("PoolScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND_COLOR);

    this.snapshot = createInitialSnapshot(createTableConfig(this.scale.width, this.scale.height), physicsConfig);

    this.drawTable();
    this.createHud();
    this.cueGuide = this.add.graphics();
    this.rebuildBallViews();
    this.registerInput();
    this.registerResetShortcut();
  }

  update(_time: number, deltaMs: number): void {
    this.accumulatedMs += Math.min(deltaMs, this.snapshot.physics.maxFrameStepMs);
    const fixedStepMs = this.snapshot.physics.fixedTimeStepMs;

    while (this.accumulatedMs >= fixedStepMs) {
      stepPoolPhysics(this.snapshot.balls, this.snapshot.table, this.snapshot.physics, fixedStepMs / 1000);
      this.accumulatedMs -= fixedStepMs;
    }

    this.syncBallViews();
    this.renderAimGuide();
    this.updateHud();
  }

  private drawTable(): void {
    const table = this.snapshot.table;
    const graphics = this.add.graphics();

    graphics.fillStyle(RAIL_COLOR, 1);
    graphics.fillRoundedRect(32, 28, this.scale.width - 64, this.scale.height - 56, 30);

    graphics.fillStyle(FELT_COLOR, 1);
    graphics.fillRoundedRect(
      table.left,
      table.top,
      table.right - table.left,
      table.bottom - table.top,
      18
    );

    graphics.lineStyle(3, LINE_COLOR, 0.85);
    graphics.strokeRoundedRect(
      table.left,
      table.top,
      table.right - table.left,
      table.bottom - table.top,
      18
    );

    const headStringX = table.left + (table.right - table.left) * 0.25;
    graphics.lineStyle(2, LINE_COLOR, 0.45);
    graphics.lineBetween(headStringX, table.top + 8, headStringX, table.bottom - 8);
    graphics.strokeCircle(headStringX, (table.top + table.bottom) / 2, 36);
  }

  private createHud(): void {
    this.hudText = this.add.text(40, 24, "", {
      fontFamily: "Georgia, serif",
      fontSize: "18px",
      color: HUD_COLOR
    });

    this.add.text(this.scale.width - 240, 24, "R to reset rack", {
      fontFamily: "Georgia, serif",
      fontSize: "16px",
      color: HUD_COLOR
    });
  }

  private rebuildBallViews(): void {
    for (const view of this.ballViews.values()) {
      view.sprite.destroy();
      view.shine.destroy();
    }
    this.ballViews.clear();

    for (const ball of this.snapshot.balls) {
      const sprite = this.add.circle(ball.x, ball.y, ball.radius, ball.color, 1);
      sprite.setStrokeStyle(2, 0x111111, 0.45);

      const shine = this.add.circle(
        ball.x - ball.radius * 0.33,
        ball.y - ball.radius * 0.33,
        ball.radius * 0.3,
        0xffffff,
        0.35
      );

      this.ballViews.set(ball.id, { model: ball, sprite, shine });
    }
  }

  private syncBallViews(): void {
    for (const view of this.ballViews.values()) {
      view.sprite.setPosition(view.model.x, view.model.y);
      view.shine.setPosition(view.model.x - view.model.radius * 0.33, view.model.y - view.model.radius * 0.33);
      view.sprite.setVisible(view.model.active);
      view.shine.setVisible(view.model.active);
    }
  }

  private registerInput(): void {
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (!canTakeShot(this.snapshot)) {
        return;
      }

      const cue = this.getCueBall();
      const distance = Phaser.Math.Distance.Between(pointer.x, pointer.y, cue.x, cue.y);
      if (distance > cue.radius * 2.6) {
        return;
      }

      this.aimStart = new Phaser.Math.Vector2(cue.x, cue.y);
      this.aimCurrent.set(pointer.x, pointer.y);
    });

    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (!this.aimStart) {
        return;
      }

      this.aimCurrent.set(pointer.x, pointer.y);
    });

    this.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (!this.aimStart) {
        return;
      }

      this.aimCurrent.set(pointer.x, pointer.y);
      const shot: ShotInput = {
        start: { x: this.aimStart.x, y: this.aimStart.y },
        end: { x: this.aimCurrent.x, y: this.aimCurrent.y }
      };
      applyShotInput(this.snapshot, shot);
      this.aimStart = null;
    });
  }

  private registerResetShortcut(): void {
    this.input.keyboard?.on("keydown-R", () => {
      this.resetRack();
    });
  }

  private resetRack(): void {
    this.snapshot = resetSnapshot(this.snapshot);
    this.accumulatedMs = 0;
    this.aimStart = null;
    this.rebuildBallViews();
  }

  private getCueBall(): BallState {
    const cueBall = this.snapshot.balls.find((ball) => ball.isCue);
    if (!cueBall) {
      throw new Error("Cue ball not found.");
    }
    return cueBall;
  }

  private renderAimGuide(): void {
    this.cueGuide.clear();
    if (!this.aimStart) {
      return;
    }

    const cue = this.getCueBall();
    const dx = cue.x - this.aimCurrent.x;
    const dy = cue.y - this.aimCurrent.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 2) {
      return;
    }

    const directionX = dx / distance;
    const directionY = dy / distance;
    const guideLength = Math.min(160, distance);

    this.cueGuide.lineStyle(2, GUIDE_COLOR, 0.9);
    this.cueGuide.lineBetween(cue.x, cue.y, cue.x + directionX * guideLength, cue.y + directionY * guideLength);

    this.cueGuide.lineStyle(2, GUIDE_COLOR, 0.35);
    this.cueGuide.lineBetween(cue.x, cue.y, this.aimCurrent.x, this.aimCurrent.y);

    this.cueGuide.fillStyle(0xffffff, 0.18);
    this.cueGuide.fillCircle(cue.x, cue.y, cue.radius + 4);
  }

  private updateHud(): void {
    const cueBall = this.getCueBall();
    const moving = hasMovingBalls(this.snapshot.balls, this.snapshot.physics.stopSpeedEpsilon);
    const speed = Math.hypot(cueBall.vx, cueBall.vy).toFixed(1);
    this.hudText.setText([
      moving ? "Balls rolling" : "Ready for next shot",
      `Cue speed: ${speed} px/s`,
      "Drag from the cue ball and release to shoot"
    ]);
  }
}
