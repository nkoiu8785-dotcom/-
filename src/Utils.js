/**
 * Vec2 用于描述网格坐标与方向，提供常用向量操作。
 */
export class Vec2 {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }

    add(v) {
        return new Vec2(this.x + v.x, this.y + v.y);
    }

    sub(v) {
        return new Vec2(this.x - v.x, this.y - v.y);
    }

    scale(s) {
        return new Vec2(this.x * s, this.y * s);
    }

    length() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    normalize() {
        const len = this.length();
        if (len === 0) return new Vec2(0, 0);
        return new Vec2(this.x / len, this.y / len);
    }

    lerp(to, alpha) {
        return new Vec2(
            this.x + (to.x - this.x) * alpha,
            this.y + (to.y - this.y) * alpha
        );
    }

    equals(v) {
        return this.x === v.x && this.y === v.y;
    }

    copy() {
        return new Vec2(this.x, this.y);
    }

    distanceTo(v) {
        return Math.sqrt(
            (this.x - v.x) * (this.x - v.x) + (this.y - v.y) * (this.y - v.y)
        );
    }
    
    dot(v) {
        return this.x * v.x + this.y * v.y;
    }
}

/**
 * 缓动函数库 (Easing Functions)
 * 用于实现流畅的UI动画
 */
export const Easing = {
    linear: (t) => t,
    easeInQuad: (t) => t * t,
    easeOutQuad: (t) => t * (2 - t),
    easeInOutQuad: (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
    easeInExpo: (t) => t === 0 ? 0 : Math.pow(2, 10 * (t - 1)),
    easeOutExpo: (t) => t === 1 ? 1 : 1 - Math.pow(2, -10 * t),
    easeOutBack: (t) => {
        const c1 = 1.70158;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    easeInElastic: (t) => {
        const c4 = (2 * Math.PI) / 3;
        return t === 0 ? 0 : t === 1 ? 1 : -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * c4);
    },
    easeOutElastic: (t) => {
        const c4 = (2 * Math.PI) / 3;
        return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    }
};

/**
 * Tween 动画类
 * 用于控制对象属性的平滑过渡
 */
export class Tween {
    constructor(object, property, target, duration, easing = Easing.linear, onComplete = null) {
        this.object = object;
        this.property = property;
        this.startValue = object[property];
        this.targetValue = target;
        this.duration = duration;
        this.easing = easing;
        this.onComplete = onComplete;
        this.elapsed = 0;
        this.active = true;
    }

    update(delta) {
        if (!this.active) return false;
        
        this.elapsed += delta;
        const progress = Math.min(this.elapsed / this.duration, 1);
        const eased = this.easing(progress);
        
        this.object[this.property] = this.startValue + (this.targetValue - this.startValue) * eased;
        
        if (progress >= 1) {
            this.object[this.property] = this.targetValue;
            this.active = false;
            if (this.onComplete) {
                this.onComplete();
            }
            return false;
        }
        
        return true;
    }

    cancel() {
        this.active = false;
    }
}

/**
 * TweenManager - 管理所有活动的Tween动画
 */
export class TweenManager {
    constructor() {
        this.tweens = [];
    }

    add(tween) {
        this.tweens.push(tween);
        return tween;
    }

    update(delta) {
        this.tweens = this.tweens.filter(tween => tween.update(delta));
    }

    clear() {
        this.tweens = [];
    }
}

