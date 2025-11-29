import { Vec2 } from '../Utils.js';
import { CONFIG } from '../Config.js';
import { Easing, Tween } from '../Utils.js';
import { eventBus, EVENTS } from '../events/EventManager.js';

/**
 * SynergyUI - 羁绊UI反馈系统
 * 处理羁绊激活时的视觉反馈（连线、弹窗、文字）
 */
export class SynergyUI {
    constructor(game) {
        this.game = game;
        this.activeSynergies = new Map(); // 激活的羁绊
        this.synergyMessages = []; // 消息队列
        this.setupEventListeners();
    }

    setupEventListeners() {
        eventBus.on(EVENTS.SYNERGY_ACTIVATED, (data) => {
            this.onSynergyActivated(data);
        });
    }

    /**
     * 当羁绊激活时
     */
    onSynergyActivated(data) {
        // 添加到消息队列（防止瞬间弹出太多）
        this.synergyMessages.push({
            ...data,
            startTime: Date.now(),
            duration: 3000, // 显示3秒
            progress: 0
        });

        // 标记为激活
        this.activeSynergies.set(data.synergyId, {
            ...data,
            active: true
        });
    }

    /**
     * 更新羁绊UI
     */
    update(delta) {
        // 更新消息队列
        this.synergyMessages.forEach(msg => {
            msg.progress = Math.min(1, (Date.now() - msg.startTime) / msg.duration);
        });
        this.synergyMessages = this.synergyMessages.filter(msg => msg.progress < 1);
    }

    /**
     * 渲染羁绊UI
     */
    render(renderer, alpha = 1, time = 0) {
        const ctx = renderer.ctx;
        const canvas = renderer.canvas;
        
        // 绘制羁绊连线
        this.renderSynergyLines(renderer, time);
        
        // 绘制羁绊弹窗
        this.synergyMessages.forEach(msg => {
            this.renderSynergyPopup(ctx, canvas, msg, alpha, time);
        });
    }

    /**
     * 绘制羁绊连线（在相关模块之间）
     */
    renderSynergyLines(renderer, time) {
        if (!this.game.snake) return;
        
        this.activeSynergies.forEach((synergy, synergyId) => {
            if (!synergy.active) return;
            
            // 获取拥有相同元素的模块位置
            const modules = this.game.snake.getModules();
            const modulePositions = [];
            
            modules.forEach((module, index) => {
                if (!module) return;
                const segment = this.game.snake.body[index];
                if (!segment) return;
                
                // 检查是否激活了对应羁绊（简化：如果羁绊激活，所有模块都可以连线）
                // 实际应该检查模块自身的元素属性，这里先简化
                if (synergy.active) {
                    modulePositions.push({
                        pos: segment,
                        index: index
                    });
                }
            });
            
            // 如果至少有2个模块，绘制连线
            if (modulePositions.length >= 2) {
                const color = synergy.icon === '🔥' ? '#FF4400' : 
                             synergy.icon === '⚡' ? '#FFD700' : '#00FFFF';
                
                // 在相邻的模块之间绘制连线
                for (let i = 0; i < modulePositions.length - 1; i++) {
                    const pos1 = modulePositions[i].pos;
                    const pos2 = modulePositions[i + 1].pos;
                    this.drawSynergyLine(renderer, pos1, pos2, color, time);
                }
            }
        });
    }

    /**
     * 绘制单条连线（贝塞尔曲线）
     */
    drawSynergyLine(renderer, pos1, pos2, color, time) {
        const ctx = renderer.ctx;
        const p1 = renderer.gridToPixel(pos1);
        const p2 = renderer.gridToPixel(pos2);
        
        ctx.save();
        
        // 脉冲效果
        const pulse = 0.7 + 0.3 * Math.sin(time * 0.005);
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.shadowColor = color;
        ctx.shadowBlur = 15;
        
        // 绘制贝塞尔曲线
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        
        // 控制点（稍微弯曲）
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        const offset = Math.sin(time * 0.01) * 20;
        
        ctx.bezierCurveTo(
            midX - offset, midY - offset,
            midX + offset, midY + offset,
            p2.x, p2.y
        );
        
        ctx.stroke();
        
        // 绘制能量点
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p1.x, p1.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, 4, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 绘制羁绊弹窗
     */
    renderSynergyPopup(ctx, canvas, msg, alpha, time) {
        ctx.save();
        
        // 位置：屏幕中央上方
        const x = canvas.width / 2;
        const y = canvas.height * 0.15;
        
        // 缩放动画（弹性弹出）
        let scale = 0;
        if (msg.progress < 0.2) {
            scale = Easing.easeOutBack(msg.progress / 0.2);
        } else if (msg.progress < 0.8) {
            scale = 1;
        } else {
            scale = 1 - Easing.easeInExpo((msg.progress - 0.8) / 0.2);
        }
        
        // 抖动效果（故障效果）
        const glitchX = msg.progress < 0.3 ? (Math.random() - 0.5) * 3 : 0;
        const glitchY = msg.progress < 0.3 ? (Math.random() - 0.5) * 3 : 0;
        
        ctx.translate(x + glitchX, y + glitchY);
        ctx.scale(scale, scale);
        
        // 绘制背景（半透明黑色）
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(-150, -40, 300, 80);
        
        // 绘制边框
        ctx.strokeStyle = msg.icon === '🔥' ? '#FF4400' : 
                         msg.icon === '⚡' ? '#FFD700' : '#00FFFF';
        ctx.lineWidth = 3;
        ctx.strokeRect(-150, -40, 300, 80);
        
        // 绘制图标
        ctx.font = 'bold 48px Arial';
        ctx.fillStyle = ctx.strokeStyle;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(msg.icon, -80, 0);
        
        // 绘制文字（逐字解码效果）
        const text = `>> ${msg.name} <<`;
        const revealProgress = Math.min(1, msg.progress * 2);
        const charsToShow = Math.floor(text.length * revealProgress);
        const visibleText = text.substring(0, charsToShow);
        
        ctx.font = 'bold 20px "JetBrains Mono", monospace';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(visibleText, 40, 0);
        
        // 绘制闪烁的提示符
        if (revealProgress < 1 && Math.floor(time / 500) % 2) {
            ctx.fillText('_', 40 + ctx.measureText(visibleText).width, 0);
        }
        
        ctx.restore();
    }

    /**
     * 清除所有羁绊显示
     */
    clear() {
        this.activeSynergies.clear();
        this.synergyMessages = [];
    }
}

