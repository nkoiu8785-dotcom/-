import { Vec2 } from './Utils.js';

/**
 * InputManager 负责监听玩家输入，并通过“缓冲区”方式在固定帧率内生效。
 */
export class InputManager {
    constructor() {
        this.direction = new Vec2(1, 0);
        this.nextDirection = new Vec2(1, 0);
        this.lastProcessedDir = new Vec2(1, 0);

        window.addEventListener('keydown', (e) => this.handleKey(e));
    }

    handleKey(e) {
        switch (e.key) {
            case 'w':
            case 'ArrowUp':
                this.bufferDir(0, -1);
                break;
            case 's':
            case 'ArrowDown':
                this.bufferDir(0, 1);
                break;
            case 'a':
            case 'ArrowLeft':
                this.bufferDir(-1, 0);
                break;
            case 'd':
            case 'ArrowRight':
                this.bufferDir(1, 0);
                break;
            case ' ':
                if (window.gameInstance) {
                    window.gameInstance.onSpacePressed();
                }
                break;
        }
    }

    bufferDir(x, y) {
        const newDir = new Vec2(x, y);
        if (
            newDir.x + this.lastProcessedDir.x !== 0 ||
            newDir.y + this.lastProcessedDir.y !== 0
        ) {
            this.nextDirection = newDir;
        }
    }

    getCommand() {
        this.direction = this.nextDirection;
        this.lastProcessedDir = this.direction;
        return this.direction;
    }
}

