/// <reference types="vite/client" />

// Safari only for now: https://www.w3.org/TR/audio-session/
interface Navigator {
  readonly audioSession?: { type: "auto" | "playback" };
}
