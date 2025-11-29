import { MODULE_BLUEPRINTS } from '../data/Blueprints.js';

/**
 * ModuleInstance 代表安装在蛇身某节的模块实体：
 * - 记录数据蓝图引用
 * - 维护运行时冷却、等级、状态
 * - 暴露便于系统访问的数值读取接口
 */
export class ModuleInstance {
    constructor(blueprint, slotIndex = 0) {
        this.blueprint = blueprint;
        this.slotIndex = slotIndex;
        this.level = 1;
        this.maxLevel = 3; // 默认最多 3 级，Lv.3 视为 MAX
        this.cooldown = this.resolveCooldown(blueprint);
        this.cooldownTimer = 0;
        this.isActive = true;
        this.runtime = {};
    }

    resolveCooldown(blueprint) {
        const behavior = blueprint.behavior?.type;
        if (behavior === 'autoFire') {
            const fireRate = blueprint.stats?.fireRate ?? 1;
            return (1000 / fireRate);
        }
        if (typeof blueprint.stats?.cooldown === 'number') {
            const value = blueprint.stats.cooldown;
            // 兼容两种配置方式：小于 50 认为单位是秒，否则是毫秒
            return value > 50 ? value : value * 1000;
        }
        return 0;
    }

    /**
     * 根据蓝图 ID 创建实例，若找不到抛出错误，方便排查配置问题。
     */
    static fromId(id) {
        const blueprint = MODULE_BLUEPRINTS.find((bp) => bp.id === id);
        if (!blueprint) {
            throw new Error(`Module blueprint ${id} not found`);
        }
        return new ModuleInstance(blueprint, 0);
    }

    /**
     * 运行时冷却刷新。
     * @param {number} delta 毫秒
     */
    tick(delta) {
        if (this.cooldown <= 0) return;
        this.cooldownTimer = Math.max(this.cooldownTimer - delta, 0);
    }

    /**
     * 是否可以立刻触发主动能力。
     */
    isReady() {
        return this.cooldownTimer === 0 && this.isActive;
    }

    /**
     * 主动触发后进入冷却。
     */
    trigger(speedMultiplier = 1) {
        if (this.cooldown > 0) {
            // 应用羁绊加成（3电-超频驱动：射速+30%，即冷却时间减少）
            let effectiveMultiplier = speedMultiplier;
            
            // 从全局获取羁绊状态（需要访问game.elementSystem）
            if (this.game && this.game.elementSystem && this.game.elementSystem.hasSynergy('3_ELEC')) {
                effectiveMultiplier *= 1.3; // 射速+30%
            }
            
            const effective = Math.max(this.cooldown / Math.max(effectiveMultiplier, 0.1), 50);
            this.cooldownTimer = effective;
        }
    }
    
    /**
     * 设置game引用（用于访问羁绊系统）
     */
    setGame(game) {
        this.game = game;
    }

    /**
     * 模块升级：简单按每级提供额外增益系数。
     */
    levelUp() {
        if (this.level >= this.maxLevel) {
            // 已达最大等级，不再提升
            return false;
        }
        this.level += 1;
        return true;
    }

    /**
     * 是否已达最大等级
     */
    isMaxLevel() {
        return this.level >= this.maxLevel;
    }

    /**
     * 读取带有等级加成的属性值。
     * 若蓝图未显式声明 scaling，则不进行等级缩放，仅返回基准数值。
     * scaling 默认为 0.15（+15%/级），也可在蓝图里指定。
     */
    getStat(key) {
        const base = this.blueprint.stats?.[key];
        if (typeof base !== 'number') return base;
        const scalingConfig = this.blueprint.scaling;
        if (!scalingConfig) {
            // 未配置 scaling 时，仅返回基础值，不受等级影响
            return base;
        }
        const scaling =
            scalingConfig[key] ??
            scalingConfig.default ??
            0.15;
        return base * (1 + (this.level - 1) * scaling);
    }
}

