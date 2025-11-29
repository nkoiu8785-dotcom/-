/**
 * EventManager - 全局事件总线系统
 * 实现发布-订阅模式，解耦游戏逻辑与视听反馈
 */
export class EventManager {
    constructor() {
        this.listeners = new Map();
    }

    /**
     * 订阅事件
     * @param {string} eventType - 事件类型
     * @param {Function} callback - 回调函数
     * @returns {Function} - 取消订阅函数
     */
    on(eventType, callback) {
        if (!this.listeners.has(eventType)) {
            this.listeners.set(eventType, []);
        }
        this.listeners.get(eventType).push(callback);

        // 返回取消订阅函数
        return () => {
            const callbacks = this.listeners.get(eventType);
            if (callbacks) {
                const index = callbacks.indexOf(callback);
                if (index > -1) {
                    callbacks.splice(index, 1);
                }
            }
        };
    }

    /**
     * 订阅事件（只触发一次）
     */
    once(eventType, callback) {
        const wrappedCallback = (...args) => {
            callback(...args);
            this.off(eventType, wrappedCallback);
        };
        return this.on(eventType, wrappedCallback);
    }

    /**
     * 取消订阅
     */
    off(eventType, callback) {
        const callbacks = this.listeners.get(eventType);
        if (callbacks) {
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    /**
     * 发布事件
     * @param {string} eventType - 事件类型
     * @param {*} data - 事件数据
     */
    emit(eventType, data = {}) {
        const callbacks = this.listeners.get(eventType);
        if (callbacks) {
            // 复制数组，防止在回调中修改listeners导致问题
            [...callbacks].forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Error in event listener for ${eventType}:`, error);
                }
            });
        }
    }

    /**
     * 清除所有监听器
     */
    clear() {
        this.listeners.clear();
    }
}

// 全局单例
export const eventBus = new EventManager();

// 事件类型常量
export const EVENTS = {
    // 拾取相关
    FOOD_PICKUP: 'FOOD_PICKUP',
    ELEMENT_PICKUP: 'ELEMENT_PICKUP',
    
    // 战斗相关
    ENEMY_HIT: 'ENEMY_HIT',
    ENEMY_KILLED: 'ENEMY_KILLED',
    PLAYER_DAMAGE: 'PLAYER_DAMAGE',
    
    // 模块相关
    MODULE_INSTALLED: 'MODULE_INSTALLED',
    MODULE_FIRED: 'MODULE_FIRED',
    
    // 羁绊相关
    SYNERGY_ACTIVATED: 'SYNERGY_ACTIVATED',
    
    // 元素反应
    ELEMENT_REACTION: 'ELEMENT_REACTION',
    
    // 游戏状态
    GAME_START: 'GAME_START',
    GAME_OVER: 'GAME_OVER',
    LEVEL_UP: 'LEVEL_UP'
};

