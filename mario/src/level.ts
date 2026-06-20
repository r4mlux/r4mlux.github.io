import { TILE, TileKind } from "./types";

export interface EntitySpawn {
  type: "goomba" | "koopa";
  x: number;
  y: number;
}

export interface CoinSpawn {
  x: number;
  y: number;
}

export type BlockItem = "coin" | "mushroom" | "star" | "none";

export interface BlockSpawn {
  col: number;
  row: number;
  kind: "question" | "brick";
  item: BlockItem;
}

export interface LevelData {
  tiles: TileKind[][];
  rows: number;
  cols: number;
  pixelWidth: number;
  pixelHeight: number;
  playerStart: { x: number; y: number };
  flagX: number;
  flagTopRow: number;
  castleX: number;
  enemies: EntitySpawn[];
  coins: CoinSpawn[];
  blocks: BlockSpawn[];
}

const ROWS = 14;

// Two-tile-thick ground with three pits (gaps the player must jump).
const GROUND =
  "X".repeat(40) +
  "   " +
  "X".repeat(30) +
  "  " +
  "X".repeat(28) +
  "   " +
  "X".repeat(40) +
  "XXXXXXXX";

const WIDTH = GROUND.length;

function blankRow(): string[] {
  return new Array<string>(WIDTH).fill(" ");
}

function set(row: string[], col: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    if (col + i >= 0 && col + i < WIDTH) row[col + i] = str[i];
  }
}

/** Build a solid staircase whose steps rise to the right. */
function stairs(
  grid: string[][],
  startCol: number,
  steps: number,
  groundRow: number,
): void {
  for (let s = 0; s < steps; s++) {
    const col = startCol + s;
    for (let r = groundRow - s; r <= groundRow; r++) {
      grid[r][col] = "X";
    }
  }
}

function buildCharGrid(): string[][] {
  const grid: string[][] = [];
  for (let r = 0; r < ROWS; r++) grid.push(blankRow());

  // Ground occupies the bottom two rows (rows 12 and 13).
  grid[12] = GROUND.split("");
  grid[13] = GROUND.split("");

  // Player start.
  set(grid[11], 2, "S");

  // Intro coins + blocks.
  set(grid[9], 6, "ooo");
  set(grid[8], 7, "?");
  set(grid[8], 11, "#");
  set(grid[8], 12, "M"); // mushroom
  set(grid[8], 13, "#");

  set(grid[11], 16, "g"); // goomba

  // Pipes of growing height.
  grid[10][20] = "p";
  grid[11][20] = "p";
  grid[10][21] = "p";
  grid[11][21] = "p";

  set(grid[11], 26, "g");

  grid[9][30] = "p";
  grid[10][30] = "p";
  grid[11][30] = "p";
  grid[9][31] = "p";
  grid[10][31] = "p";
  grid[11][31] = "p";

  // Brick/question row with coins above.
  set(grid[7], 34, "#?#?#");
  set(grid[5], 35, "ooo");
  set(grid[11], 38, "g");

  // Coin arc over the first pit (cols 40-42).
  set(grid[8], 40, "ooo");

  // After the pit.
  set(grid[11], 46, "k"); // koopa

  // High-reward star block.
  set(grid[4], 50, "!");

  // Pyramid staircase up, then the second pit (cols 73-74).
  stairs(grid, 62, 4, 11);

  // Floating platform with coins after the pit.
  set(grid[7], 77, "===");
  set(grid[5], 77, "ooo");
  set(grid[11], 82, "k");
  set(grid[8], 85, "?M?");

  // Brick cluster + goombas.
  set(grid[7], 90, "#####");
  set(grid[11], 92, "g");
  set(grid[11], 96, "g");
  set(grid[5], 92, "ooo");

  // Coin arc over the third pit (cols 103-105).
  set(grid[7], 103, "ooo");

  // Final ascending staircase toward the flag.
  stairs(grid, 118, 6, 11);

  // Flagpole near the end.
  set(grid[3], 132, "F");

  return grid;
}

export function buildLevel(): LevelData {
  const grid = buildCharGrid();
  const rows = grid.length;
  const cols = WIDTH;

  const tiles: TileKind[][] = [];
  for (let r = 0; r < rows; r++) {
    tiles.push(new Array<TileKind>(cols).fill(TileKind.Empty));
  }

  const enemies: EntitySpawn[] = [];
  const coins: CoinSpawn[] = [];
  const blocks: BlockSpawn[] = [];
  let playerStart = { x: TILE * 2, y: TILE * 11 };
  let flagX = (cols - 6) * TILE;
  let flagTopRow = 3;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = grid[r][c];
      const px = c * TILE;
      const py = r * TILE;
      switch (ch) {
        case "X":
          tiles[r][c] = TileKind.Ground;
          break;
        case "p":
          tiles[r][c] = TileKind.Pipe;
          break;
        case "=":
          tiles[r][c] = TileKind.Platform;
          break;
        case "#":
          tiles[r][c] = TileKind.Brick;
          blocks.push({ col: c, row: r, kind: "brick", item: "none" });
          break;
        case "?":
          tiles[r][c] = TileKind.Question;
          blocks.push({ col: c, row: r, kind: "question", item: "coin" });
          break;
        case "M":
          tiles[r][c] = TileKind.Question;
          blocks.push({ col: c, row: r, kind: "question", item: "mushroom" });
          break;
        case "!":
          tiles[r][c] = TileKind.Question;
          blocks.push({ col: c, row: r, kind: "question", item: "star" });
          break;
        case "o":
          coins.push({ x: px + TILE / 2, y: py + TILE / 2 });
          break;
        case "g":
          enemies.push({ type: "goomba", x: px, y: py });
          break;
        case "k":
          enemies.push({ type: "koopa", x: px, y: py });
          break;
        case "S":
          playerStart = { x: px, y: py };
          break;
        case "F":
          flagX = px;
          flagTopRow = r;
          break;
        default:
          break;
      }
    }
  }

  return {
    tiles,
    rows,
    cols,
    pixelWidth: cols * TILE,
    pixelHeight: rows * TILE,
    playerStart,
    flagX,
    flagTopRow,
    castleX: flagX + TILE * 6,
    enemies,
    coins,
    blocks,
  };
}
