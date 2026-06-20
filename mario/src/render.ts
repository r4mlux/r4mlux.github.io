import { Koopa, Player, type Enemy } from "./entities";
import { TILE, TileKind } from "./types";
import type { Game } from "./game";

export class Renderer {
  constructor(private ctx: CanvasRenderingContext2D) {}

  draw(game: Game): void {
    const ctx = this.ctx;
    this.drawBackground(game);

    ctx.save();
    ctx.translate(-Math.round(game.camX), 0);

    this.drawTiles(game);
    this.drawFlag(game);
    this.drawCastle(game);
    this.drawCoins(game);
    this.drawPowerups(game);
    this.drawEnemies(game);
    if (game.player.alive || game.state === "dying") this.drawPlayer(game.player, game);
    this.drawParticles(game);
    this.drawTexts(game);

    ctx.restore();

    this.drawHud(game);
  }

  private drawBackground(game: Game): void {
    const ctx = this.ctx;
    const { viewW, viewH } = game;
    const sky = ctx.createLinearGradient(0, 0, 0, viewH);
    sky.addColorStop(0, "#5c94fc");
    sky.addColorStop(1, "#a4c8ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewW, viewH);

    const par = game.camX * 0.3;
    // Rolling hills.
    ctx.fillStyle = "#3fa34d";
    for (let i = -1; i < 6; i++) {
      const hx = ((i * 360 - (par % 360)) + 720) % 1080 - 180;
      this.hill(hx, viewH - 64, 150);
    }
    // Clouds.
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    const cpar = game.camX * 0.15;
    for (let i = -1; i < 6; i++) {
      const cx = ((i * 300 - (cpar % 300)) + 600) % 1200 - 200;
      this.cloud(cx, 60 + (i % 2) * 40);
    }
  }

  private hill(x: number, baseY: number, r: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x - r, baseY);
    ctx.quadraticCurveTo(x, baseY - r, x + r, baseY);
    ctx.closePath();
    ctx.fill();
  }

  private cloud(x: number, y: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.arc(x + 22, y + 4, 22, 0, Math.PI * 2);
    ctx.arc(x + 48, y, 18, 0, Math.PI * 2);
    ctx.arc(x + 24, y - 10, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawTiles(game: Game): void {
    const grid = game.tileGrid;
    const startCol = Math.max(0, Math.floor(game.camX / TILE) - 1);
    const endCol = Math.min(game.cols - 1, Math.ceil((game.camX + game.viewW) / TILE) + 1);

    for (let row = 0; row < game.rows; row++) {
      for (let col = startCol; col <= endCol; col++) {
        const t = grid[row][col];
        if (t === TileKind.Empty) continue;
        const block = game.getBlock(col, row);
        const bump = block && block.bump > 0 ? -6 : 0;
        const x = col * TILE;
        const y = row * TILE + bump;
        switch (t) {
          case TileKind.Ground:
            this.ground(x, y, !this.isSolidGrid(grid, col, row - 1, game));
            break;
          case TileKind.Brick:
            this.brick(x, y);
            break;
          case TileKind.Question:
            this.question(x, y);
            break;
          case TileKind.UsedBlock:
            this.usedBlock(x, y);
            break;
          case TileKind.Pipe:
            this.pipe(x, y, !this.isSolidGrid(grid, col, row - 1, game), col, grid);
            break;
          case TileKind.Platform:
            this.platform(x, y);
            break;
          default:
            break;
        }
      }
    }
  }

  private isSolidGrid(grid: TileKind[][], col: number, row: number, game: Game): boolean {
    if (row < 0 || row >= game.rows || col < 0 || col >= game.cols) return false;
    return grid[row][col] !== TileKind.Empty;
  }

  private ground(x: number, y: number, top: boolean): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#7a4a1e";
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = "#000000";
    ctx.globalAlpha = 0.12;
    ctx.fillRect(x, y, TILE, 2);
    ctx.fillRect(x, y, 2, TILE);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#5e3514";
    ctx.fillRect(x + 4, y + 8, 8, 6);
    ctx.fillRect(x + 18, y + 18, 8, 6);
    if (top) {
      ctx.fillStyle = "#3fa34d";
      ctx.fillRect(x, y, TILE, 8);
      ctx.fillStyle = "#2f7d39";
      ctx.fillRect(x, y + 6, TILE, 2);
    }
  }

  private brick(x: number, y: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#c5611a";
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = "#7a370d";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
    ctx.beginPath();
    ctx.moveTo(x, y + TILE / 2);
    ctx.lineTo(x + TILE, y + TILE / 2);
    ctx.moveTo(x + TILE / 2, y);
    ctx.lineTo(x + TILE / 2, y + TILE / 2);
    ctx.moveTo(x + TILE / 4, y + TILE / 2);
    ctx.lineTo(x + TILE / 4, y + TILE);
    ctx.moveTo(x + (3 * TILE) / 4, y + TILE / 2);
    ctx.lineTo(x + (3 * TILE) / 4, y + TILE);
    ctx.stroke();
  }

  private question(x: number, y: number): void {
    const ctx = this.ctx;
    const t = performance.now() / 300;
    const glow = 0.75 + 0.25 * Math.sin(t);
    ctx.fillStyle = `rgba(247,180,12,${glow})`;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = "#9a5b00";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
    ctx.fillStyle = "#fff";
    ctx.fillRect(x + 4, y + 4, 3, 3);
    ctx.fillRect(x + TILE - 7, y + 4, 3, 3);
    ctx.fillRect(x + 4, y + TILE - 7, 3, 3);
    ctx.fillRect(x + TILE - 7, y + TILE - 7, 3, 3);
    ctx.fillStyle = "#7a4a00";
    ctx.font = "bold 20px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", x + TILE / 2, y + TILE / 2 + 1);
  }

  private usedBlock(x: number, y: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#9a6a2e";
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = "#5e3a12";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
  }

  private pipe(
    x: number,
    y: number,
    top: boolean,
    col: number,
    grid: TileKind[][],
  ): void {
    const ctx = this.ctx;
    const leftIsPipe = col > 0 && grid[Math.floor(y / TILE)] && grid[Math.floor(y / TILE)][col - 1] === TileKind.Pipe;
    ctx.fillStyle = "#2fa028";
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = "#1f7a1c";
    ctx.fillRect(x, y, 4, TILE);
    ctx.fillStyle = "#7be06f";
    ctx.fillRect(x + TILE - 8, y, 4, TILE);
    if (top) {
      ctx.fillStyle = "#2fa028";
      const lip = leftIsPipe ? x - 4 : x - 2;
      ctx.fillRect(lip, y - 6, TILE + 6, 8);
      ctx.fillStyle = "#1f7a1c";
      ctx.fillRect(lip, y, TILE + 6, 2);
    }
  }

  private platform(x: number, y: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#e08a2a";
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = "#b56a14";
    ctx.fillRect(x, y + TILE - 8, TILE, 8);
    ctx.fillStyle = "#fff3d6";
    ctx.fillRect(x + 6, y + 6, 4, 4);
    ctx.fillRect(x + TILE - 10, y + 6, 4, 4);
  }

  private drawFlag(game: Game): void {
    const ctx = this.ctx;
    const { flagX, flagTopRow } = game.levelData;
    const topY = flagTopRow * TILE;
    const baseY = 12 * TILE;
    const poleX = flagX + TILE / 2;
    // Pole.
    ctx.fillStyle = "#bdbdbd";
    ctx.fillRect(poleX - 2, topY, 4, baseY - topY);
    // Ball on top.
    ctx.fillStyle = "#e8e8e8";
    ctx.beginPath();
    ctx.arc(poleX, topY - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    // Flag triangle.
    ctx.fillStyle = "#2fa028";
    ctx.beginPath();
    ctx.moveTo(poleX, topY + 6);
    ctx.lineTo(poleX - 34, topY + 18);
    ctx.lineTo(poleX, topY + 30);
    ctx.closePath();
    ctx.fill();
  }

  private drawCastle(game: Game): void {
    const ctx = this.ctx;
    const x = game.levelData.castleX;
    const baseY = 12 * TILE;
    const w = TILE * 4;
    const h = TILE * 4;
    ctx.fillStyle = "#9a6a2e";
    ctx.fillRect(x, baseY - h, w, h);
    // Battlements.
    ctx.fillStyle = "#9a6a2e";
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(x + i * (w / 5), baseY - h - 12, w / 5 - 6, 12);
    }
    // Door.
    ctx.fillStyle = "#2a1a06";
    ctx.fillRect(x + w / 2 - 14, baseY - 44, 28, 44);
    // Window.
    ctx.fillStyle = "#1b1004";
    ctx.fillRect(x + w / 2 - 8, baseY - h + 16, 16, 16);
  }

  private drawCoins(game: Game): void {
    const ctx = this.ctx;
    for (const c of game.coins) {
      if (!c.alive) continue;
      const sx = Math.abs(Math.cos(c.phase));
      const cx = c.x + c.w / 2;
      ctx.save();
      ctx.translate(cx, c.y + c.h / 2);
      ctx.scale(sx, 1);
      ctx.fillStyle = "#ffd23f";
      ctx.beginPath();
      ctx.ellipse(0, 0, c.w / 2, c.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b5790a";
      ctx.fillRect(-2, -c.h / 4, 4, c.h / 2);
      ctx.restore();
    }
  }

  private drawPowerups(game: Game): void {
    const ctx = this.ctx;
    for (const p of game.powerups) {
      if (!p.alive) continue;
      if (p.kind === "mushroom") {
        ctx.fillStyle = "#e53935";
        ctx.beginPath();
        ctx.arc(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillRect(p.x + 4, p.y + 4, 5, 5);
        ctx.fillRect(p.x + p.w - 9, p.y + 4, 5, 5);
        ctx.fillStyle = "#ffe0b2";
        ctx.fillRect(p.x + 4, p.y + p.h / 2, p.w - 8, p.h / 2 - 2);
        ctx.fillStyle = "#000";
        ctx.fillRect(p.x + 8, p.y + p.h - 9, 3, 3);
        ctx.fillRect(p.x + p.w - 11, p.y + p.h - 9, 3, 3);
      } else {
        this.star(p.x + p.w / 2, p.y + p.h / 2, p.w / 2 + 2);
      }
    }
  }

  private star(cx: number, cy: number, r: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#ffe23f";
    ctx.strokeStyle = "#caa400";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (-Math.PI / 2) + (i * 2 * Math.PI) / 5;
      const a2 = a + Math.PI / 5;
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a2) * r * 0.45, cy + Math.sin(a2) * r * 0.45);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private drawEnemies(game: Game): void {
    for (const e of game.enemies) this.drawEnemy(e);
  }

  private drawEnemy(e: Enemy): void {
    const ctx = this.ctx;
    if (e.dying > 0 && !e.alive && !(e instanceof Koopa)) {
      // Squashed goomba.
      ctx.fillStyle = "#8a5a2b";
      ctx.fillRect(e.x, e.y + e.h - 8, e.w, 8);
      return;
    }
    if (e instanceof Koopa) {
      this.drawKoopa(e);
      return;
    }
    // Goomba.
    const wob = Math.sin(performance.now() / 120) * 1.5;
    ctx.fillStyle = "#8a5a2b";
    ctx.beginPath();
    ctx.arc(e.x + e.w / 2, e.y + e.h / 2 + 2, e.w / 2, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(e.x, e.y + e.h / 2, e.w, e.h / 2 - 2);
    ctx.fillStyle = "#3a2410";
    ctx.fillRect(e.x + 2, e.y + e.h - 5, 7, 5 + wob);
    ctx.fillRect(e.x + e.w - 9, e.y + e.h - 5, 7, 5 - wob);
    ctx.fillStyle = "#fff";
    ctx.fillRect(e.x + 6, e.y + 8, 5, 7);
    ctx.fillRect(e.x + e.w - 11, e.y + 8, 5, 7);
    ctx.fillStyle = "#000";
    ctx.fillRect(e.x + 8, e.y + 10, 2, 4);
    ctx.fillRect(e.x + e.w - 9, e.y + 10, 2, 4);
  }

  private drawKoopa(k: Koopa): void {
    const ctx = this.ctx;
    if (k.state === "shell" || k.state === "slide") {
      ctx.fillStyle = "#2fa028";
      ctx.beginPath();
      ctx.ellipse(k.x + k.w / 2, k.y + k.h / 2, k.w / 2, k.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1f7a1c";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#d6f5b0";
      ctx.beginPath();
      ctx.ellipse(k.x + k.w / 2, k.y + k.h / 2, k.w / 4, k.h / 4, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Walking koopa.
    ctx.fillStyle = "#2fa028";
    ctx.fillRect(k.x + 4, k.y + 6, k.w - 8, k.h - 12);
    ctx.fillStyle = "#ffd27f";
    const headX = k.vx >= 0 ? k.x + k.w - 8 : k.x;
    ctx.fillRect(headX, k.y, 8, 12);
    ctx.fillStyle = "#000";
    ctx.fillRect(headX + (k.vx >= 0 ? 1 : 4), k.y + 3, 2, 2);
    ctx.fillStyle = "#ffb300";
    ctx.fillRect(k.x + 4, k.y + k.h - 6, 5, 6);
    ctx.fillRect(k.x + k.w - 9, k.y + k.h - 6, 5, 6);
  }

  private drawPlayer(p: Player, game: Game): void {
    const ctx = this.ctx;
    // Blink while temporarily invulnerable.
    if ((p.hurtTimer > 0 || p.invincible) && Math.floor(performance.now() / 80) % 2 === 0) {
      if (p.hurtTimer > 0 && !p.invincible) return;
    }
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y);
    if (p.facing < 0) ctx.scale(-1, 1);
    ctx.translate(-p.w / 2, 0);

    const star = p.invincible;
    const hue = star ? (Math.floor(performance.now() / 80) % 6) * 60 : 0;
    const shirt = star ? `hsl(${hue},80%,55%)` : "#e53935";
    const overalls = star ? `hsl(${(hue + 180) % 360},80%,45%)` : "#2156c4";
    const skin = "#ffccaa";

    const big = p.power === "big";
    const w = p.w;
    const h = p.h;
    const legSwing = Math.sin(p.walkPhase) * (game.state === "playing" ? 1 : 0);

    if (big) {
      // Hat.
      ctx.fillStyle = shirt;
      ctx.fillRect(2, 0, w - 4, 7);
      ctx.fillRect(w - 12, 2, 12, 5);
      // Face.
      ctx.fillStyle = skin;
      ctx.fillRect(4, 7, w - 6, 11);
      // Eye.
      ctx.fillStyle = "#000";
      ctx.fillRect(w - 9, 10, 2, 4);
      // Shirt + overalls.
      ctx.fillStyle = shirt;
      ctx.fillRect(2, 18, w - 4, 12);
      ctx.fillStyle = overalls;
      ctx.fillRect(3, 26, w - 6, 18);
      // Legs.
      ctx.fillStyle = overalls;
      ctx.fillRect(4, 44, 7, h - 44 - 4 + legSwing * 2);
      ctx.fillRect(w - 11, 44, 7, h - 44 - 4 - legSwing * 2);
      ctx.fillStyle = "#5a2d0c";
      ctx.fillRect(3, h - 5, 9, 5);
      ctx.fillRect(w - 12, h - 5, 9, 5);
    } else {
      ctx.fillStyle = shirt;
      ctx.fillRect(2, 0, w - 4, 6);
      ctx.fillRect(w - 11, 1, 10, 5);
      ctx.fillStyle = skin;
      ctx.fillRect(4, 6, w - 6, 8);
      ctx.fillStyle = "#000";
      ctx.fillRect(w - 9, 8, 2, 3);
      ctx.fillStyle = overalls;
      ctx.fillRect(3, 14, w - 6, 9);
      ctx.fillStyle = shirt;
      ctx.fillRect(2, 14, 4, 6);
      ctx.fillRect(w - 6, 14, 4, 6);
      ctx.fillStyle = "#5a2d0c";
      ctx.fillRect(3, h - 5, 8, 5 + legSwing);
      ctx.fillRect(w - 11, h - 5, 8, 5 - legSwing);
    }
    ctx.restore();
  }

  private drawParticles(game: Game): void {
    const ctx = this.ctx;
    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  private drawTexts(game: Game): void {
    const ctx = this.ctx;
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const t of game.texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
      ctx.fillStyle = "#fff";
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawHud(game: Game): void {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.fillRect(0, 0, game.viewW, 30);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`SCORE ${String(game.score).padStart(6, "0")}`, 12, 16);
    ctx.fillStyle = "#ffd23f";
    ctx.fillText(`●`, 250, 16);
    ctx.fillStyle = "#fff";
    ctx.fillText(`x${String(game.coinCount).padStart(2, "0")}`, 266, 16);
    ctx.textAlign = "center";
    ctx.fillText("WORLD 1-1", game.viewW / 2, 16);
    ctx.textAlign = "right";
    ctx.fillText(`TIME ${String(game.time).padStart(3, "0")}`, game.viewW - 12, 16);
    ctx.fillText(`LIVES x${game.lives}`, game.viewW - 120, 16);
  }
}
