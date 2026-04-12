import { BALL_MASS, BALL_RADIUS, getTablePockets } from "../config/gameConfig";
import type {
  AiShotPlan,
  AssignedSuit,
  BallState,
  GameSnapshot,
  MatchState,
  PhysicsConfig,
  PlayerId,
  ShotInput,
  TableConfig,
  Vector2Like,
  Pocket
} from "../types";
import { hasMovingBalls } from "../physics/poolPhysics";

const OBJECT_BALLS = [
  { number: 1, color: 0xf4d03f, suit: "solid" },
  { number: 2, color: 0x2e86de, suit: "solid" },
  { number: 3, color: 0xe74c3c, suit: "solid" },
  { number: 4, color: 0x8e44ad, suit: "solid" },
  { number: 5, color: 0xe67e22, suit: "solid" },
  { number: 6, color: 0x16a085, suit: "solid" },
  { number: 7, color: 0x8c6239, suit: "solid" },
  { number: 8, color: 0x202124, suit: "eight" },
  { number: 9, color: 0xf4d03f, suit: "stripe" },
  { number: 10, color: 0x2e86de, suit: "stripe" },
  { number: 11, color: 0xe74c3c, suit: "stripe" },
  { number: 12, color: 0x8e44ad, suit: "stripe" },
  { number: 13, color: 0xe67e22, suit: "stripe" },
  { number: 14, color: 0x16a085, suit: "stripe" },
  { number: 15, color: 0x8c6239, suit: "stripe" }
] as const;

const rackBallCount = 5;
const SUIT_ORDER: AssignedSuit[] = ["solid", "stripe"];

const cloneBall = (ball: BallState): BallState => ({ ...ball });
const isObjectBall = (ball: BallState): boolean => ball.suit === "solid" || ball.suit === "stripe" || ball.suit === "eight";
const isAssignedSuit = (suit: BallState["suit"]): suit is AssignedSuit => suit === "solid" || suit === "stripe";
const otherPlayer = (player: PlayerId): PlayerId => (player === "player" ? "ai" : "player");
const getBallById = (balls: BallState[], id: number): BallState | undefined => balls.find((ball) => ball.id === id);
const normalize = (x: number, y: number): Vector2Like => {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
};
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const createMatchState = (breaker: PlayerId): MatchState => ({
  currentTurn: breaker,
  breaker,
  playerSuit: null,
  aiSuit: null,
  playerScore: 0,
  aiScore: 0,
  statusText: breaker === "player" ? "Your break" : "AI breaks first",
  winner: null,
  gameOver: false,
  turnNumber: 1
});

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
      spin: 0,
      rotation: 0,
      radius: BALL_RADIUS,
      mass: BALL_MASS,
      color: 0xffffff,
      label: "cue",
      number: 0,
      suit: "cue",
      active: true,
      isCue: true
    }
  ];

  let id = 2;
  let objectBallIndex = 0;

  for (let row = 0; row < rackBallCount; row += 1) {
    for (let column = 0; column <= row; column += 1) {
      const template = OBJECT_BALLS[objectBallIndex];
      balls.push({
        id,
        x: rackStartX + row * BALL_RADIUS * 1.85,
        y: centerY - row * BALL_RADIUS + column * BALL_RADIUS * 2,
        vx: 0,
        vy: 0,
        spin: 0,
        rotation: 0,
        radius: BALL_RADIUS,
        mass: BALL_MASS,
        color: template.color,
        label: `object-${template.number}`,
        number: template.number,
        suit: template.suit,
        active: true,
        isCue: false
      });
      id += 1;
      objectBallIndex += 1;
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

export const createNewGame = (
  table: TableConfig,
  physics: PhysicsConfig,
  breaker: PlayerId
): { snapshot: GameSnapshot; match: MatchState } => ({
  snapshot: createInitialSnapshot(table, physics),
  match: createMatchState(breaker)
});

export const canTakeShot = (snapshot: GameSnapshot): boolean =>
  !!findCueBall(snapshot.balls) && !hasMovingBalls(snapshot.balls, snapshot.physics.stopSpeedEpsilon);

export const findCueBall = (balls: BallState[]): BallState | undefined =>
  balls.find((ball) => ball.isCue && ball.active);

export const getCueBall = (balls: BallState[]): BallState => {
  const cueBall = findCueBall(balls);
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

  const cueBall = findCueBall(snapshot.balls);
  if (!cueBall) {
    return false;
  }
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
  cueBall.spin = power * snapshot.physics.rollingSpinFactor;
  return true;
};

export const cloneBalls = (balls: BallState[]): BallState[] => balls.map(cloneBall);

const getPocketedBalls = (before: BallState[], after: BallState[]): BallState[] =>
  before.filter((ball) => ball.active && !getBallById(after, ball.id)?.active);

const countPocketedSuit = (balls: BallState[], suit: AssignedSuit): number =>
  balls.filter((ball) => !ball.active && ball.suit === suit).length;

const countRemainingSuit = (balls: BallState[], suit: AssignedSuit): number =>
  balls.filter((ball) => ball.active && ball.suit === suit).length;

const positionCueBall = (balls: BallState[], table: TableConfig): void => {
  const cueBall = balls.find((ball) => ball.isCue);
  if (!cueBall) {
    return;
  }

  cueBall.active = true;
  cueBall.x = table.left + (table.right - table.left) * 0.25;
  cueBall.y = (table.top + table.bottom) / 2;
  cueBall.vx = 0;
  cueBall.vy = 0;
  cueBall.spin = 0;
  cueBall.rotation = 0;
};

export const ensureCueBallReady = (snapshot: GameSnapshot): GameSnapshot => {
  if (findCueBall(snapshot.balls)) {
    return snapshot;
  }

  const balls = cloneBalls(snapshot.balls);
  positionCueBall(balls, snapshot.table);
  return { ...snapshot, balls };
};

const getSuitForPlayer = (match: MatchState, player: PlayerId): AssignedSuit | null =>
  player === "player" ? match.playerSuit : match.aiSuit;

const setSuitsForPlayer = (match: MatchState, player: PlayerId, suit: AssignedSuit): MatchState => ({
  ...match,
  playerSuit: player === "player" ? suit : SUIT_ORDER.find((entry) => entry !== suit) ?? null,
  aiSuit: player === "ai" ? suit : SUIT_ORDER.find((entry) => entry !== suit) ?? null
});

const updateScores = (match: MatchState, balls: BallState[]): MatchState => ({
  ...match,
  playerScore: match.playerSuit ? countPocketedSuit(balls, match.playerSuit) : 0,
  aiScore: match.aiSuit ? countPocketedSuit(balls, match.aiSuit) : 0
});

export const resolveTurn = (
  match: MatchState,
  beforeBalls: BallState[],
  afterBalls: BallState[]
): { match: MatchState; pocketed: BallState[]; keepTurn: boolean; cueScratched: boolean } => {
  const pocketed = getPocketedBalls(beforeBalls, afterBalls);
  const cueScratched = pocketed.some((ball) => ball.isCue);
  const objectPocketed = pocketed.filter((ball) => isObjectBall(ball) && !ball.isCue);
  const firstCalledSuitBall = objectPocketed.find((ball) => isAssignedSuit(ball.suit));
  let nextMatch = { ...match };
  const shooter = match.currentTurn;
  const opponent = otherPlayer(shooter);

  if (!nextMatch.playerSuit && !nextMatch.aiSuit && firstCalledSuitBall && isAssignedSuit(firstCalledSuitBall.suit)) {
    nextMatch = setSuitsForPlayer(nextMatch, shooter, firstCalledSuitBall.suit);
  }

  nextMatch = updateScores(nextMatch, afterBalls);

  const shooterSuit = getSuitForPlayer(nextMatch, shooter);
  const legalEight = shooterSuit ? countRemainingSuit(afterBalls, shooterSuit) === 0 : false;
  const eightPocketed = objectPocketed.some((ball) => ball.suit === "eight");

  if (eightPocketed) {
    nextMatch = {
      ...nextMatch,
      gameOver: true,
      winner: legalEight && !cueScratched ? shooter : opponent,
      statusText: legalEight && !cueScratched
        ? `${shooter === "player" ? "You" : "AI"} cleared the 8 ball`
        : `${shooter === "player" ? "You scratched or sank the 8 early" : "AI lost on the 8 ball"}`
    };
    return { match: nextMatch, pocketed, keepTurn: false, cueScratched };
  }

  const pocketedShooterSuit = shooterSuit
    ? objectPocketed.some((ball) => ball.suit === shooterSuit)
    : objectPocketed.some((ball) => isAssignedSuit(ball.suit));

  const keepTurn = !cueScratched && pocketedShooterSuit;
  nextMatch = {
    ...nextMatch,
    currentTurn: keepTurn ? shooter : opponent,
    turnNumber: keepTurn ? nextMatch.turnNumber : nextMatch.turnNumber + 1,
    statusText: cueScratched
      ? `${shooter === "player" ? "Scratch" : "AI scratched"} - ${opponent === "player" ? "your" : "AI"} turn`
      : keepTurn
        ? `${shooter === "player" ? "You stay at the table" : "AI keeps shooting"}`
        : `${opponent === "player" ? "Your turn" : "AI turn"}`
  };

  return { match: nextMatch, pocketed, keepTurn, cueScratched };
};

const getLegalAiTargetSuit = (snapshot: GameSnapshot, match: MatchState): AssignedSuit | "eight" | "open" => {
  const aiSuit = match.aiSuit;
  if (!aiSuit) {
    return "open";
  }
  return countRemainingSuit(snapshot.balls, aiSuit) === 0 ? "eight" : aiSuit;
};

const getCandidateTargets = (
  balls: BallState[],
  desired: AssignedSuit | "eight" | "open",
  correct: boolean,
  aiSuit: AssignedSuit | null
): BallState[] => {
  const activeObjects = balls.filter((ball) => ball.active && !ball.isCue);
  if (desired === "open") {
    const openLegal = activeObjects.filter((ball) => ball.suit !== "eight");
    const openIllegal = activeObjects.filter((ball) => ball.suit === "eight");
    return correct ? openLegal : openIllegal.length > 0 ? openIllegal : openLegal;
  }

  if (desired === "eight") {
    const eightBall = activeObjects.filter((ball) => ball.suit === "eight");
    const nonEight = activeObjects.filter((ball) => ball.suit !== "eight");
    return correct ? eightBall : nonEight;
  }

  const legal = activeObjects.filter((ball) => ball.suit === desired);
  const illegal = activeObjects.filter((ball) => ball.suit !== desired && ball.suit !== "eight");
  if (!correct) {
    if (illegal.length > 0) {
      return illegal;
    }
    const opponentSuit = SUIT_ORDER.find((suit) => suit !== aiSuit);
    return activeObjects.filter((ball) => opponentSuit ? ball.suit === opponentSuit : ball.suit !== desired);
  }
  return legal;
};

export const createAiShotPlan = (
  snapshot: GameSnapshot,
  match: MatchState,
  random: () => number = Math.random
): AiShotPlan => {
  const cueBall = findCueBall(snapshot.balls);
  if (!cueBall) {
    return { shot: null, targetBallId: null, targetPocket: null, shouldMakeProgress: false, aimedSuit: "open" };
  }

  const aimedSuit = getLegalAiTargetSuit(snapshot, match);
  const shouldMakeProgress = random() < 0.5;
  const candidates = getCandidateTargets(snapshot.balls, aimedSuit, shouldMakeProgress, match.aiSuit);
  const fallbackCandidates = snapshot.balls.filter((ball) => ball.active && !ball.isCue && ball.suit !== "eight");
  const target = [...(candidates.length > 0 ? candidates : fallbackCandidates)]
    .sort((a, b) => Math.hypot(a.x - cueBall.x, a.y - cueBall.y) - Math.hypot(b.x - cueBall.x, b.y - cueBall.y))[0];

  if (!target) {
    return { shot: null, targetBallId: null, targetPocket: null, shouldMakeProgress, aimedSuit };
  }

  const shotPlan = buildAiShot(snapshot, cueBall, target, shouldMakeProgress, random);
  if (!shotPlan) {
    return { shot: null, targetBallId: target.id, targetPocket: null, shouldMakeProgress, aimedSuit };
  }

  return {
    shot: shotPlan.shot,
    targetBallId: target.id,
    targetPocket: shotPlan.pocket,
    shouldMakeProgress,
    aimedSuit
  };
};

const buildAiShot = (
  snapshot: GameSnapshot,
  cueBall: BallState,
  target: BallState,
  shouldMakeProgress: boolean,
  random: () => number
): { shot: ShotInput; pocket: Pocket } | null => {
  const candidateShots = getTablePockets(snapshot.table)
    .map((pocket) => {
      const toPocket = normalize(pocket.x - target.x, pocket.y - target.y);
      const contactPoint = {
        x: target.x - toPocket.x * target.radius * 2,
        y: target.y - toPocket.y * target.radius * 2
      };

      if (!isInsidePlayableArea(contactPoint, snapshot.table, cueBall.radius)) {
        return null;
      }

      const cueDistance = Math.hypot(contactPoint.x - cueBall.x, contactPoint.y - cueBall.y);
      const pocketDistance = Math.hypot(pocket.x - target.x, pocket.y - target.y);
      const alignment = Math.abs(cross(contactPoint.x - cueBall.x, contactPoint.y - cueBall.y, target.x - cueBall.x, target.y - cueBall.y)) / Math.max(1, cueDistance);
      const blockers = countPathBlockers(snapshot.balls, cueBall, contactPoint, target.id) + countPathBlockers(snapshot.balls, target, pocket, target.id);
      const score = blockers * 180 + cueDistance * 0.25 + pocketDistance * 0.2 + alignment * 2.4;

      return {
        pocket,
        contactPoint,
        cueDistance,
        score
      };
    })
    .filter((entry): entry is { pocket: Pocket; contactPoint: Vector2Like; cueDistance: number; score: number } => !!entry)
    .sort((a, b) => a.score - b.score);

  const selected = candidateShots[0];
  if (!selected) {
    return fallbackAiShot(cueBall, target, shouldMakeProgress, random);
  }

  const aimDirection = normalize(selected.contactPoint.x - cueBall.x, selected.contactPoint.y - cueBall.y);
  const qualityNoise = shouldMakeProgress ? 0.06 : 0.22;
  const noiseAngle = (random() - 0.5) * Math.PI * qualityNoise;
  const rotated = rotate(aimDirection, noiseAngle);
  const pull = clamp(
    selected.cueDistance * (shouldMakeProgress ? 1.05 : 0.72),
    shouldMakeProgress ? 110 : 80,
    shouldMakeProgress ? 260 : 170
  );

  return {
    shot: {
      start: { x: cueBall.x, y: cueBall.y },
      end: { x: cueBall.x - rotated.x * pull, y: cueBall.y - rotated.y * pull }
    },
    pocket: selected.pocket
  };
};

const fallbackAiShot = (
  cueBall: BallState,
  target: BallState,
  shouldMakeProgress: boolean,
  random: () => number
): { shot: ShotInput; pocket: Pocket } | null => {
  const direction = normalize(target.x - cueBall.x, target.y - cueBall.y);
  const noiseAngle = (random() - 0.5) * Math.PI * (shouldMakeProgress ? 0.12 : 0.35);
  const rotated = rotate(direction, noiseAngle);
  const distance = Math.hypot(target.x - cueBall.x, target.y - cueBall.y);
  const pull = clamp(distance * (shouldMakeProgress ? 0.95 : 0.62), 90, 210);

  return {
    shot: {
      start: { x: cueBall.x, y: cueBall.y },
      end: { x: cueBall.x - rotated.x * pull, y: cueBall.y - rotated.y * pull }
    },
    pocket: { x: target.x, y: target.y }
  };
};

const rotate = (vector: Vector2Like, angle: number): Vector2Like => ({
  x: vector.x * Math.cos(angle) - vector.y * Math.sin(angle),
  y: vector.x * Math.sin(angle) + vector.y * Math.cos(angle)
});

const cross = (ax: number, ay: number, bx: number, by: number): number => ax * by - ay * bx;

const isInsidePlayableArea = (point: Vector2Like, table: TableConfig, radius: number): boolean =>
  point.x > table.left + radius &&
  point.x < table.right - radius &&
  point.y > table.top + radius &&
  point.y < table.bottom - radius;

const countPathBlockers = (
  balls: BallState[],
  start: Vector2Like,
  end: Vector2Like,
  ignoredBallId: number
): number => balls.filter((ball) => {
  if (!ball.active || ball.id === ignoredBallId || ball.isCue) {
    return false;
  }

  const distance = distanceToSegment(ball, start, end);
  const startDistance = Math.hypot(ball.x - start.x, ball.y - start.y);
  const endDistance = Math.hypot(ball.x - end.x, ball.y - end.y);
  return distance < ball.radius * 2.1 && startDistance > ball.radius && endDistance > ball.radius;
}).length;

const distanceToSegment = (point: Vector2Like, start: Vector2Like, end: Vector2Like): number => {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }

  const t = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared, 0, 1);
  const projectionX = start.x + dx * t;
  const projectionY = start.y + dy * t;
  return Math.hypot(point.x - projectionX, point.y - projectionY);
};
