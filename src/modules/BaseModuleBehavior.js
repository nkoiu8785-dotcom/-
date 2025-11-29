/**
 * 基础模块行为类
 * 所有模块行为都继承或遵循这个接口
 */
export class BaseModuleBehavior {
    constructor(module, game) {
        this.module = module;
        this.game = game;
        this.state = 'IDLE';
        this.runtime = {};
    }

    /**
     * 更新模块行为
     * @param {number} delta 毫秒
     */
    update(delta) {
        // 子类实现
    }

    /**
     * 获取模块位置
     */
    getPosition() {
        const body = this.game.snake?.body;
        if (!body || body.length === 0) return null;
        const idx = this.module.slotIndex || 0;
        return body[idx] || body[0];
    }

    /**
     * 获取模块前方方向
     */
    getForwardDirection() {
        const body = this.game.snake?.body;
        if (!body || body.length < 2) return { x: 1, y: 0 };
        const idx = this.module.slotIndex || 0;
        const current = body[idx];
        const next = body[Math.max(0, idx - 1)] || body[Math.min(body.length - 1, idx + 1)];
        const dx = next.x - current.x;
        const dy = next.y - current.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        return len > 0 ? { x: dx / len, y: dy / len } : { x: 1, y: 0 };
    }

    /**
     * 查找最近敌人
     */
    findNearestEnemy(range = Infinity) {
        const pos = this.getPosition();
        if (!pos) return null;
        let nearest = null;
        let minDist = range;
        this.game.enemies.forEach((enemy) => {
            if (!enemy.active) return;
            const dist = pos.distanceTo(enemy.pos);
            if (dist < minDist) {
                minDist = dist;
                nearest = enemy;
            }
        });
        return nearest;
    }

    /**
     * 查找血量最高敌人
     */
    findHighestHpEnemy(range = Infinity) {
        const pos = this.getPosition();
        if (!pos) return null;
        let highest = null;
        let maxHp = -1;
        this.game.enemies.forEach((enemy) => {
            if (!enemy.active) return;
            const dist = pos.distanceTo(enemy.pos);
            if (dist > range) return;
            if (enemy.hp > maxHp) {
                maxHp = enemy.hp;
                highest = enemy;
            }
        });
        return highest;
    }

    /**
     * 获取运行时数据
     */
    getRuntime(key, defaultValue = null) {
        if (!this.runtime[key]) {
            this.runtime[key] = defaultValue;
        }
        return this.runtime[key];
    }

    /**
     * 设置运行时数据
     */
    setRuntime(key, value) {
        this.runtime[key] = value;
    }
}

