import { Vec2 } from '../Utils.js';

export class Projectile {
    constructor(options) {
        const {
            position,
            direction,
            speed = 12,
            damage = 8,
            sourceModule,
            radius = 4,
            color = '#fffd7a',
            pierce = 1,
            maxLife = 4000,
            homingForce = 0,
            target = null,
            renderShape = 'orb'
        } = options;
        this.pos = position.copy();
        this.prevPos = this.pos.copy();
        this.direction = direction.normalize();
        this.speed = speed;
        this.damage = damage;
        this.sourceModule = sourceModule;
        this.radius = radius;
        this.color = color;
        this.pierce = pierce;
        this.active = true;
        this.life = 0;
        this.maxLife = maxLife;
        this.homingForce = homingForce;
        this.target = target;
        this.elements = {};
        this.renderShape = renderShape;
        
        // 重力相关（用于榴弹等抛物线弹道）
        this.hasGravity = false;
        this.gravity = 0; // 重力加速度（格子/秒²）
        this.velocity = null; // 速度向量（格子/毫秒，用于重力计算）
        this.initialY = null; // 初始Y坐标（用于触地检测）
        
        // 榴弹相关
        this.isGrenade = false;
        this.explosionRadius = 0;
        this.explosionDamage = 0;
    }

    update(delta) {
        if (!this.active) return;
        this.life += delta;
        if (this.life >= this.maxLife) {
            // 榴弹落地时爆炸
            if (this.isGrenade && this.explosionRadius > 0) {
                this.explodeOnLand = true;
            }
            this.active = false;
            return;
        }
        
        // 重力效果（抛物线）
        if (this.hasGravity && this.velocity) {
            const dt = delta / 1000; // 转换为秒
            // 应用重力（向下加速）
            const gravityForce = new Vec2(0, this.gravity * dt);
            this.velocity = this.velocity.add(gravityForce);
            // 更新位置（速度是格子/毫秒，所以乘以delta）
            this.prevPos = this.pos.copy();
            this.pos = this.pos.add(this.velocity.scale(delta));
            // 更新方向（用于渲染）
            if (this.velocity.length() > 0.001) {
                this.direction = this.velocity.normalize();
            }
        } else {
            // 普通直线移动
        if (this.homingForce > 0 && this.target && this.target.active) {
            const desired = this.target.pos.sub(this.pos).normalize();
            this.direction = this.direction
                .scale(1 - this.homingForce)
                .add(desired.scale(this.homingForce))
                .normalize();
        }
        const step = (this.speed * delta) / 1000;
        this.prevPos = this.pos.copy();
        this.pos = this.pos.add(this.direction.scale(step));
        }
    }
}

