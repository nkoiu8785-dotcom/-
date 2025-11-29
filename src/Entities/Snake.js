import { Entity } from './Entity.js';
import { CONFIG } from '../Config.js';
import { Vec2 } from '../Utils.js';
import { MODULE_SLOT_TYPE } from '../data/Blueprints.js';

/**
 * Snake 代表玩家主体，负责移动、碰撞检测与长度/模块管理。
 */
export class Snake extends Entity {
    constructor(startX, startY) {
        super(startX, startY, CONFIG.COLORS.SNAKE_HEAD);
        this.body = [new Vec2(startX, startY)];
        this.prevBody = this.body.map((part) => part.copy());
        this.length = CONFIG.INITIAL_LENGTH;
        this.maxLength = CONFIG.MAX_LENGTH;
        this.moduleSlots = new Array(this.length).fill(null);
        this.dead = false;
        this.stunTimer = 0;
        this.maxHealth = 3;          // 3颗心
        this.health = this.maxHealth; // 当前血量
        this.invulnerableTimer = 0;   // 无敌时间（毫秒）
        this.invulnerableDuration = 1500; // 无敌持续时间
    }

    /**
     * 更新眩晕状态。
     */
    tick(delta) {
        if (this.stunTimer > 0) {
            this.stunTimer = Math.max(this.stunTimer - delta, 0);
        }
        if (this.invulnerableTimer > 0) {
            this.invulnerableTimer = Math.max(this.invulnerableTimer - delta, 0);
        }
    }

    /**
     * 受到伤害，触发无敌时间
     */
    takeDamage(amount = 1) {
        if (this.invulnerableTimer > 0) return false; // 无敌中，不受伤
        this.health -= amount;
        if (this.health <= 0) {
            this.health = 0;
            this.dead = true;
        } else {
            // 触发无敌时间
            this.invulnerableTimer = this.invulnerableDuration;
        }
        return true;
    }

    /**
     * 回复血量
     */
    heal(amount = 1) {
        this.health = Math.min(this.health + amount, this.maxHealth);
        return this.health;
    }

    /**
     * 是否处于无敌状态
     */
    isInvulnerable() {
        return this.invulnerableTimer > 0;
    }

    move(direction, gridWidth, gridHeight) {
        if (this.dead || this.stunTimer > 0) return;

        const head = this.body[0];
        const newHead = head.add(direction);

        this.prevBody = this.body.map((part) => part.copy());

        if (
            newHead.x < 0 ||
            newHead.x >= gridWidth ||
            newHead.y < 0 ||
            newHead.y >= gridHeight
        ) {
            this.dead = true;
            return;
        }

        for (const part of this.body) {
            if (newHead.equals(part)) {
                this.dead = true;
                return;
            }
        }

        this.body.unshift(newHead);
        this.pos = newHead;

        if (this.body.length > this.length) {
            this.body.pop();
        }

        // 确保 prevBody 长度与当前一致，便于插值
        if (this.prevBody.length !== this.body.length) {
            this.prevBody = this.body.map((part) => part.copy());
        }
    }

    /**
     * 增加可用身段（插槽），受 maxLength 限制。
     */
    grow(amount = 1) {
        const target = Math.min(this.length + amount, this.maxLength);
        while (this.moduleSlots.length < target) {
            this.moduleSlots.push(null);
        }
        this.length = target;
    }

    applyStun(durationMs) {
        this.stunTimer = Math.max(this.stunTimer, durationMs);
    }

    /**
     * 绑定模块实例到第一个空插槽，返回插槽索引。
     */
    attachModule(instance) {
        const index = this.findSlotIndex(instance.blueprint.slot);
        if (index === -1) {
            console.warn('No free module slot available');
            return null;
        }
        this.moduleSlots[index] = instance;
        instance.slotIndex = index;
        return index;
    }

    getModules() {
        return this.moduleSlots;
    }

    getModuleAt(index) {
        return this.moduleSlots[index] ?? null;
    }

    getInterpolatedBody(alpha = 1) {
        const clampAlpha = Math.min(Math.max(alpha, 0), 1);
        if (!this.prevBody || this.prevBody.length !== this.body.length) {
            return this.body.map((part) => part.copy());
        }
        return this.body.map((current, idx) => {
            const prev = this.prevBody[idx] ?? current;
            return prev.lerp(current, clampAlpha);
        });
    }

    findSlotIndex(slotType) {
        const startIndex = slotType === MODULE_SLOT_TYPE.CORE ? 0 : 1;
        for (let i = startIndex; i < this.moduleSlots.length; i += 1) {
            if (this.moduleSlots[i] === null) {
                return i;
            }
        }
        return -1;
    }

    ensureSlotFor(slotType) {
        if (this.findSlotIndex(slotType) !== -1) return true;
        if (slotType === MODULE_SLOT_TYPE.CORE) return false;
        if (this.length >= this.maxLength) return false;
        this.grow(1);
        return this.findSlotIndex(slotType) !== -1;
    }
}

