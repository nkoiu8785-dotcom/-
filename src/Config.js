/**
 * 全局配置常量：
 * - 画布尺寸、网格大小
 * - 固定逻辑帧率
 * - 颜色主题
 */
export const CONFIG = {
    SCREEN_WIDTH: 800,
    SCREEN_HEIGHT: 600,
    CELL_SIZE: 20,
    TICK_RATE: 100,
    INITIAL_LENGTH: 5,
    MAX_LENGTH: 18,
    AWAKENING_SCORE: 100,
    FOOD_TARGET_COUNT: 5,
    COLORS: {
        BG: '#000000',
        GRID: '#1a1a1a',
        SNAKE_HEAD: '#ffffff',
        SNAKE_BODY: '#00ff00',
        ENEMY: '#ff0000'
    }
};

export const SCORE_REWARDS = [
    { score: 100, type: 'FIRST_MODULE' },
    { score: 220, type: 'ELEMENT_PACK' },
    { score: 360, type: 'LOOT_PACK' },
    { score: 520, type: 'ELEMENT_PACK' },
    { score: 700, type: 'LOOT_PACK' }
];

export const ELEMENT_PACK_IDS = [
    'element_pyro',
    'element_cryo',
    'element_toxic',
    'element_volt',
    'element_void',
    'element_glitch'
];

