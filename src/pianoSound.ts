// The first button is the default. Keep the recorded FLAC pairs in file order.
export const sounds = ["Intimate", "Classic", "Concert"] as const;
const recordedPairs = ["Classic", "Concert", "Intimate"] as const;
const preference = "voyage:pianoSound";

export function preferredSound() {
  try {
    const saved = localStorage.getItem(preference);
    return Math.max(
      0,
      sounds.findIndex((sound) => sound === saved),
    );
  } catch {
    return 0;
  }
}

// Six-channel FLACs. Each consecutive pair is a complete stereo
// performance. Split before the browser can downmix the channels as surround.
const supportsPiano =
  !!window.AudioContext &&
  !!document.createElement("audio").canPlayType("audio/flac");

export function pianoSource(id: string, base: string) {
  if (supportsPiano) return base + "/piano/" + id + ".flac";
}

export function pianoMixer(
  context: AudioContext,
  media: HTMLMediaElement,
  initial: number,
) {
  const source = context.createMediaElementSource(media);
  const split = context.createChannelSplitter(6);
  source.connect(split);
  const gains = recordedPairs.map((name, i) => {
    const stereo = context.createChannelMerger(2);
    split.connect(stereo, i * 2, 0);
    split.connect(stereo, i * 2 + 1, 1);
    const gain = context.createGain();
    gain.gain.value = Number(sounds[initial] === name);
    stereo.connect(gain).connect(context.destination);
    return gain;
  });
  return {
    select(index: number) {
      // The same time constant on all three gains keeps their sum at unity,
      // including when another selection interrupts a fade.
      const now = context.currentTime;
      gains.forEach(({ gain }, i) => {
        gain.setTargetAtTime(
          Number(recordedPairs[i] === sounds[index]),
          now,
          0.045,
        );
      });
      try {
        localStorage.setItem(preference, sounds[index]);
      } catch {
        /* Private browsing */
      }
    },
    disconnect() {
      source.disconnect();
      split.disconnect();
      gains.forEach((gain) => gain.disconnect());
    },
  };
}
