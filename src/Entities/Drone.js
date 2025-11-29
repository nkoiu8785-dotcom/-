import { Entity } from './Entity.js';
import { Vec2 } from '../Utils.js';

/**
 * 无人机实体 - 用于蜂巢拦截机模块
 */
export class Drone extends Entity {
    constructor(parentModule, game) {
        // 获取模块位置
        const segment = game.snake?.body[parentModule.slotIndex] || game.snake?.body[0];
        const pos = segment || { x: 0, y: 0 };
        super(pos.x, pos.y, '#00ffcc');
        this.parentModule = parentModule;
        this.game = game;
        this.state = 'IDLE'; // IDLE, SEEKING, ATTACKING, RETURNING, REPAIRING
        this.target = null;
        this.maxSpeed = 4; // 格/秒
        this.acceleration = 0.18;
        this.velocity = new Vec2(0, 0);
        this.health = 100;
        this.maxHealth = 100;
        this.attackDamage = 15;
        this.attackRange = 0.8;
        this.alertRange = 8;
        this.returnRange = 12;
        this.attackCooldown = 0;
        this.repairTime = 0;
        this.maxRepairTime = 3000;
    }

    update(delta) {
        if (!this.active) return;

        // 攻击冷却
        if (this.attackCooldown > 0) {
            this.attackCooldown -= delta;
        }
        // 自然阻尼，避免抖动
        this.velocity = this.velocity.scale(0.9);

        switch (this.state) {
            case 'IDLE':
                this.updateIdle(delta);
                break;
            case 'SEEKING':
                this.updateSeeking(delta);
                break;
            case 'ATTACKING':
                this.updateAttacking(delta);
                break;
            case 'RETURNING':
                this.updateReturning(delta);
                break;
            case 'REPAIRING':
                this.updateRepairing(delta);
                break;
        }
    }

    updateIdle(delta) {
        // 寻找目标
        const target = this.findTarget();
        if (target) {
            this.target = target;
            this.state = 'SEEKING';
        }
    }

    updateSeeking(delta) {
        if (!this.target || !this.target.active) {
            this.target = null;
            this.state = 'RETURNING';
            return;
        }

        const dist = this.pos.distanceTo(this.target.pos);
        if (dist <= this.attackRange) {
            this.state = 'ATTACKING';
        } else {
            this.moveToward(this.target.pos, delta);
        }

        // 超出范围返回
        const segment = this.game.snake?.body[this.parentModule.slotIndex] || this.game.snake?.body[0];
        if (segment && this.pos.distanceTo(segment) > this.returnRange) {
            this.target = null;
            this.state = 'RETURNING';
        }
    }

    updateAttacking(delta) {
        if (!this.target || !this.target.active) {
            this.target = null;
            this.state = 'RETURNING';
            return;
        }

        if (this.attackCooldown <= 0) {
            // 进行攻击（自杀式撞击）
            this.game.damageEnemy(this.target, this.attackDamage, 'drone');
            this.health -= 50; // 撞击损伤

            if (this.health <= 0 || !this.target.active) {
                this.health = 0;
                this.state = 'RETURNING';
                this.target = null;
            } else {
                this.attackCooldown = 800; // 攻击冷却
                const dist = this.pos.distanceTo(this.target.pos);
                if (dist > this.attackRange) {
                    this.state = 'SEEKING';
                }
            }
        }
    }

    updateReturning(delta) {
        const segment = this.game.snake?.body[this.parentModule.slotIndex] || this.game.snake?.body[0];
        const homePos = segment;
        if (!homePos) {
            this.active = false;
            return;
        }

        const dist = this.pos.distanceTo(homePos);
        if (dist < 0.5) {
            this.state = 'REPAIRING';
            this.repairTime = 0;
        } else {
            this.moveToward(homePos, delta);
        }
    }

    updateRepairing(delta) {
        this.repairTime += delta;
        if (this.repairTime >= this.maxRepairTime) {
            this.health = this.maxHealth;
            this.state = 'IDLE';
        }
    }

    moveToward(targetPos, delta) {
        const dir = targetPos.sub(this.pos);
        const distance = dir.length();
        if (distance === 0) return;
        const normalized = dir.normalize();
        const desiredVelocity = normalized.scale(this.maxSpeed);
        this.velocity = this.velocity.lerp(desiredVelocity, this.acceleration);
        const move = this.velocity.scale(delta / 1000);
        this.pos = this.pos.add(move);
    }

    findTarget() {
        const segment = this.game.snake?.body[this.parentModule.slotIndex] || this.game.snake?.body[0];
        const homePos = segment;
        if (!homePos) return null;

        let nearest = null;
        let minDist = this.alertRange;

        this.game.enemies.forEach((enemy) => {
            if (!enemy.active) return;
            const dist = homePos.distanceTo(enemy.pos);
            if (dist < minDist) {
                minDist = dist;
                nearest = enemy;
            }
        });

        return nearest;
    }
}

