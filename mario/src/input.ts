export type Action = "left" | "right" | "jump" | "run" | "pause" | "restart" | "start";

const KEY_MAP: Record<string, Action> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "jump",
  KeyW: "jump",
  Space: "jump",
  ShiftLeft: "run",
  ShiftRight: "run",
  KeyP: "pause",
  KeyR: "restart",
  Enter: "start",
};

export class Input {
  private down = new Set<Action>();
  private pressed = new Set<Action>();
  private released = new Set<Action>();

  constructor(target: Window = window) {
    target.addEventListener("keydown", (e) => {
      const action = KEY_MAP[e.code];
      if (!action) return;
      // Prevent the page from scrolling on arrows / space.
      if (
        e.code === "Space" ||
        e.code.startsWith("Arrow")
      ) {
        e.preventDefault();
      }
      if (!this.down.has(action)) this.pressed.add(action);
      this.down.add(action);
    });

    target.addEventListener("keyup", (e) => {
      const action = KEY_MAP[e.code];
      if (!action) return;
      this.down.delete(action);
      this.released.add(action);
    });
  }

  isDown(action: Action): boolean {
    return this.down.has(action);
  }

  /** True only on the frame the key went down. */
  wasPressed(action: Action): boolean {
    return this.pressed.has(action);
  }

  wasReleased(action: Action): boolean {
    return this.released.has(action);
  }

  /** Call at the very end of each frame to reset edge state. */
  postUpdate(): void {
    this.pressed.clear();
    this.released.clear();
  }
}
