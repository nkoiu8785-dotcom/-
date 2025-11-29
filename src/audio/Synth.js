export class AudioSynth {
    constructor() {
        this.ctx = null;
        this.master = null;
        this.unlocked = false;
    }

    init() {
        if (this.ctx) return;
        const AudioContext =
            window.AudioContext || window.webkitAudioContext || null;
        if (!AudioContext) return;
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.08;
        this.master.connect(this.ctx.destination);
        this.unlocked = true;
    }

    resume() {
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    playShoot(type = 'auto') {
        if (!this.ensureReady()) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type === 'sniper' ? 'triangle' : 'square';
        osc.frequency.value = type === 'sniper' ? 420 : 220;
        if (type === 'missile') osc.frequency.value = 280;
        if (type === 'burst') osc.frequency.value = 300;
        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            this.ctx.currentTime + 0.2
        );
        osc.connect(gain).connect(this.master);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.25);
    }

    playExplosion() {
        if (!this.ensureReady()) return;
        const bufferSize = this.ctx.sampleRate * 0.2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i += 1) {
            data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 400;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            this.ctx.currentTime + 0.4
        );
        noise.connect(filter).connect(gain).connect(this.master);
        noise.start();
        noise.stop(this.ctx.currentTime + 0.4);
    }

    playPulse() {
        if (!this.ensureReady()) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 90;
        gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            this.ctx.currentTime + 0.35
        );
        osc.connect(gain).connect(this.master);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.4);
    }

    playPowerup() {
        if (!this.ensureReady()) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(260, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(
            660,
            this.ctx.currentTime + 0.3
        );
        gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(
            0.001,
            this.ctx.currentTime + 0.3
        );
        osc.connect(gain).connect(this.master);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.32);
    }

    playPickup() {
        if (!this.ensureReady()) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(
            880,
            this.ctx.currentTime + 0.12
        );
        gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(
            0.001,
            this.ctx.currentTime + 0.15
        );
        osc.connect(gain).connect(this.master);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.16);
    }

    playCrash() {
        if (!this.ensureReady()) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 120;
        gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            this.ctx.currentTime + 0.5
        );
        osc.connect(gain).connect(this.master);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.6);
    }

    ensureReady() {
        if (!this.ctx || !this.unlocked) return false;
        this.resume();
        return true;
    }
}

