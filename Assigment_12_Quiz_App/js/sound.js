/**
 * ============================================
 * SOUND MANAGER
 * ============================================
 *
 * Generates short sound effects with the Web Audio API instead of
 * loading external audio files - keeps the project self-contained
 * and avoids any network/licensing dependency for audio assets.
 */

class SoundManager {
  constructor() {
    this.audioContext = null;
  }

  // The AudioContext is created lazily (and resumed if suspended) the
  // first time a sound is needed. Browsers require this to happen
  // after a user gesture (e.g. clicking "Start Game" or an answer).
  getContext() {
    if (!this.audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      this.audioContext = new AudioContextClass();
    }

    if (this.audioContext.state === "suspended") {
      this.audioContext.resume();
    }

    return this.audioContext;
  }

  // Plays a single tone. `delay` (seconds) lets multiple tones be
  // scheduled one after another to build a short two/three-note effect.
  playTone(frequency, duration, type = "sine", volume = 0.2, delay = 0) {
    try {
      const ctx = this.getContext();
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.type = type;
      oscillator.frequency.value = frequency;

      const startTime = ctx.currentTime + delay;

      // Fade out instead of stopping abruptly, so it sounds like a
      // clean "ding" rather than a harsh click.
      gainNode.gain.setValueAtTime(volume, startTime);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.start(startTime);
      oscillator.stop(startTime + duration);
    } catch (error) {
      // Sound is a nice-to-have, never let it break the quiz.
      console.warn("Sound playback unavailable:", error);
    }
  }

  // Two quick ascending notes - a pleasant "ding-ding!"
  playCorrect() {
    this.playTone(523.25, 0.12, "sine", 0.25, 0); // C5
    this.playTone(783.99, 0.18, "sine", 0.25, 0.12); // G5
  }

  // A short low buzz
  playWrong() {
    this.playTone(196, 0.3, "square", 0.15, 0); // G3
  }

  // A short high tick, meant to be called once per second during the
  // last few seconds of the timer for urgency
  playTick() {
    this.playTone(880, 0.08, "square", 0.15, 0); // A5
  }

  // A short three-note ascending fanfare when the quiz is complete
  playFinish() {
    this.playTone(523.25, 0.15, "sine", 0.25, 0); // C5
    this.playTone(659.25, 0.15, "sine", 0.25, 0.15); // E5
    this.playTone(783.99, 0.35, "sine", 0.25, 0.3); // G5
  }
}

// Single shared instance - every module imports the same sound manager.
export default new SoundManager();
