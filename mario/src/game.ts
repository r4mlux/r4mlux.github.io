import { Audio } from "./audio";
import {
  Coin,
  FloatingText,
  Goomba,
  Koopa,
  Particle,
  Player,
  PowerUp,
  type Enemy,
} from "./entities";
import { Input } from "./input";
import { buildLevel, type LevelData } from "./level";
import type { SolidMap } from "./physics";
import { aabb, clamp, TILE, TileKind } from "./types";
import { Renderer } from "./render";

const VIEW_W = 800;
const VIEW_H = 448;
const START_TIME = 400;
const START_LIVES = 3;

interface BlockState {
  kind: "question" | "brick";
  item: "coin" | "mushroom" | "star" | "none";
  used: boolean;
  bump: number; // animation offset timer
}

export type GameState =
  | "ready"
  | "playing"
  | "paused"
  | "dying"
  | "won"
  | "gameover";

export class Game implements SolidMap {
  readonly cols: number;
  readonly rows: number;
  readonly worldW: number;
  readonly worldH: number;

  private input: Input;
  private audio = new Audio();
  private renderer: Renderer;
  private level: LevelData;

  private tiles: TileKind[][];
  private blocks = new Map<string, BlockState>();

  player!: Player;
  enemies: Enemy[] = [];
  coins: Coin[] = [];
  powerups: PowerUp[] = [];
  particles: Particle[] = [];
  texts: FloatingText[] = [];

  state: GameState = "ready";
  score = 0;
  coinCount = 0;
  lives = START_LIVES;
  time = START_TIME;
  camX = 0;

  private timeAccumulator = 0;
  private stateTimer = 0;
  private lastTs = 0;
  private accumulator = 0;
  private readonly step = 1 / 120; // fixed physics timestep
  private overlay: HTMLElement;
  private overlayTitle: HTMLElement;
  private overlayText: HTMLElement;
  private startBtn: HTMLButtonElement;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas context unavailable");
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    this.input = new Input();
    this.renderer = new Renderer(ctx);

    this.level = buildLevel();
    this.tiles = this.level.tiles;
    this.cols = this.level.cols;
    this.rows = this.level.rows;
    this.worldW = this.level.pixelWidth;
    this.worldH = this.level.pixelHeight;

    this.overlay = document.getElementById("overlay")!;
    this.overlayTitle = document.getElementById("overlay-title")!;
    this.overlayText = document.getElementById("overlay-text")!;
    this.startBtn = document.getElementById("start-btn") as HTMLButtonElement;
    this.startBtn.addEventListener("click", () => this.handleStart());
    canvas.addEventListener("pointerdown", () => {
      if (this.state === "ready" || this.state === "gameover" || this.state === "won") {
        this.handleStart();
      }
    });

    this.resetLevel(true);
  }

  // --- SolidMap ---
  solidAt(col: number, row: number): boolean {
    if (col < 0 || col >= this.cols || row < 0) return true; // walls on the sides
    if (row >= this.rows) return false;
    const t = this.tiles[row][col];
    return (
      t === TileKind.Ground ||
      t === TileKind.Brick ||
      t === TileKind.Question ||
      t === TileKind.UsedBlock ||
      t === TileKind.Pipe ||
      t === TileKind.Platform
    );
  }

  private resetLevel(full: boolean): void {
    this.player = new Player(this.level.playerStart.x, this.level.playerStart.y);
    this.enemies = this.level.enemies.map((e) =>
      e.type === "goomba" ? new Goomba(e.x, e.y) : new Koopa(e.x, e.y),
    );
    this.coins = this.level.coins.map((c) => new Coin(c.x, c.y));
    this.powerups = [];
    this.particles = [];
    this.texts = [];
    this.time = START_TIME;
    this.timeAccumulator = 0;
    this.camX = 0;

    if (full) {
      // Rebuild tile + block state from scratch.
      this.tiles = buildLevel().tiles;
      this.level.tiles = this.tiles;
      this.blocks.clear();
      for (const b of this.level.blocks) {
        this.blocks.set(`${b.col},${b.row}`, {
          kind: b.kind,
          item: b.item,
          used: false,
          bump: 0,
        });
      }
    }
  }

  start(): void {
    this.lastTs = performance.now();
    requestAnimationFrame(this.loop);
  }

  private handleStart(): void {
    this.audio.unlock();
    if (this.state === "ready") {
      this.state = "playing";
      this.hideOverlay();
    } else if (this.state === "gameover" || this.state === "won") {
      this.score = 0;
      this.coinCount = 0;
      this.lives = START_LIVES;
      this.resetLevel(true);
      this.state = "playing";
      this.hideOverlay();
    }
  }

  private hideOverlay(): void {
    this.overlay.classList.add("hidden");
  }

  private showOverlay(title: string, text: string, button: string): void {
    this.overlayTitle.textContent = title;
    this.overlayText.textContent = text;
    this.startBtn.textContent = button;
    this.overlay.classList.remove("hidden");
  }

  private loop = (ts: number): void => {
    let dt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    if (dt > 0.1) dt = 0.1; // avoid huge steps after tab switch

    // Global keys.
    if (this.input.wasPressed("start")) this.handleStart();
    if (this.input.wasPressed("restart")) this.requestRestart();
    if (this.input.wasPressed("pause")) this.togglePause();

    if (this.state === "playing" || this.state === "dying") {
      this.accumulator += dt;
      while (this.accumulator >= this.step) {
        this.fixedUpdate(this.step);
        this.accumulator -= this.step;
      }
    }

    this.render();
    this.input.postUpdate();
    requestAnimationFrame(this.loop);
  };

  private togglePause(): void {
    if (this.state === "playing") {
      this.state = "paused";
      this.showOverlay("Paused", "Take a breather.", "Resume (P / Enter)");
    } else if (this.state === "paused") {
      this.state = "playing";
      this.hideOverlay();
    }
  }

  private requestRestart(): void {
    if (this.state === "ready") return;
    this.score = 0;
    this.coinCount = 0;
    this.lives = START_LIVES;
    this.resetLevel(true);
    this.state = "playing";
    this.hideOverlay();
  }

  // --- Simulation -----------------------------------------------------------

  private fixedUpdate(dt: number): void {
    if (this.state === "dying") {
      this.stateTimer -= dt;
      // Death hop animation.
      this.player.vy += 2200 * dt;
      this.player.y += this.player.vy * dt;
      this.updateEffects(dt);
      if (this.stateTimer <= 0) this.afterDeath();
      return;
    }

    this.updateTime(dt);

    const intent = {
      left: this.input.isDown("left"),
      right: this.input.isDown("right"),
      run: this.input.isDown("run"),
      jumpDown: this.input.isDown("jump"),
      jumpPressed: this.input.wasPressed("jump"),
      jumpReleased: this.input.wasReleased("jump"),
    };
    if (intent.jumpPressed) this.audio.play("jump");

    this.player.update(dt, this, intent, this.worldW);
    this.handleBlockBump();

    for (const e of this.enemies) e.update(dt, this);
    for (const p of this.powerups) p.update(dt, this);
    this.updateEffects(dt);

    this.handleCoins();
    this.handlePowerups();
    this.handleEnemyEnemy();
    this.handleEnemyCollisions();

    this.cleanup();

    // Pit death.
    if (this.player.y > this.worldH + 40) this.killPlayer(true);

    // Reaching the flag wins.
    if (this.player.x + this.player.w / 2 >= this.level.flagX) this.win();

    // Camera follow.
    this.camX = clamp(
      this.player.x + this.player.w / 2 - VIEW_W / 2,
      0,
      Math.max(0, this.worldW - VIEW_W),
    );
  }

  private updateTime(dt: number): void {
    this.timeAccumulator += dt;
    if (this.timeAccumulator >= 0.4) {
      this.timeAccumulator -= 0.4;
      this.time -= 1;
      if (this.time <= 0) {
        this.time = 0;
        this.killPlayer(false);
      }
    }
  }

  private updateEffects(dt: number): void {
    for (const p of this.particles) p.update(dt);
    for (const t of this.texts) t.update(dt);
    for (const c of this.coins) c.phase += dt * 6;
  }

  private handleBlockBump(): void {
    const hit = this.player.lastCeiling;
    if (!hit) return;
    const key = `${hit.col},${hit.row}`;
    const block = this.blocks.get(key);
    if (!block) return;

    if (block.kind === "question") {
      if (block.used) {
        this.audio.play("bump");
        return;
      }
      block.used = true;
      block.bump = 0.18;
      this.tiles[hit.row][hit.col] = TileKind.UsedBlock;
      this.spawnBlockItem(hit.col, hit.row, block.item);
    } else {
      // Brick.
      if (this.player.power === "big") {
        this.tiles[hit.row][hit.col] = TileKind.Empty;
        this.blocks.delete(key);
        this.audio.play("stomp");
        this.spawnBrickShards(hit.col, hit.row);
        this.addScore(50, hit.col * TILE + TILE / 2, hit.row * TILE);
      } else {
        block.bump = 0.18;
        this.audio.play("bump");
      }
    }
  }

  private spawnBlockItem(
    col: number,
    row: number,
    item: "coin" | "mushroom" | "star" | "none",
  ): void {
    const x = col * TILE;
    const y = (row - 1) * TILE;
    if (item === "coin") {
      this.collectCoin(x + TILE / 2, y);
      this.audio.play("coin");
    } else if (item === "mushroom") {
      this.powerups.push(new PowerUp(x, y, "mushroom"));
      this.audio.play("powerup");
    } else if (item === "star") {
      this.powerups.push(new PowerUp(x, y, "star"));
      this.audio.play("powerup");
    }
  }

  private spawnBrickShards(col: number, row: number): void {
    const cx = col * TILE + TILE / 2;
    const cy = row * TILE + TILE / 2;
    for (let i = 0; i < 6; i++) {
      this.particles.push(
        new Particle(
          cx,
          cy,
          (Math.random() - 0.5) * 220,
          -200 - Math.random() * 160,
          0.7,
          "#c5611a",
          5,
        ),
      );
    }
  }

  private handleCoins(): void {
    for (const c of this.coins) {
      if (!c.alive) continue;
      if (aabb(this.player, c)) {
        c.alive = false;
        this.collectCoin(c.x + c.w / 2, c.y);
        this.audio.play("coin");
      }
    }
  }

  private collectCoin(x: number, y: number): void {
    this.coinCount += 1;
    this.score += 200;
    this.texts.push(new FloatingText(x, y, "200"));
    if (this.coinCount >= 100) {
      this.coinCount -= 100;
      this.lives += 1;
      this.audio.play("oneup");
      this.texts.push(new FloatingText(x, y - 18, "1UP"));
    }
  }

  private addScore(amount: number, x: number, y: number): void {
    this.score += amount;
    this.texts.push(new FloatingText(x, y, String(amount)));
  }

  private handlePowerups(): void {
    for (const p of this.powerups) {
      if (!p.alive) continue;
      if (aabb(this.player, p)) {
        p.alive = false;
        if (p.kind === "mushroom") {
          if (this.player.power === "small") this.player.setBig(true);
          this.addScore(1000, p.x, p.y);
          this.audio.play("powerup");
        } else {
          this.player.invincibleTimer = 9;
          this.addScore(1000, p.x, p.y);
          this.audio.play("powerup");
        }
      }
    }
  }

  private handleEnemyEnemy(): void {
    // A sliding koopa shell wipes out other enemies.
    for (const shell of this.enemies) {
      if (!(shell instanceof Koopa) || shell.state !== "slide" || !shell.alive)
        continue;
      for (const other of this.enemies) {
        if (other === shell || !other.alive || other.dying > 0) continue;
        if (aabb(shell, other)) {
          other.alive = false;
          other.dying = 0.5;
          other.vy = -260;
          this.addScore(100, other.x, other.y);
          this.audio.play("stomp");
        }
      }
    }
  }

  private handleEnemyCollisions(): void {
    const p = this.player;
    for (const e of this.enemies) {
      if (!e.alive || e.dying > 0) continue;
      if (!aabb(p, e)) continue;

      const stomping = p.vy > 0 && p.y + p.h - e.y < 20;

      if (p.invincible) {
        e.alive = false;
        e.dying = 0.5;
        e.vy = -260;
        this.addScore(100, e.x, e.y);
        this.audio.play("stomp");
        continue;
      }

      if (e instanceof Koopa) {
        this.resolveKoopa(e, stomping);
        continue;
      }

      // Goomba.
      if (stomping) {
        e.alive = false;
        e.dying = 0.45;
        p.bounce();
        this.addScore(100, e.x, e.y);
        this.audio.play("stomp");
      } else {
        this.hurtPlayer();
      }
    }
  }

  private resolveKoopa(k: Koopa, stomping: boolean): void {
    const p = this.player;
    const dir = p.x + p.w / 2 < k.x + k.w / 2 ? 1 : -1;
    if (stomping) {
      if (k.state === "walk") {
        k.toShell();
        p.bounce();
        this.addScore(100, k.x, k.y);
        this.audio.play("stomp");
      } else if (k.state === "slide") {
        k.state = "shell";
        k.vx = 0;
        p.bounce();
        this.audio.play("stomp");
      } else {
        // idle shell -> kick by stomping
        k.kick(dir as 1 | -1);
        p.bounce();
        this.audio.play("bump");
      }
      return;
    }

    if (k.state === "shell") {
      // Side contact with an idle shell kicks it.
      k.kick(dir as 1 | -1);
      this.audio.play("bump");
    } else {
      this.hurtPlayer();
    }
  }

  private hurtPlayer(): void {
    const p = this.player;
    if (p.invincible || p.hurtTimer > 0) return;
    if (p.power === "big") {
      p.setBig(false);
      p.hurtTimer = 2;
      this.audio.play("bump");
    } else {
      this.killPlayer(false);
    }
  }

  private killPlayer(_pit: boolean): void {
    if (this.state !== "playing") return;
    this.lives -= 1;
    this.audio.play("die");
    this.state = "dying";
    this.stateTimer = 1.5;
    this.player.alive = false;
    this.player.vy = -560;
  }

  private afterDeath(): void {
    if (this.lives <= 0) {
      this.state = "gameover";
      this.showOverlay(
        "Game Over",
        `Final score: ${this.score}`,
        "Play Again (Enter)",
      );
      return;
    }
    this.resetLevel(false);
    this.state = "playing";
  }

  private win(): void {
    if (this.state !== "playing") return;
    this.state = "won";
    this.score += this.time * 50;
    this.audio.play("flag");
    this.showOverlay(
      "Level Clear!",
      `You reached the flag! Score: ${this.score} (+${this.time * 50} time bonus)`,
      "Play Again (Enter)",
    );
  }

  private cleanup(): void {
    this.coins = this.coins.filter((c) => c.alive);
    this.powerups = this.powerups.filter((p) => p.alive && p.y < this.worldH + 60);
    this.enemies = this.enemies.filter(
      (e) => (e.alive || e.dying > 0) && e.y < this.worldH + 80,
    );
    this.particles = this.particles.filter((p) => p.life > 0);
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const [, b] of this.blocks) if (b.bump > 0) b.bump -= this.step;
  }

  // --- Render ---------------------------------------------------------------

  private render(): void {
    this.renderer.draw(this);
  }

  // Accessors used by the renderer.
  get tileGrid(): TileKind[][] {
    return this.tiles;
  }
  getBlock(col: number, row: number): BlockState | undefined {
    return this.blocks.get(`${col},${row}`);
  }
  get levelData(): LevelData {
    return this.level;
  }
  get viewW(): number {
    return VIEW_W;
  }
  get viewH(): number {
    return VIEW_H;
  }
}
