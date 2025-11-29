import { MODULE_BLUEPRINTS } from '../data/Blueprints.js';
import { ModuleInstance } from '../modules/ModuleInstance.js';

/**
 * ModuleManager 负责：
 * - 维护已安装模块列表
 * - 暴露随机草图选项
 * - 绑定到蛇身插槽
 */
export class ModuleManager {
    constructor(snake) {
        this.modules = [];
        this.snake = snake;
    }

    setSnake(snake) {
        this.snake = snake;
    }

    /**
     * 逻辑帧刷新（毫秒），主要用于冷却计时。
     */
    update(delta) {
        this.modules.forEach((module) => module.tick(delta));
    }

    /**
     * 安装/升级模块：
     * - 若尚未拥有该模块：占用一个新插槽并安装为 Lv.1
     * - 若已经拥有：不增加新体节，直接为现有模块升级（Lv.2 / Lv.3-MAX）
     *
     * 返回对象：
     * {
     *   instance: ModuleInstance,
     *   wasUpgrade: boolean,   // true 表示是升级而非新装
     *   upgraded: boolean,     // true 表示等级实际+1，false 表示已是 MAX
     *   maxLevel: boolean      // 当前是否已达最大等级
     * }
     */
    install(id, game = null) {
        // 若已有同 ID 模块，则视为升级，不占用新插槽
        const existing = this.findModule(id);
        if (existing) {
            if (game) existing.setGame(game);
            const upgraded = existing.levelUp ? existing.levelUp() : false;
            return {
                instance: existing,
                wasUpgrade: true,
                upgraded,
                maxLevel: existing.isMaxLevel ? existing.isMaxLevel() : false
            };
        }

        // 否则为全新安装，按原逻辑占用插槽
        const instance = ModuleInstance.fromId(id);
        if (this.snake && !this.snake.ensureSlotFor(instance.blueprint.slot)) {
            return null;
        }
        const slotIndex = this.snake?.attachModule(instance);
        if (slotIndex === null || slotIndex === undefined) {
            return null;
        }
        instance.slotIndex = slotIndex;
        if (game) {
            instance.setGame(game); // 设置game引用以便访问羁绊系统
        }
        this.modules.push(instance);
        return {
            instance,
            wasUpgrade: false,
            upgraded: false,
            maxLevel: instance.isMaxLevel ? instance.isMaxLevel() : false
        };
    }
    
    /**
     * 为所有模块设置game引用
     */
    setGame(game) {
        this.modules.forEach(module => module.setGame(game));
    }

    getAvailableBlueprints() {
        // 升级系统下，允许重复抽到已有模块以进行升级
        return MODULE_BLUEPRINTS;
    }

    pullDraftOptions(count = 3) {
        const pool = this.getAvailableBlueprints();
        const options = [];
        const temp = [...pool];
        while (options.length < count && temp.length > 0) {
            const index = Math.floor(Math.random() * temp.length);
            options.push(temp.splice(index, 1)[0]);
        }
        return options;
    }

    /**
     * 查找已安装的指定 ID 模块实例
     */
    findModule(id) {
        return this.modules.find((m) => m.blueprint.id === id) || null;
    }
}

