// audio.js — all sound is synthesised with WebAudio. No audio files,
// no network. Hits, whooshes, blocks, gongs and a low market murmur loop
// are built from oscillators and filtered noise.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    murmurNodes: null,
    enabled: true,

    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return true;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
        return true;
      } catch {
        return false;
      }
    },

    toggleMute() {
      this.muted = !this.muted;
      if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
      return this.muted;
    },

    // A short burst of filtered noise + a low thump.
    hit(power = 1) {
      if (!this.ensure() || this.muted) return;
      const t = this.ctx.currentTime;
      const noise = this.noiseBuffer();
      const src = this.ctx.createBufferSource();
      src.buffer = noise;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 900 + power * 500;
      bp.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.5 * power, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(bp); bp.connect(g); g.connect(this.master);
      src.start(t); src.stop(t + 0.14);
      // low thump
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140 + power * 60, t);
      osc.frequency.exponentialRampToValueAtTime(50, t + 0.12);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.6 * power, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(og); og.connect(this.master);
      osc.start(t); osc.stop(t + 0.15);
    },

    whoosh() {
      if (!this.ensure() || this.muted) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(300, t);
      bp.frequency.exponentialRampToValueAtTime(2400, t + 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      src.connect(bp); bp.connect(g); g.connect(this.master);
      src.start(t); src.stop(t + 0.18);
    },

    block() {
      if (!this.ensure() || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(220, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g); g.connect(this.master);
      osc.start(t); osc.stop(t + 0.09);
    },

    // Big bronze gong for round end / Jurus.
    gong() {
      if (!this.ensure() || this.muted) return;
      const t = this.ctx.currentTime;
      const freqs = [98, 147, 196, 293, 392];
      freqs.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        const g = this.ctx.createGain();
        const vol = 0.35 / (i + 1);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 1.6);
        osc.connect(g); g.connect(this.master);
        osc.start(t); osc.stop(t + 1.7);
      });
    },

    // Rising three-note sting when a Jurus lands.
    jurusSting() {
      if (!this.ensure() || this.muted) return;
      const t = this.ctx.currentTime;
      [392, 523, 659].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = f;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + i * 0.07);
        g.gain.exponentialRampToValueAtTime(0.28, t + i * 0.07 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.3);
        osc.connect(g); g.connect(this.master);
        osc.start(t + i * 0.07); osc.stop(t + i * 0.07 + 0.32);
      });
    },

    // Short wooden "tok" for a stall breaking.
    stallBreak() {
      if (!this.ensure() || this.muted) return;
      const t = this.ctx.currentTime;
      for (let i = 0; i < 4; i++) {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = 700 - i * 140;
        const g = this.ctx.createGain();
        const start = t + i * 0.05;
        g.gain.setValueAtTime(0.22, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.1);
        osc.connect(g); g.connect(this.master);
        osc.start(start); osc.stop(start + 0.12);
      }
    },

    // UI click / round-start "ting".
    uiClick() {
      if (!this.ensure() || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 880;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g); g.connect(this.master);
      osc.start(t); osc.stop(t + 0.13);
    },

    // Low, warm market murmur: looped filtered noise, very quiet, with a
    // slow random swell so it never sounds like a flat loop.
    startMurmur() {
      if (!this.ensure() || this.muted || this.murmurNodes) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer();
      src.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;
      const g = this.ctx.createGain();
      g.gain.value = 0.05;
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.02;
      lfo.connect(lfoGain); lfoGain.connect(g.gain);
      src.connect(lp); lp.connect(g); g.connect(this.master);
      src.start();
      lfo.start();
      this.murmurNodes = { src, lfo };
    },

    stopMurmur() {
      if (!this.murmurNodes) return;
      try { this.murmurNodes.src.stop(); this.murmurNodes.lfo.stop(); } catch { /* already stopped */ }
      this.murmurNodes = null;
    },

    _noiseBuf: null,
    noiseBuffer() {
      if (this._noiseBuf) return this._noiseBuf;
      const len = this.ctx.sampleRate * 1;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this._noiseBuf = buf;
      return buf;
    },
  };
  return audio;
}
