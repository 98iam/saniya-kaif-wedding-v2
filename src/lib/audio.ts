import { Howl } from "howler";

/**
 * Plays the romantic wedding instrumental (public/audio/wedding-theme.mp3)
 * via Howler.js with smooth fade-in/out and mobile-safe user-gesture start,
 * plus a soft harp chime on envelope open.
 */
class WeddingAudioEngine {
  private ctx: AudioContext | null = null;
  private music: Howl | null = null;
  private isPlaying = false;

  constructor() {
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (!this.music) return;
        if (document.hidden && this.isPlaying) {
          this.music.pause();
        } else if (!document.hidden && this.isPlaying && !this.music.playing()) {
          this.music.play();
        }
      });
    }
  }

  private ensureMusic(): Howl {
    if (!this.music) {
      this.music = new Howl({
        src: ["audio/wedding-theme.mp3"],
        loop: true,
        volume: 0,
        html5: true,
        preload: true,
      });
    }
    return this.music;
  }

  public playOpenChime() {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      const notes = [392.0, 493.88, 587.33, 783.99];
      notes.forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.0001, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.09 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 1.1);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 1.2);
      });
    } catch {
      // Ignore if AudioContext unavailable
    }
  }

  public startAmbient() {
    const sound = this.ensureMusic();
    this.isPlaying = true;
    if (!sound.playing()) {
      sound.play();
    }
    sound.fade(sound.volume(), 0.48, 1200);
  }

  public stopAmbient() {
    this.isPlaying = false;
    if (!this.music) return;
    const sound = this.music;
    sound.fade(sound.volume(), 0, 450);
    window.setTimeout(() => {
      if (!this.isPlaying) {
        sound.pause();
      }
    }, 480);
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stopAmbient();
      return false;
    }
    this.startAmbient();
    return true;
  }
}

export const weddingAudio = new WeddingAudioEngine();
