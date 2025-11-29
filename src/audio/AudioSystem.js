import { AudioSynth } from './Synth.js';
import { eventBus, EVENTS } from '../events/EventManager.js';

/**
 * AudioSystem - 事件驱动的音频系统
 * 监听游戏事件并播放相应的音效
 */
export class AudioSystem {
    constructor() {
        this.synth = new AudioSynth();
        this.setupEventListeners();
    }

    init() {
        this.synth.init();
    }

    resume() {
        this.synth.resume();
    }

    /**
     * 设置事件监听器
     */
    setupEventListeners() {
        // 拾取事件
        eventBus.on(EVENTS.FOOD_PICKUP, (data) => {
            if (data.type === 'data_fragment') {
                this.playDataPickup();
            } else if (data.type === 'quantum_banana') {
                this.playBananaPickup();
            } else if (data.type === 'loot_box') {
                this.playPowerup();
            }
        });

        eventBus.on(EVENTS.ELEMENT_PICKUP, () => {
            this.playElementPickup();
        });

        // 战斗事件
        eventBus.on(EVENTS.ENEMY_HIT, (data) => {
            this.playHit(data);
        });

        eventBus.on(EVENTS.ENEMY_KILLED, (data) => {
            this.playKill(data);
        });

        eventBus.on(EVENTS.PLAYER_DAMAGE, () => {
            this.playDamage();
        });

        // 模块事件
        eventBus.on(EVENTS.MODULE_FIRED, (data) => {
            if (data.moduleType === 'railgun') {
                this.playRailgunFire(data);
            } else if (data.moduleType === 'autoTurret') {
                this.playShoot('auto');
            } else if (data.moduleType === 'twinSideGuns') {
                this.playShoot('burst');
            }
        });

        // 羁绊激活
        eventBus.on(EVENTS.SYNERGY_ACTIVATED, (data) => {
            this.playSynergyActivation(data);
        });

        // 元素反应
        eventBus.on(EVENTS.ELEMENT_REACTION, (data) => {
            this.playElementReaction(data);
        });

        // 游戏状态
        eventBus.on(EVENTS.GAME_OVER, () => {
            this.playCrash();
        });
    }

    // ==================== 音效播放方法 ====================
    
    playDataPickup() {
        if (!this.synth.ensureReady()) return;
        const ctx = this.synth.ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(1760, ctx.currentTime + 0.1);
        
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
        
        osc.connect(gain).connect(this.synth.master);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
    }

    playBananaPickup() {
        if (!this.synth.ensureReady()) return;
        const ctx = this.synth.ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(220, ctx.currentTime + 0.2);
        
        // 添加颤音
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = 5;
        lfoGain.gain.value = 10;
        lfo.connect(lfoGain).connect(osc.frequency);
        
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        
        osc.connect(gain).connect(this.synth.master);
        osc.start();
        lfo.start();
        osc.stop(ctx.currentTime + 0.2);
        lfo.stop(ctx.currentTime + 0.2);
    }

    playElementPickup() {
        if (!this.synth.ensureReady()) return;
        const ctx = this.synth.ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(400, ctx.currentTime + 0.15);
        
        // 添加失真效果
        const distortion = ctx.createWaveShaper();
        distortion.curve = this.makeDistortionCurve(20);
        distortion.oversample = '4x';
        
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        
        osc.connect(distortion).connect(gain).connect(this.synth.master);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
    }

    playHit(data) {
        if (!this.synth.ensureReady()) return;
        const ctx = this.synth.ctx;
        
        // 短促的噪点爆破
        const bufferSize = ctx.sampleRate * 0.05;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const dataArray = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            dataArray[i] = Math.random() * 2 - 1;
        }
        
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 2000;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
        
        noise.connect(filter).connect(gain).connect(this.synth.master);
        noise.start();
        noise.stop(ctx.currentTime + 0.05);
    }

    playKill(data) {
        if (!this.synth.ensureReady()) return;
        const ctx = this.synth.ctx;
        
        // 清脆的破碎声（Bit-crushed）
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.type = 'square';
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(200, ctx.currentTime + 0.15);
        
        // Bit-crushing效果（通过采样降低）
        const bitCrush = ctx.createScriptProcessor(4096, 1, 1);
        bitCrush.onaudioprocess = (e) => {
            const input = e.inputBuffer.getChannelData(0);
            const output = e.outputBuffer.getChannelData(0);
            const bits = 4;
            const steps = Math.pow(2, bits);
            
            for (let i = 0; i < input.length; i++) {
                output[i] = Math.round(input[i] * steps) / steps;
            }
        };
        
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        
        osc.connect(bitCrush).connect(gain).connect(this.synth.master);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
    }

    playDamage() {
        if (!this.synth.ensureReady()) return;
        const ctx = this.synth.ctx;
        
        // 刺耳的系统报错声（三全音）
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc1.type = 'square';
        osc1.frequency.value = 440;
        osc2.type = 'square';
        osc2.frequency.value = 554; // 三全音
        
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
        
        osc1.connect(gain).connect(this.synth.master);
        osc2.connect(gain).connect(this.synth.master);
        osc1.start();
        osc2.start();
        osc1.stop(ctx.currentTime + 0.1);
        osc2.stop(ctx.currentTime + 0.1);
    }

    playRailgunFire(data) {
        if (!this.synth.ensureReady()) return;
        const ctx = this.synth.ctx;
        
        // 充能音效
        if (data.phase === 'charging') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(200, ctx.currentTime);
            osc.frequency.linearRampToValueAtTime(800, ctx.currentTime + 1.5);
            
            gain.gain.setValueAtTime(0.1, ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 1.5);
            
            osc.connect(gain).connect(this.synth.master);
            osc.start();
            osc.stop(ctx.currentTime + 1.5);
        }
        
        // 发射音效
        if (data.phase === 'firing') {
            // 巨大的重低音炮击
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(60, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.3);
            
            filter.type = 'lowpass';
            filter.frequency.value = 200;
            
            gain.gain.setValueAtTime(0.3, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
            
            osc.connect(filter).connect(gain).connect(this.synth.master);
            osc.start();
            osc.stop(ctx.currentTime + 0.3);
        }
    }

    playSynergyActivation(data) {
        if (!this.synth.ensureReady()) return;
        const ctx = this.synth.ctx;
        
        // 大气的和弦（Major Chord）
        const frequencies = {
            '3_FIRE': [261.63, 329.63, 392.00], // C Major
            '3_ELEC': [293.66, 369.99, 440.00], // D Major
            '3_ICE': [329.63, 415.30, 493.88]   // E Major
        };
        
        const chord = frequencies[data.synergyId] || frequencies['3_FIRE'];
        
        chord.forEach((freq, index) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const reverb = ctx.createConvolver();
            
            osc.type = 'sine';
            osc.frequency.value = freq;
            
            gain.gain.setValueAtTime(0.1, ctx.currentTime + index * 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
            
            osc.connect(gain).connect(this.synth.master);
            osc.start(ctx.currentTime + index * 0.05);
            osc.stop(ctx.currentTime + 1.5);
        });
    }

    playElementReaction(data) {
        if (!this.synth.ensureReady()) return;
        const ctx = this.synth.ctx;
        
        if (data.type === 'THERMAL_SHOCK') {
            // 蒸汽爆发声
            const bufferSize = ctx.sampleRate * 0.3;
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const dataArray = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                dataArray[i] = Math.random() * 2 - 1;
            }
            
            const noise = ctx.createBufferSource();
            noise.buffer = buffer;
            const filter = ctx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.value = 800;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.2, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
            
            noise.connect(filter).connect(gain).connect(this.synth.master);
            noise.start();
            noise.stop(ctx.currentTime + 0.3);
        }
    }

    playShoot(type = 'auto') {
        this.synth.playShoot(type);
    }

    playPowerup() {
        this.synth.playPowerup();
    }

    playPickup() {
        this.synth.playPickup();
    }

    playCrash() {
        this.synth.playCrash();
    }

    playExplosion() {
        this.synth.playExplosion();
    }

    playPulse() {
        this.synth.playPulse();
    }

    /**
     * 创建失真曲线
     */
    makeDistortionCurve(amount) {
        const samples = 44100;
        const curve = new Float32Array(samples);
        const deg = Math.PI / 180;
        
        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / samples - 1;
            curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
        }
        
        return curve;
    }
}

