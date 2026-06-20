// Tiny synthesized sound effects using the Web Audio API so the game needs
// no binary asset files. Each effect is a short oscillator envelope.
type SfxName =
  | "jump"
  | "coin"
  | "stomp"
  | "powerup"
  | "bump"
  | "die"
  | "flag"
  | "oneup";

export class Audio {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  /** Browsers require a user gesture before audio can start. */
  unlock(): void {
    this.ensure();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    sweepTo?: number,
  ): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (sweepTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(1, sweepTo),
        now + duration,
      );
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(name: SfxName): void {
    switch (name) {
      case "jump":
        this.tone(330, 0.16, "square", 0.18, 720);
        break;
      case "coin":
        this.tone(988, 0.07, "square", 0.16);
        window.setTimeout(() => this.tone(1319, 0.12, "square", 0.16), 70);
        break;
      case "stomp":
        this.tone(220, 0.12, "square", 0.2, 90);
        break;
      case "bump":
        this.tone(160, 0.08, "square", 0.18, 110);
        break;
      case "powerup":
        this.tone(523, 0.08, "square", 0.18);
        window.setTimeout(() => this.tone(659, 0.08, "square", 0.18), 80);
        window.setTimeout(() => this.tone(784, 0.12, "square", 0.18), 160);
        break;
      case "oneup":
        this.tone(659, 0.1, "square", 0.18);
        window.setTimeout(() => this.tone(988, 0.16, "square", 0.18), 100);
        break;
      case "flag":
        this.tone(392, 0.12, "square", 0.18);
        window.setTimeout(() => this.tone(523, 0.12, "square", 0.18), 120);
        window.setTimeout(() => this.tone(784, 0.2, "square", 0.18), 240);
        break;
      case "die":
        this.tone(392, 0.2, "square", 0.2, 160);
        window.setTimeout(() => this.tone(180, 0.4, "square", 0.2, 80), 200);
        break;
    }
  }
}
