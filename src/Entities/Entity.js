import { Vec2 } from '../Utils.js';

/**
 * Entity 作为所有场景对象的基类，包含坐标/颜色/激活状态。
 */
export class Entity {
    constructor(x, y, color) {
        this.pos = new Vec2(x, y);
        this.color = color;
        this.active = true;
    }
}

