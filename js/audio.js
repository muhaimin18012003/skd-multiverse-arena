let audioCtx = null;
let isMuted = false;

export function initAudio() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

export function toggleMute() {
  isMuted = !isMuted;
  return isMuted;
}

export function isAudioMuted() {
  return isMuted;
}

function playTone(freq, type = 'sine', duration = 0.15, slideTo = null, vol = 0.1, delay = 0) {
  if (isMuted) return;
  initAudio();
  if (!audioCtx) return;

  const startTime = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), startTime + duration);
  }

  // Envelope halus agar tidak terdengar bunyi "klik" pecah di speaker
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(vol, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export const sfx = {
  jump() {
    playTone(260, 'sine', 0.16, 560, 0.11);
  },
  doubleJump() {
    playTone(390, 'triangle', 0.18, 820, 0.11);
  },
  spring() {
    playTone(310, 'sine', 0.28, 980, 0.13);
  },
  coin() {
    playTone(1046.5, 'sine', 0.09, null, 0.08, 0);
    playTone(1396.9, 'sine', 0.16, null, 0.08, 0.065);
  },
  box() {
    playTone(360, 'triangle', 0.16, 720, 0.11);
  },
  stomp() {
    playTone(190, 'sawtooth', 0.14, 65, 0.1);
  },
  hurt() {
    playTone(220, 'sawtooth', 0.28, 60, 0.12);
  },
  crush() {
    playTone(620, 'sine', 0.09, null, 0.09, 0);
    playTone(932, 'sine', 0.15, null, 0.09, 0.06);
  },
  slide() {
    playTone(440, 'sine', 0.07, 520, 0.07);
  },
  chest() {
    playTone(440, 'triangle', 0.14, null, 0.1, 0);
    playTone(554.37, 'triangle', 0.14, null, 0.1, 0.08);
    playTone(659.25, 'triangle', 0.24, null, 0.11, 0.16);
  },
  correct() {
    playTone(523.25, 'triangle', 0.11, null, 0.1, 0);
    playTone(659.25, 'triangle', 0.11, null, 0.1, 0.085);
    playTone(783.99, 'triangle', 0.22, null, 0.11, 0.17);
  },
  wrong() {
    playTone(240, 'triangle', 0.14, null, 0.1, 0);
    playTone(185, 'triangle', 0.22, null, 0.1, 0.12);
  },
  clear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      playTone(freq, 'triangle', 0.16, null, 0.1, i * 0.09);
    });
  },
  gameOver() {
    [392, 349.23, 311.13, 261.63].forEach((freq, i) => {
      playTone(freq, 'sawtooth', 0.2, null, 0.08, i * 0.14);
    });
  }
};