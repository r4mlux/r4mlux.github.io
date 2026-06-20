# Super Canvas Bros

A fully playable Mario Bros style platformer built with **Vite + TypeScript + HTML5 Canvas**. No game-engine or asset dependencies — all graphics are drawn on the canvas and all sound effects are synthesized with the Web Audio API.

## Features

- Side-scrolling level with a camera that follows the player
- Responsive platforming physics: acceleration/friction, run button, variable-height jumps, coyote-time and jump buffering
- Enemies: **Goombas** (stomp to defeat) and **Koopas** (stomp into a shell, then kick the shell to wipe out other enemies)
- Power-ups: **Mushroom** (grow big, take an extra hit) and **Star** (temporary invincibility)
- Interactive blocks: **? blocks** (coins / mushroom / star), breakable **bricks** (smash when big), and **pipes**
- Coins, score, a 100-coin **1-UP**, lives, countdown timer and a **flagpole** goal with a time bonus
- Pits, death/respawn, game-over and level-clear states, pause and restart
- Title / pause / win / game-over overlays and an on-canvas HUD

## Controls

| Action | Keys |
| --- | --- |
| Move | `←` `→` or `A` `D` |
| Jump | `Space`, `↑` or `W` |
| Run | `Shift` |
| Pause | `P` |
| Restart | `R` |
| Start / confirm | `Enter` or click |

## Develop & build

```sh
cd mario
npm install
npm run dev      # local dev server with hot reload
npm run build    # type-check + production build into mario/dist
npm run preview  # serve the production build locally
```

The build uses a relative base path (`base: "./"`), so the contents of `mario/dist` can be served from any path — open `dist/index.html` directly, host it standalone, or drop it under a subfolder.
