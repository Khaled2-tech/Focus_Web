/* ============================================================
   Focus — Ambient Sound Synthesizer & Audio Engine
   Synthesizes ambient sounds (Rain, Fireplace, Waves, White Noise)
   directly using Web Audio API for 100% offline reliability.
   ============================================================ */

class FocusAmbience {
  constructor() {
    this.audioCtx = null;
    this.masterGain = null;
    this.activeNodes = {};
    this.volumes = {
      rain: 0.5,
      fire: 0.5,
      waves: 0.5,
      cafe: 0.5,
      forest: 0.5,
      noise: 0.3
    };

    this.initUI();
  }

  ensureContext() {
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.setValueAtTime(0.8, this.audioCtx.currentTime);
      this.masterGain.connect(this.audioCtx.destination);
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  initUI() {
    const cards = document.querySelectorAll('.sound-card');
    cards.forEach((card) => {
      const soundId = card.dataset.sound;
      const toggleBtn = card.querySelector('.sound-toggle-btn');
      const slider = card.querySelector('input[type="range"]');

      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
          this.toggleSound(soundId, card);
        });
      }

      if (slider) {
        slider.addEventListener('input', (e) => {
          const val = parseFloat(e.target.value) / 100;
          this.setVolume(soundId, val);
        });
      }
    });
  }

  toggleSound(soundId, cardEl) {
    this.ensureContext();
    if (this.activeNodes[soundId]) {
      this.stopSound(soundId);
      cardEl.classList.remove('playing');
    } else {
      this.startSound(soundId);
      cardEl.classList.add('playing');
    }
  }

  setVolume(soundId, val) {
    this.volumes[soundId] = val;
    if (this.activeNodes[soundId] && this.activeNodes[soundId].gain) {
      this.activeNodes[soundId].gain.gain.setTargetAtTime(val, this.audioCtx.currentTime, 0.05);
    }
  }

  startSound(soundId) {
    if (soundId === 'rain') {
      this.playRain();
    } else if (soundId === 'fire') {
      this.playFire();
    } else if (soundId === 'waves') {
      this.playWaves();
    } else if (soundId === 'noise' || soundId === 'forest' || soundId === 'cafe') {
      this.playNoise(soundId);
    }
  }

  stopSound(soundId) {
    const nodeObj = this.activeNodes[soundId];
    if (nodeObj) {
      if (nodeObj.source && nodeObj.source.stop) {
        try { nodeObj.source.stop(); } catch(e) {}
      }
      delete this.activeNodes[soundId];
    }
  }

  createNoiseBuffer(type = 'pink') {
    const bufferSize = 2 * this.audioCtx.sampleRate;
    const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (type === 'brown') {
        b0 = (b0 + (0.02 * white)) / 1.02;
        data[i] = b0 * 3.5;
      } else if (type === 'pink') {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      } else {
        data[i] = white * 0.2;
      }
    }
    return buffer;
  }

  playRain() {
    const bufferSource = this.audioCtx.createBufferSource();
    bufferSource.buffer = this.createNoiseBuffer('pink');
    bufferSource.loop = true;

    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, this.audioCtx.currentTime);

    const gain = this.audioCtx.createGain();
    gain.gain.setValueAtTime(this.volumes.rain, this.audioCtx.currentTime);

    bufferSource.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    bufferSource.start();
    this.activeNodes.rain = { source: bufferSource, gain };
  }

  playFire() {
    const bufferSource = this.audioCtx.createBufferSource();
    bufferSource.buffer = this.createNoiseBuffer('brown');
    bufferSource.loop = true;

    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(450, this.audioCtx.currentTime);
    filter.Q.setValueAtTime(1.8, this.audioCtx.currentTime);

    const gain = this.audioCtx.createGain();
    gain.gain.setValueAtTime(this.volumes.fire * 0.8, this.audioCtx.currentTime);

    bufferSource.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    bufferSource.start();
    this.activeNodes.fire = { source: bufferSource, gain };
  }

  playWaves() {
    const bufferSource = this.audioCtx.createBufferSource();
    bufferSource.buffer = this.createNoiseBuffer('pink');
    bufferSource.loop = true;

    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(500, this.audioCtx.currentTime);

    // LFO for wave swelling
    const osc = this.audioCtx.createOscillator();
    osc.frequency.setValueAtTime(0.12, this.audioCtx.currentTime); // ~8s wave period
    const oscGain = this.audioCtx.createGain();
    oscGain.gain.setValueAtTime(250, this.audioCtx.currentTime);
    osc.connect(oscGain);
    oscGain.connect(filter.frequency);
    osc.start();

    const gain = this.audioCtx.createGain();
    gain.gain.setValueAtTime(this.volumes.waves, this.audioCtx.currentTime);

    bufferSource.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    bufferSource.start();
    this.activeNodes.waves = { source: bufferSource, gain, osc };
  }

  playNoise(id) {
    const bufferSource = this.audioCtx.createBufferSource();
    bufferSource.buffer = this.createNoiseBuffer('brown');
    bufferSource.loop = true;

    const gain = this.audioCtx.createGain();
    gain.gain.setValueAtTime(this.volumes[id] || 0.3, this.audioCtx.currentTime);

    bufferSource.connect(gain);
    gain.connect(this.masterGain);

    bufferSource.start();
    this.activeNodes[id] = { source: bufferSource, gain };
  }
}

window.FocusAmbience = FocusAmbience;
