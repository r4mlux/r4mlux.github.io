import { moveAndCollide, type SolidMap } from "./physics";
import { TILE } from "./types";

export const GRAVITY = 2200;

export type Facing = -1 | 1;

// --- Player -----------------------------------------------------------------

export type PowerState = "small" | "big";

const WALK_SPEED = 165;
const RUN_SPEED = 255;
const GROUND_ACCEL = 950;
const AIR_ACCEL = 650;
const GROUND_FRICTION = 1100;
const JUMP_VELOCITY = -700;
const MIN_JUMP_VELOCITY = -260;

export class Player {
  x: number;
  y: number;
  w = 24;
  h = 28;
  vx = 0;
  vy = 0;
  facing: Facing = 1;
  onGround = false;
  power: PowerState = "small";
  invincibleTimer = 0; // star power
  hurtTimer = 0; // i-frames after shrinking
  walkPhase = 0;
  alive = true;
  finished = false;

  // Coyote-time and jump-buffer make controls feel responsive.
  private coyote = 0;
  private jumpBuffer = 0;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  get invincible(): boolean {
    return this.invincibleTimer > 0;
  }

  setBig(big: boolean): void {
    const feet = this.y + this.h;
    this.power = big ? "big" : "small";
    this.h = big ? 52 : 28;
    this.y = feet - this.h;
  }

  update(
    dt: number,
    map: SolidMap,
    intent: { left: boolean; right: boolean; run: boolean; jumpDown: boolean; jumpPressed: boolean; jumpReleased: boolean },
    worldW: number,
  ): void {
    const maxSpeed = intent.run ? RUN_SPEED : WALK_SPEED;
    const accel = this.onGround ? GROUND_ACCEL : AIR_ACCEL;

    if (intent.left && !intent.right) {
      this.vx -= accel * dt;
      this.facing = -1;
    } else if (intent.right && !intent.left) {
      this.vx += accel * dt;
      this.facing = 1;
    } else if (this.onGround) {
      // Friction toward zero.
      const sign = Math.sign(this.vx);
      this.vx -= sign * GROUND_FRICTION * dt;
      if (Math.sign(this.vx) !== sign) this.vx = 0;
    }
    this.vx = Math.max(-maxSpeed, Math.min(maxSpeed, this.vx));

    // Jump buffering + coyote time.
    if (intent.jumpPressed) this.jumpBuffer = 0.12;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.coyote = this.onGround ? 0.1 : Math.max(0, this.coyote - dt);

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = JUMP_VELOCITY;
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.onGround = false;
    }

    // Variable jump height: releasing early cuts the rise.
    if (intent.jumpReleased && this.vy < MIN_JUMP_VELOCITY) {
      this.vy = MIN_JUMP_VELOCITY;
    }

    this.vy += GRAVITY * dt;
    if (this.vy > 900) this.vy = 900;

    const col = moveAndCollide(this, dt, map);
    this.onGround = col.onGround;
    if (this.x < 0) {
      this.x = 0;
      this.vx = 0;
    }
    if (this.x > worldW - this.w) {
      this.x = worldW - this.w;
      this.vx = 0;
    }

    if (this.invincibleTimer > 0) this.invincibleTimer -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;

    if (this.onGround && Math.abs(this.vx) > 10) {
      this.walkPhase += Math.abs(this.vx) * dt * 0.06;
    } else {
      this.walkPhase = 0;
    }

    // Report ceiling bump so the game can pop blocks.
    this.lastCeiling = col.hitCeiling
      ? { col: col.ceilingCol, row: col.ceilingRow }
      : null;
  }

  lastCeiling: { col: number; row: number } | null = null;

  bounce(): void {
    this.vy = JUMP_VELOCITY * 0.62;
  }
}

// --- Enemies ----------------------------------------------------------------

const ENEMY_SPEED = 58;
const SHELL_SPEED = 320;

export interface Enemy {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  alive: boolean;
  /** Dead but still animating (squashed). */
  dying: number;
  update(dt: number, map: SolidMap): void;
  kind: "goomba" | "koopa";
}

abstract class WalkingEnemy implements Enemy {
  x: number;
  y: number;
  w = 28;
  h = 28;
  vx: number;
  vy = 0;
  alive = true;
  dying = 0;
  abstract kind: "goomba" | "koopa";

  constructor(x: number, y: number, dir: Facing = -1) {
    this.x = x + 2;
    this.y = y;
    this.vx = ENEMY_SPEED * dir;
  }

  protected stepWithLedgeTurn(dt: number, map: SolidMap): void {
    this.vy += GRAVITY * dt;
    if (this.vy > 900) this.vy = 900;
    const col = moveAndCollide(this, dt, map);
    if (col.hitLeft) this.vx = Math.abs(this.vx);
    if (col.hitRight) this.vx = -Math.abs(this.vx);

    // Turn around at ledges so enemies don't walk off platforms.
    if (col.onGround && this.vx !== 0) {
      const dir = Math.sign(this.vx);
      const aheadCol = Math.floor((this.x + this.w / 2 + dir * this.w) / TILE);
      const belowRow = Math.floor((this.y + this.h + 2) / TILE);
      if (!map.solidAt(aheadCol, belowRow)) this.vx = -this.vx;
    }
  }

  abstract update(dt: number, map: SolidMap): void;
}

export class Goomba extends WalkingEnemy {
  kind = "goomba" as const;
  update(dt: number, map: SolidMap): void {
    if (!this.alive) {
      this.dying -= dt;
      return;
    }
    this.stepWithLedgeTurn(dt, map);
  }
}

export type KoopaState = "walk" | "shell" | "slide";

export class Koopa extends WalkingEnemy {
  kind = "koopa" as const;
  state: KoopaState = "walk";

  constructor(x: number, y: number, dir: Facing = -1) {
    super(x, y, dir);
    this.h = 30;
    this.y = y - 2;
  }

  toShell(): void {
    this.state = "shell";
    this.vx = 0;
    this.h = 22;
    this.y += 8;
  }

  kick(dir: Facing): void {
    this.state = "slide";
    this.vx = SHELL_SPEED * dir;
  }

  update(dt: number, map: SolidMap): void {
    if (!this.alive) {
      this.dying -= dt;
      return;
    }
    if (this.state === "shell") {
      this.vx = 0;
      this.stepWithLedgeTurn(dt, map);
      return;
    }
    if (this.state === "slide") {
      this.vy += GRAVITY * dt;
      const col = moveAndCollide(this, dt, map);
      if (col.hitLeft) this.vx = Math.abs(this.vx);
      if (col.hitRight) this.vx = -Math.abs(this.vx);
      return;
    }
    this.stepWithLedgeTurn(dt, map);
  }
}

// --- Power-ups --------------------------------------------------------------

export type PowerUpKind = "mushroom" | "star";

export class PowerUp {
  x: number;
  y: number;
  w = 26;
  h = 26;
  vx: number;
  vy = -120; // small pop on emerge
  alive = true;
  emerge = TILE; // pixels left to rise out of the block
  kind: PowerUpKind;

  constructor(x: number, y: number, kind: PowerUpKind) {
    this.x = x + 3;
    this.y = y;
    this.kind = kind;
    this.vx = kind === "mushroom" ? ENEMY_SPEED : ENEMY_SPEED * 1.6;
  }

  update(dt: number, map: SolidMap): void {
    if (this.emerge > 0) {
      const dy = Math.min(this.emerge, 40 * dt);
      this.y -= dy;
      this.emerge -= dy;
      return;
    }
    this.vy += GRAVITY * dt;
    const col = moveAndCollide(this, dt, map);
    if (col.hitLeft) this.vx = Math.abs(this.vx);
    if (col.hitRight) this.vx = -Math.abs(this.vx);
    if (this.kind === "star" && col.onGround) this.vy = -560; // bounce
  }
}

// --- Coins & effects --------------------------------------------------------

export class Coin {
  x: number;
  y: number;
  w = 16;
  h = 22;
  alive = true;
  phase = Math.random() * Math.PI * 2;
  constructor(x: number, y: number) {
    this.x = x - 8;
    this.y = y - 11;
  }
}

export class Particle {
  constructor(
    public x: number,
    public y: number,
    public vx: number,
    public vy: number,
    public life: number,
    public color: string,
    public size = 4,
  ) {}
  update(dt: number): void {
    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }
}

export class FloatingText {
  life = 0.9;
  constructor(
    public x: number,
    public y: number,
    public text: string,
  ) {}
  update(dt: number): void {
    this.y -= 36 * dt;
    this.life -= dt;
  }
}
