import { Game } from './src/Game.js';

/**
 * main.js 作为入口文件，仅负责创建 Game 实例并挂到 window 方便调试。
 */
window.addEventListener('load', () => {
    window.gameInstance = new Game();
});

