import { Vec2 } from '../Utils.js';
import { FOOD_ITEMS } from '../data/Blueprints.js';

/**
 * Food 代表场景中的数据块/香蕉/插件/补给箱。
 */
export class Food {
    constructor(definition, x, y) {
        this.definition = definition;
        this.pos = new Vec2(x, y);
        this.active = true;
    }

    static random(x, y, allowLoot = true) {
        const pool = FOOD_ITEMS.filter((item) => {
            if (!allowLoot && item.id === 'loot_box') return false;
            if (!allowLoot && item.element) return false;
            return true;
        });
        const def = pool[Math.floor(Math.random() * pool.length)];
        return new Food(def, x, y);
    }
}

