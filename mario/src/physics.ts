import { TILE, clamp } from "./types";

export interface SolidMap {
  cols: number;
  rows: number;
  solidAt(col: number, row: number): boolean;
}

export interface Body {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}

export interface Collisions {
  onGround: boolean;
  hitCeiling: boolean;
  hitLeft: boolean;
  hitRight: boolean;
  /** Tile column/row that was hit from below (for bumping blocks). -1 if none. */
  ceilingCol: number;
  ceilingRow: number;
}

function range(min: number, max: number): [number, number] {
  return [Math.floor(min), Math.floor(max)];
}

/**
 * Move a body by its velocity over dt seconds, resolving against solid tiles.
 * X axis is resolved first, then Y, which keeps wall/ground handling stable.
 */
export function moveAndCollide(body: Body, dt: number, map: SolidMap): Collisions {
  const c: Collisions = {
    onGround: false,
    hitCeiling: false,
    hitLeft: false,
    hitRight: false,
    ceilingCol: -1,
    ceilingRow: -1,
  };

  // --- Horizontal ---
  body.x += body.vx * dt;
  {
    const [rTop, rBottom] = range(body.y / TILE, (body.y + body.h - 1) / TILE);
    if (body.vx > 0) {
      const col = Math.floor((body.x + body.w - 1) / TILE);
      for (let row = rTop; row <= rBottom; row++) {
        if (map.solidAt(col, row)) {
          body.x = col * TILE - body.w;
          body.vx = 0;
          c.hitRight = true;
          break;
        }
      }
    } else if (body.vx < 0) {
      const col = Math.floor(body.x / TILE);
      for (let row = rTop; row <= rBottom; row++) {
        if (map.solidAt(col, row)) {
          body.x = (col + 1) * TILE;
          body.vx = 0;
          c.hitLeft = true;
          break;
        }
      }
    }
  }

  // --- Vertical ---
  body.y += body.vy * dt;
  {
    const [cLeft, cRight] = range(body.x / TILE, (body.x + body.w - 1) / TILE);
    if (body.vy > 0) {
      const row = Math.floor((body.y + body.h - 1) / TILE);
      for (let col = cLeft; col <= cRight; col++) {
        if (map.solidAt(col, row)) {
          body.y = row * TILE - body.h;
          body.vy = 0;
          c.onGround = true;
          break;
        }
      }
    } else if (body.vy < 0) {
      const row = Math.floor(body.y / TILE);
      for (let col = cLeft; col <= cRight; col++) {
        if (map.solidAt(col, row)) {
          body.y = (row + 1) * TILE;
          body.vy = 0;
          c.hitCeiling = true;
          c.ceilingCol = col;
          c.ceilingRow = row;
          break;
        }
      }
    }
  }

  return c;
}

export function clampToWorld(body: Body, worldW: number): void {
  body.x = clamp(body.x, 0, worldW - body.w);
  if (body.x <= 0 || body.x >= worldW - body.w) body.vx = 0;
}
