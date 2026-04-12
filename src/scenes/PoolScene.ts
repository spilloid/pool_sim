import Phaser from "phaser";
import { createTableConfig, getTablePockets, physicsConfig } from "../config/gameConfig";
import {
  applyShotInput,
  canTakeShot,
  cloneBalls,
  createAiShotPlan,
  createNewGame,
  ensureCueBallReady,
  findCueBall,
  resolveTurn
} from "../game/poolGame";
import { hasMovingBalls, stepPoolPhysics } from "../physics/poolPhysics";
import type { AiShotPlan, BallState, GameSnapshot, MatchState, PlayerId, ShotInput } from "../types";

const BACKGROUND_COLOR = 0x120f0a;
const RAIL_COLOR = 0x5a341d;
const FELT_COLOR = 0x1a6d42;
const LINE_COLOR = 0xe7d3a1;
const HUD_COLOR = "#f6efdb";
const GUIDE_COLOR = 0xf7f4ea;
const CUE_INTERACTION_RADIUS_MULTIPLIER = 4.5;
const HUD_PANEL_COLOR = 0x4f2c17;
const HUD_PANEL_STROKE = 0xc69b64;

type BallView = {
  model: BallState;
  root: Phaser.GameObjects.Container;
  shadow: Phaser.GameObjects.Arc;
  shine: Phaser.GameObjects.Arc;
  sinking: boolean;
  sinkTween: Phaser.Tweens.Tween | null;
};

type ShotResolution = {
  shooter: PlayerId;
  beforeBalls: BallState[];
  aiPlan: AiShotPlan | null;
};

export class PoolScene extends Phaser.Scene {
  private snapshot!: GameSnapshot;
  private match!: MatchState;
  private ballViews = new Map<number, BallView>();
  private cueGuide!: Phaser.GameObjects.Graphics;
  private hudPanel!: Phaser.GameObjects.Rectangle;
  private hudText!: Phaser.GameObjects.Text;
  private helpText!: Phaser.GameObjects.Text;
  private menuOverlay!: Phaser.GameObjects.Container;
  private accumulatedMs = 0;
  private aimStart: Phaser.Math.Vector2 | null = null;
  private aimCurrent = new Phaser.Math.Vector2();
  private pendingResolution: ShotResolution | null = null;
  private aiTurnEvent: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super("PoolScene");
  }

  create(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND_COLOR);
    const initial = createNewGame(createTableConfig(this.scale.width, this.scale.height), physicsConfig, "player");
    this.snapshot = initial.snapshot;
    this.match = initial.match;

    this.drawTable();
    this.createHud();
    this.cueGuide = this.add.graphics();
    this.rebuildBallViews();
    this.createMenuOverlay();
    this.registerInput();
    this.registerResetShortcut();
    this.showMenu("Choose who breaks");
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

    const movingAfterStep = hasMovingBalls(this.snapshot.balls, this.snapshot.physics.stopSpeedEpsilon);
    if (this.pendingResolution && !movingAfterStep) {
      this.resolveShotEnd();
    }

    if (!this.pendingResolution && !movingAfterStep) {
      this.maybeStartAiTurn();
    }
  }

  private drawTable(): void {
    const table = this.snapshot.table;
    const g = this.add.graphics();
    const pockets = getTablePockets(table);
    const pr = table.pocketRadius;
    const { left, right, top, bottom } = table;
    const tableCenter = { x: (left + right) / 2, y: (top + bottom) / 2 };

    // Rail wood background
    g.fillStyle(RAIL_COLOR, 1);
    g.fillRoundedRect(32, 28, this.scale.width - 64, this.scale.height - 56, 30);

    // Pre-felt pocket depth shadows (shows at felt edges)
    g.fillStyle(0x0a0907, 0.92);
    for (const pocket of pockets) {
      g.fillCircle(pocket.x, pocket.y, pr + 8);
    }

    // Felt surface
    g.fillStyle(FELT_COLOR, 1);
    g.fillRoundedRect(left, top, right - left, bottom - top, 18);

    // Felt border
    g.lineStyle(3, LINE_COLOR, 0.85);
    g.strokeRoundedRect(left, top, right - left, bottom - top, 18);

    // Head string
    const headStringX = left + (right - left) * 0.25;
    g.lineStyle(2, LINE_COLOR, 0.45);
    g.lineBetween(headStringX, top + 8, headStringX, bottom - 8);
    g.strokeCircle(headStringX, (top + bottom) / 2, 36);

    // Pocket holes cut through felt — single clean hole, no double circles
    for (const pocket of pockets) {
      g.lineStyle(3, 0x2a180f, 0.85);
      g.strokeCircle(pocket.x, pocket.y, pr + 2);
      g.fillStyle(0x060403, 1);
      g.fillCircle(pocket.x, pocket.y, pr);
      // Subtle inner depth: faint slightly lighter ring suggests hollow depth
      g.fillStyle(0x120e0a, 0.55);
      g.fillCircle(pocket.x, pocket.y, pr * 0.42);
    }

    // Leather jaw tips at each pocket entrance
    // Two tips per pocket, at ±45° from the direction toward the table center
    const LEATHER_SH = 0x3d1e08;
    const LEATHER    = 0x7b4724;
    const LEATHER_HL = 0xa06030;
    const jawR = 6.5;

    for (const pocket of pockets) {
      const dx = tableCenter.x - pocket.x;
      const dy = tableCenter.y - pocket.y;
      const baseAngle = Math.atan2(dy, dx);
      const rimDist = pr + 1;

      for (const offset of [-Math.PI / 4, Math.PI / 4]) {
        const jawAngle = baseAngle + offset;
        const jx = pocket.x + Math.cos(jawAngle) * rimDist;
        const jy = pocket.y + Math.sin(jawAngle) * rimDist;
        // Drop shadow
        g.fillStyle(LEATHER_SH, 1);
        g.fillCircle(jx + 1.5, jy + 1.5, jawR + 2);
        // Leather body
        g.fillStyle(LEATHER, 1);
        g.fillCircle(jx, jy, jawR);
        // Highlight catch-light
        g.fillStyle(LEATHER_HL, 0.65);
        g.fillCircle(jx - 1, jy - 1, jawR * 0.42);
      }
    }
  }

  private createHud(): void {
    this.hudPanel = this.add.rectangle(28, 18, 396, 118, HUD_PANEL_COLOR, 0.8);
    this.hudPanel.setOrigin(0, 0);
    this.hudPanel.setStrokeStyle(2, HUD_PANEL_STROKE, 0.55);

    this.hudText = this.add.text(40, 24, "", {
      fontFamily: "Georgia, serif",
      fontSize: "18px",
      color: HUD_COLOR,
      lineSpacing: 4
    });
    this.hudText.setStroke("#1a0f09", 3);

    this.helpText = this.add.text(this.scale.width - 300, 24, "R to open new game menu", {
      fontFamily: "Georgia, serif",
      fontSize: "16px",
      color: HUD_COLOR
    });
    this.helpText.setStroke("#1a0f09", 3);
  }

  private createMenuOverlay(): void {
    const width = 340;
    const height = 240;
    const centerX = this.scale.width / 2;
    const centerY = this.scale.height / 2;
    const dim = this.add.rectangle(centerX, centerY, this.scale.width, this.scale.height, 0x000000, 0.45);
    const panel = this.add.rectangle(centerX, centerY, width, height, 0x1c1510, 0.94);
    panel.setStrokeStyle(2, 0xe7d3a1, 0.45);
    const title = this.add.text(centerX, centerY - 72, "New Game vs AI", {
      fontFamily: "Georgia, serif",
      fontSize: "28px",
      color: HUD_COLOR
    }).setOrigin(0.5);
    const subtitle = this.add.text(centerX, centerY - 34, "", {
      fontFamily: "Georgia, serif",
      fontSize: "16px",
      color: HUD_COLOR,
      align: "center"
    }).setOrigin(0.5);
    const playerBreakButton = this.createMenuButton(centerX, centerY + 20, "You break", () => this.startNewGame("player"));
    const aiBreakButton = this.createMenuButton(centerX, centerY + 78, "AI breaks", () => this.startNewGame("ai"));

    this.menuOverlay = this.add.container(0, 0, [dim, panel, title, subtitle, playerBreakButton, aiBreakButton]);
    this.menuOverlay.setDepth(20);
    this.menuOverlay.setVisible(false);
    this.menuOverlay.setData("subtitle", subtitle);
  }

  private createMenuButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Container {
    const background = this.add.rectangle(x, y, 188, 42, 0x8f6332, 1);
    background.setStrokeStyle(2, 0xf2e1ba, 0.45);
    background.setInteractive({ useHandCursor: true });
    const text = this.add.text(x, y, label, {
      fontFamily: "Georgia, serif",
      fontSize: "20px",
      color: "#fff8e9"
    }).setOrigin(0.5);

    background.on("pointerdown", onClick);
    background.on("pointerover", () => background.setFillStyle(0xa8753c, 1));
    background.on("pointerout", () => background.setFillStyle(0x8f6332, 1));

    return this.add.container(0, 0, [background, text]);
  }

  private rebuildBallViews(): void {
    for (const view of this.ballViews.values()) {
      view.root.destroy();
      view.shadow.destroy();
      view.shine.destroy();
    }
    this.ballViews.clear();

    for (const ball of this.snapshot.balls) {
      const shadow = this.add.circle(ball.x + 2, ball.y + 3, ball.radius * 0.98, 0x000000, 0.22);
      const root = this.createBallSkin(ball);
      const shine = this.add.circle(ball.x - ball.radius * 0.33, ball.y - ball.radius * 0.33, ball.radius * 0.3, 0xffffff, 0.28);

      this.ballViews.set(ball.id, { model: ball, root, shadow, shine, sinking: false, sinkTween: null });
    }
  }

  private syncBallViews(): void {
    for (const view of this.ballViews.values()) {
      if (view.model.active) {
        // Ball came back to life (e.g. cue ball reset after scratch) — cancel any sink
        if (view.sinkTween) {
          view.sinkTween.stop();
          view.sinkTween = null;
        }
        view.sinking = false;
        view.root.setPosition(view.model.x, view.model.y);
        view.root.setRotation(view.model.rotation);
        view.shadow.setPosition(view.model.x + 2, view.model.y + 3);
        view.shine.setPosition(view.model.x - view.model.radius * 0.33, view.model.y - view.model.radius * 0.33);
        view.root.setVisible(true);
        view.shadow.setVisible(true);
        view.shine.setVisible(true);
        view.root.setAlpha(1);
        view.shadow.setAlpha(0.22);
        view.shine.setAlpha(0.28);
        view.root.setScale(1);
        view.shadow.setScale(1);
        view.shine.setScale(1);
      } else if (!view.sinking) {
        // Ball just became inactive — animate it sinking into the nearest pocket hole
        view.sinking = true;

        const pockets = getTablePockets(this.snapshot.table);
        let nearestPocket = pockets[0];
        let nearestDist = Infinity;
        for (const pocket of pockets) {
          const d = Math.hypot(view.model.x - pocket.x, view.model.y - pocket.y);
          if (d < nearestDist) {
            nearestDist = d;
            nearestPocket = pocket;
          }
        }

        // Snap visuals to current model position before tweening
        view.root.setPosition(view.model.x, view.model.y);
        view.shadow.setPosition(view.model.x + 2, view.model.y + 3);
        view.shine.setPosition(view.model.x - view.model.radius * 0.33, view.model.y - view.model.radius * 0.33);

        view.sinkTween = this.tweens.add({
          targets: [view.root, view.shadow, view.shine],
          x: nearestPocket.x,
          y: nearestPocket.y,
          alpha: 0,
          scale: 0.12,
          duration: 340,
          ease: "Cubic.easeIn",
          onComplete: () => {
            view.sinkTween = null;
            view.root.setVisible(false);
            view.shadow.setVisible(false);
            view.shine.setVisible(false);
          }
        });
      }
      // If sinking and still inactive: tween is running, leave it alone
    }
  }

  private registerInput(): void {
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.menuOverlay.visible || this.match.gameOver || this.match.currentTurn !== "player" || this.pendingResolution) {
        return;
      }

      if (!canTakeShot(this.snapshot)) {
        return;
      }

      const cue = this.getCueBall();
      if (!cue) {
        return;
      }

      const distance = Phaser.Math.Distance.Between(pointer.x, pointer.y, cue.x, cue.y);
      if (distance > cue.radius * CUE_INTERACTION_RADIUS_MULTIPLIER) {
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
      const beforeBalls = cloneBalls(this.snapshot.balls);
      const applied = applyShotInput(this.snapshot, shot);
      if (applied) {
        this.pendingResolution = {
          shooter: "player",
          beforeBalls,
          aiPlan: null
        };
      }
      this.aimStart = null;
    });
  }

  private registerResetShortcut(): void {
    this.input.keyboard?.on("keydown-R", () => {
      this.showMenu("Start another game any time");
    });
  }

  private startNewGame(breaker: PlayerId): void {
    const next = createNewGame(createTableConfig(this.scale.width, this.scale.height), physicsConfig, breaker);
    this.snapshot = next.snapshot;
    this.match = next.match;
    this.accumulatedMs = 0;
    this.aimStart = null;
    this.pendingResolution = null;
    this.aiTurnEvent?.destroy();
    this.aiTurnEvent = null;
    this.tweens.killAll();
    this.rebuildBallViews();
    this.hideMenu();
    this.maybeStartAiTurn();
  }

  private getCueBall(): BallState | undefined {
    return findCueBall(this.snapshot.balls);
  }

  private renderAimGuide(): void {
    this.cueGuide.clear();
    if (!this.aimStart) {
      return;
    }

    const cue = this.getCueBall();
    if (!cue) {
      this.aimStart = null;
      return;
    }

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
    const speed = cueBall ? Math.hypot(cueBall.vx, cueBall.vy).toFixed(1) : "0.0";
    const suitText = this.match.playerSuit
      ? `You: ${this.match.playerSuit} | AI: ${this.match.aiSuit}`
      : "Table open: first suit claimed on pocket";
    this.hudText.setText([
      `Turn ${this.match.turnNumber}: ${this.match.currentTurn === "player" ? "Your turn" : "AI turn"}`,
      `Score  You ${this.match.playerScore} - ${this.match.aiScore} AI`,
      suitText,
      this.match.gameOver ? this.match.statusText : this.match.statusText || (moving ? "Balls rolling" : "Drag from the cue ball to shoot"),
      `Cue speed: ${speed} px/s`
    ]);
    this.helpText.setText(this.menuOverlay.visible ? "Tap a button to start" : "R to open new game menu");
  }

  private createBallSkin(ball: BallState): Phaser.GameObjects.Container {
    const R = ball.radius;
    const pieces: Phaser.GameObjects.GameObject[] = [];

    if (ball.suit === "cue") {
      // White cue ball — edge ring for roundness, then bright white fill
      pieces.push(this.add.circle(0, 0, R, 0xa8a8a0, 1));
      pieces.push(this.add.circle(0, 0, R * 0.96, 0xfafaf5, 1));
      // Bottom-right shadow for sphere depth
      pieces.push(this.add.ellipse(R * 0.2, R * 0.24, R * 1.5, R * 1.15, 0x000000, 0.18));
      // Main specular highlight
      pieces.push(this.add.ellipse(-R * 0.24, -R * 0.32, R * 0.72, R * 0.46, 0xffffff, 0.92));
      // Bright glint
      pieces.push(this.add.circle(-R * 0.14, -R * 0.4, R * 0.14, 0xffffff, 1));
    } else {
      const isStripe = ball.suit === "stripe";
      const baseColor = isStripe ? 0xf5f2e8 : ball.color;
      const darkEdge  = this.darkenColor(ball.color, 0.45);

      // Dark edge ring gives a sense of 3-D roundness at the rim
      pieces.push(this.add.circle(0, 0, R, darkEdge, 1));
      // Main ball color (or white for stripes)
      pieces.push(this.add.circle(0, 0, R * 0.96, baseColor, 1));

      if (isStripe) {
        // Stripe: two dark-edge ellipses frame the band, then the vivid color fills the center
        const darkStripe = this.darkenColor(ball.color, 0.3);
        pieces.push(this.add.ellipse(0, -R * 0.52, R * 2.0, R * 0.72, darkStripe, 0.82));
        pieces.push(this.add.ellipse(0,  R * 0.52, R * 2.0, R * 0.72, darkStripe, 0.82));
        pieces.push(this.add.ellipse(0,  0,        R * 2.0, R * 1.02, ball.color, 1));
      }

      // Sphere shading: dark ellipse at bottom-right simulates the unlit hemisphere
      pieces.push(this.add.ellipse(R * 0.22, R * 0.26, R * 1.55, R * 1.25, 0x000000, isStripe ? 0.26 : 0.34));
      // Faint ambient bounce light at top-left
      pieces.push(this.add.ellipse(-R * 0.18, -R * 0.14, R * 1.65, R * 1.35, 0xffffff, 0.06));

      // White badge circle
      const badge = this.add.circle(0, 0, R * 0.43, 0xfafaf0, 1);
      badge.setStrokeStyle(1.2, 0x1a1209, 0.4);
      pieces.push(badge);

      // Ball number
      const fontSize = Math.max(8, ball.number >= 10 ? R * 0.62 : R * 0.84);
      const numText = this.add.text(0, 0, `${ball.number}`, {
        fontFamily: "Arial Black, Trebuchet MS, Arial, sans-serif",
        fontStyle: "bold",
        fontSize: `${fontSize}px`,
        color: "#100c08"
      }).setOrigin(0.5, 0.52);
      pieces.push(numText);

      // Bright specular highlight (primary)
      pieces.push(this.add.ellipse(-R * 0.27, -R * 0.34, R * 0.68, R * 0.44, 0xffffff, 0.88));
      // Tiny glint at peak
      pieces.push(this.add.circle(-R * 0.14, -R * 0.42, R * 0.13, 0xffffff, 1));
    }

    const root = this.add.container(ball.x, ball.y, pieces);
    root.setSize(R * 2, R * 2);
    return root;
  }

  private darkenColor(color: number, factor: number): number {
    const r = Math.floor(((color >> 16) & 0xff) * (1 - factor));
    const gr = Math.floor(((color >> 8) & 0xff) * (1 - factor));
    const b = Math.floor((color & 0xff) * (1 - factor));
    return (r << 16) | (gr << 8) | b;
  }

  private showMenu(message: string): void {
    const subtitle = this.menuOverlay.getData("subtitle") as Phaser.GameObjects.Text;
    subtitle.setText(message);
    this.menuOverlay.setVisible(true);
    this.menuOverlay.setAlpha(1);
    this.aimStart = null;
    this.cueGuide.clear();
  }

  private hideMenu(): void {
    this.menuOverlay.setVisible(false);
  }

  private maybeStartAiTurn(): void {
    if (this.menuOverlay.visible || this.match.gameOver || this.match.currentTurn !== "ai" || this.aiTurnEvent || this.pendingResolution) {
      return;
    }

    this.snapshot = ensureCueBallReady(this.snapshot);
    this.aiTurnEvent = this.time.delayedCall(700, () => {
      this.aiTurnEvent = null;
      const beforeBalls = cloneBalls(this.snapshot.balls);
      const plan = createAiShotPlan(this.snapshot, this.match);
      if (!plan.shot) {
        this.match = {
          ...this.match,
          currentTurn: "player",
          turnNumber: this.match.turnNumber + 1,
          statusText: "AI had no shot. Your turn"
        };
        return;
      }

      const applied = applyShotInput(this.snapshot, plan.shot);
      if (!applied) {
        this.match = {
          ...this.match,
          currentTurn: "player",
          turnNumber: this.match.turnNumber + 1,
          statusText: "AI missed its setup. Your turn"
        };
        return;
      }

      this.match = {
        ...this.match,
        statusText: plan.shouldMakeProgress ? "AI lines up a cleaner pocket path" : "AI rushes a low-quality shot"
      };
      this.pendingResolution = {
        shooter: "ai",
        beforeBalls,
        aiPlan: plan
      };
    });
  }

  private resolveShotEnd(): void {
    if (!this.pendingResolution) {
      return;
    }

    const outcome = resolveTurn(this.match, this.pendingResolution.beforeBalls, this.snapshot.balls);
    this.match = outcome.match;

    if (outcome.cueScratched && !this.match.gameOver) {
      this.snapshot = ensureCueBallReady(this.snapshot);
    }

    this.pendingResolution = null;

    if (this.match.gameOver) {
      this.showMenu(`${this.match.winner === "player" ? "You win" : "AI wins"} - choose a new break`);
    }
  }
}
