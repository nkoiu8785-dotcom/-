import { Vec2 } from '../Utils.js';
import { CONFIG } from '../Config.js';

/**
 * 浮动文字类
 */
class FloatingText {
    constructor(text, x, y, style = {}) {
        this.text = text;
        this.x = x;
        this.y = y;
        this.age = 0;
        this.lifetime = style.lifetime || 1500;
        this.color = style.color || '#ffffff';
        this.fontSize = style.fontSize || 16;
        this.velocity = style.velocity || new Vec2((Math.random() - 0.5) * 0.1, -0.15);
        this.gravity = style.gravity || 0.05;
        this.scale = 0;
        this.targetScale = style.scale || 1;
        this.active = true;
        this.shake = style.shake || false;
        this.shakeIntensity = style.shakeIntensity || 2;
    }

    update(delta) {
        if (!this.active) return false;
        
        this.age += delta;
        
        // 缩放动画（弹性弹出）
        if (this.age < 200) {
            const progress = this.age / 200;
            this.scale = this.targetScale * (1 - Math.pow(1 - progress, 3));
        } else {
            this.scale = this.targetScale;
        }
        
        // 移动
        this.velocity = this.velocity.add(new Vec2(0, this.gravity * delta / 1000));
        this.x += this.velocity.x * delta;
        this.y += this.velocity.y * delta;
        
        // 淡出
        if (this.age > this.lifetime - 500) {
            const fadeProgress = (this.age - (this.lifetime - 500)) / 500;
            this.scale *= (1 - fadeProgress);
        }
        
        if (this.age >= this.lifetime) {
            this.active = false;
            return false;
        }
        
        return true;
    }
}

/**
 * 粒子类
 */
class Particle {
    constructor(x, y, style = {}) {
        this.x = x;
        this.y = y;
        this.age = 0;
        this.lifetime = style.lifetime || 500;
        this.color = style.color || '#ffffff';
        this.size = style.size || 3;
        this.velocity = style.velocity || new Vec2((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2);
        this.active = true;
    }

    update(delta) {
        if (!this.active) return false;
        
        this.age += delta;
        this.x += this.velocity.x * delta;
        this.y += this.velocity.y * delta;
        
        // 淡出
        const alpha = 1 - (this.age / this.lifetime);
        this.alpha = alpha;
        
        if (this.age >= this.lifetime) {
            this.active = false;
            return false;
        }
        
        return true;
    }
}

/**
 * VisualFXSystem - 视觉特效系统
 * 管理浮动文字、粒子效果、屏幕特效等
 */
export class VisualFXSystem {
    constructor(game) {
        this.game = game;
        this.floatingTexts = [];
        this.particles = [];
        this.screenShake = { intensity: 0, x: 0, y: 0 };
        this.vignette = { active: false, intensity: 0, color: '#ff0000' };
    }

    /**
     * 添加浮动文字
     */
    addFloatingText(text, x, y, style = {}) {
        const floatingText = new FloatingText(text, x, y, style);
        this.floatingTexts.push(floatingText);
        return floatingText;
    }

    /**
     * 添加粒子
     */
    addParticle(x, y, style = {}) {
        const particle = new Particle(x, y, style);
        this.particles.push(particle);
        return particle;
    }

    /**
     * 发射粒子爆炸
     */
    emitParticles(x, y, count, style = {}) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
            const speed = (style.speed || 0.2) * (0.5 + Math.random() * 0.5);
            this.addParticle(x, y, {
                ...style,
                velocity: new Vec2(Math.cos(angle) * speed, Math.sin(angle) * speed),
                lifetime: (style.lifetime || 500) * (0.7 + Math.random() * 0.6)
            });
        }
    }

    /**
     * 屏幕震动
     */
    shake(intensity = 5, duration = 200) {
        this.screenShake.intensity = intensity;
        this.screenShake.duration = duration;
        this.screenShake.elapsed = 0; // 初始化已用时间
        this.screenShake.x = 0;
        this.screenShake.y = 0;
    }

    /**
     * 显示边缘光晕（受伤等）
     */
    showVignette(color = '#ff0000', intensity = 0.5, duration = 300) {
        this.vignette.active = true;
        this.vignette.color = color;
        this.vignette.intensity = intensity;
        this.vignette.duration = duration;
        this.vignette.elapsed = 0; // 初始化已用时间
    }

    /**
     * 更新所有特效
     */
    update(delta) {
        if (!delta || delta <= 0) return; // 防止无效delta
        
        // 更新浮动文字
        this.floatingTexts = this.floatingTexts.filter(text => text.update(delta));
        
        // 更新粒子
        this.particles = this.particles.filter(particle => particle.update(delta));
        
        // 更新屏幕震动
        if (this.screenShake.intensity > 0 && this.screenShake.duration > 0) {
            if (this.screenShake.elapsed === undefined) {
                this.screenShake.elapsed = 0;
            }
            this.screenShake.elapsed += delta;
            if (this.screenShake.elapsed >= this.screenShake.duration) {
                this.screenShake.intensity = 0;
                this.screenShake.x = 0;
                this.screenShake.y = 0;
                this.screenShake.elapsed = 0;
            } else {
                const progress = this.screenShake.elapsed / this.screenShake.duration;
                const currentIntensity = this.screenShake.intensity * (1 - progress);
                this.screenShake.x = (Math.random() - 0.5) * currentIntensity;
                this.screenShake.y = (Math.random() - 0.5) * currentIntensity;
            }
        }
        
        // 更新边缘光晕
        if (this.vignette.active && this.vignette.duration > 0) {
            if (this.vignette.elapsed === undefined) {
                this.vignette.elapsed = 0;
            }
            this.vignette.elapsed += delta;
            if (this.vignette.elapsed >= this.vignette.duration) {
                this.vignette.active = false;
                this.vignette.intensity = 0;
                this.vignette.elapsed = 0;
            } else {
                const progress = this.vignette.elapsed / this.vignette.duration;
                this.vignette.intensity *= (1 - progress * 0.8);
            }
        }
    }

    /**
     * 渲染所有特效
     */
    render(renderer, alpha = 1, time = 0) {
        const ctx = renderer.ctx;
        const canvas = renderer.canvas;
        
        // 注意：屏幕震动应该在Game的render方法开始时统一应用，这里只渲染特效本身
        // 绘制粒子
        this.particles.forEach(particle => {
            if (!particle.active) return;
            ctx.save();
            ctx.globalAlpha = alpha * (particle.alpha || 1);
            ctx.fillStyle = particle.color;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
        
        // 绘制浮动文字
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        this.floatingTexts.forEach(text => {
            if (!text.active) return;
            
            const shakeX = text.shake ? (Math.random() - 0.5) * text.shakeIntensity : 0;
            const shakeY = text.shake ? (Math.random() - 0.5) * text.shakeIntensity : 0;
            
            ctx.globalAlpha = alpha * text.scale;
            ctx.font = `bold ${text.fontSize * text.scale}px 'JetBrains Mono', monospace`;
            ctx.fillStyle = text.color;
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 2;
            
            ctx.strokeText(text.text, text.x + shakeX, text.y + shakeY);
            ctx.fillText(text.text, text.x + shakeX, text.y + shakeY);
        });
        ctx.restore();
        
        // 绘制边缘光晕
        if (this.vignette.active && this.vignette.intensity > 0) {
            ctx.save();
            ctx.globalAlpha = alpha * this.vignette.intensity * 0.5;
            
            // 创建径向渐变
            const gradient = ctx.createRadialGradient(
                canvas.width / 2, canvas.height / 2, 0,
                canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height) / 2
            );
            gradient.addColorStop(0, this.vignette.color + '00');
            gradient.addColorStop(0.7, this.vignette.color + '00');
            gradient.addColorStop(1, this.vignette.color + 'FF');
            
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.restore();
        }
    }
    
    /**
     * 获取屏幕震动偏移量（供Game的render方法使用）
     */
    getScreenShakeOffset() {
        if (this.screenShake.intensity > 0) {
            return { x: this.screenShake.x, y: this.screenShake.y };
        }
        return { x: 0, y: 0 };
    }

    /**
     * 清除所有特效
     */
    clear() {
        this.floatingTexts = [];
        this.particles = [];
        this.screenShake = { intensity: 0, x: 0, y: 0 };
        this.vignette = { active: false, intensity: 0 };
    }
}

