import { CONFIG } from './Config.js';

const CELL = CONFIG.CELL_SIZE;

const MODULE_ICONS = {
    railgun: '⚡',
    droneHangar: '✈',
    phaseRipper: '⚔',
    arcEmitter: '⚡',
    chronoPrism: '◇',
    gravityWell: '◉',
    rearguardCannon: '◄',
    twinSideGuns: '◄►',
    nanoRepair: '+',
    radarDish: '◐',
    autoTurret: '▲',
    orbitGen: '⊚',
    autoFire: '▲',
    chargedShot: '◆',
    sideLaser: '〣',
    dropMine: '◎',
    scatterShot: '✦',
    homingMissile: '✈',
    shockwave: '◉',
    orbitingOrb: '⊚',
    shield: '⛨',
    coolant: '≋',
    projectileModifier: '✶',
    dataMiner: '$',
    magnetField: '⌁',
    slowField: '∿'
};

/**
 * Renderer 只负责 Canvas 绘制，与游戏逻辑解耦。
 */
export class Renderer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width;
        this.height = this.canvas.height;
        this.noiseCanvas = document.createElement('canvas');
        this.noiseCanvas.width = this.width;
        this.noiseCanvas.height = this.height;
        this.noiseCtx = this.noiseCanvas.getContext('2d');
        this.noiseTick = 0;
        this.game = null; // 将由Game类设置
    }

    /**
     * 高保真背景渲染：
     * - 深空底色
     * - 无限霓虹网格（发光、呼吸）
     * - 环境粒子
     * - 扫描线 / 噪点 / 色差 / 暗角
     */
    drawBackdrop(time = 0) {
        const ctx = this.ctx;
        const t = time * 0.001;
        ctx.save();

        // 深空背景
        ctx.fillStyle = '#020205';
        ctx.fillRect(0, 0, this.width, this.height);

        // 霓虹地板网格 + 环境粒子
        this.drawInfiniteGrid(t);
        this.drawAmbientParticles(t);

        // 后处理：扫描线 + 噪点 + 色差 + 暗角
        this.drawScanlines(t);
        this.drawNoise(t);
        this.drawChromaticAberration(t);

        const vignette = ctx.createRadialGradient(
            this.width / 2,
            this.height / 2,
            this.width * 0.2,
            this.width / 2,
            this.height / 2,
            this.width * 0.75
        );
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, 'rgba(0,0,0,0.65)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, this.width, this.height);

        ctx.restore();
    }

    /**
     * 无限霓虹网格地板（来源于 VISUAL_ARCHITECT_V1 的改造版）
     */
    drawInfiniteGrid(t) {
        const ctx = this.ctx;
        ctx.save();

        // additive blending 提升发光感
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineWidth = 1;

        const GRID_SIZE = CONFIG.CELL_SIZE * 2; // 40px 网格
        const W = this.width;
        const H = this.height;

        // 时间偏移，产生缓慢流动感
        const speed = 30; // 像素/秒
        const offsetX = (t * speed) % GRID_SIZE;
        const offsetY = (t * speed) % GRID_SIZE;

        // 垂直线
        for (let x = -GRID_SIZE; x <= W + GRID_SIZE; x += GRID_SIZE) {
            const dist = Math.abs((x - offsetX) - W / 2) / (W / 2);
            const alpha = Math.max(0, 1 - dist * 1.2);
            ctx.strokeStyle = `rgba(0, 243, 255, ${alpha * 0.16})`;
            ctx.beginPath();
            ctx.moveTo(x - offsetX, 0);
            ctx.lineTo(x - offsetX, H);
            ctx.stroke();
        }

        // 水平线
        for (let y = -GRID_SIZE; y <= H + GRID_SIZE; y += GRID_SIZE) {
            const dist = Math.abs((y - offsetY) - H / 2) / (H / 2);
            const alpha = Math.max(0, 1 - dist * 1.2);
            ctx.strokeStyle = `rgba(0, 243, 255, ${alpha * 0.16})`;
            ctx.beginPath();
            ctx.moveTo(0, y - offsetY);
            ctx.lineTo(W, y - offsetY);
            ctx.stroke();
        }

        ctx.globalCompositeOperation = 'source-over';
        ctx.restore();
    }

    /**
     * 环境粒子：模拟被霓虹灯照亮的尘埃
     */
    drawAmbientParticles(t) {
        const ctx = this.ctx;
        const W = this.width;
        const H = this.height;

        ctx.save();
        for (let i = 0; i < 24; i += 1) {
            const px = Math.sin(t * 0.9 + i) * (W / 2) + W / 2;
            const py = Math.cos(t * 0.6 + i * 3) * (H / 2) + H / 2;
            const size = 0.5 + (i % 3) * 0.5;

            ctx.fillStyle = `rgba(255,255,255,${0.15 + (i % 5) * 0.03})`;
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ffffff';
            ctx.beginPath();
            ctx.arc(px, py, size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    drawScanlines(t) {
        const ctx = this.ctx;
        const shift = Math.sin(t * 1.5) * 3;
        ctx.save();
        ctx.translate(shift, 0);
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        for (let y = 0; y < this.height; y += 2) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(this.width, y);
            ctx.stroke();
        }
        ctx.restore();
    }

    drawNoise(time) {
        if (time - this.noiseTick > 0.05) {
            this.noiseTick = time;
            const nctx = this.noiseCtx;
            nctx.clearRect(0, 0, this.width, this.height);
            nctx.fillStyle = 'rgba(255,255,255,0.05)';
            for (let i = 0; i < 350; i += 1) {
                const x = Math.random() * this.width;
                const y = Math.random() * this.height;
                nctx.fillRect(x, y, 1, 1);
            }
        }
        this.ctx.save();
        this.ctx.globalAlpha = 0.25;
        this.ctx.drawImage(this.noiseCanvas, 0, 0);
        this.ctx.restore();
    }

    drawChromaticAberration(t) {
        const ctx = this.ctx;
        const shift = 2 + Math.sin(t * 0.7) * 1.5;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = 'rgba(255, 0, 120, 1)';
        ctx.fillRect(-shift, 0, this.width, this.height);
        ctx.fillStyle = 'rgba(0, 180, 255, 1)';
        ctx.fillRect(shift, 0, this.width, this.height);
        ctx.restore();
    }

    /**
     * 绘制能量脊椎连接线（节与节之间的发光连接）
     */
    drawEnergySpine(segments, alpha = 1) {
        if (segments.length < 2) return;
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = alpha * 0.6;
        ctx.strokeStyle = 'rgba(0, 243, 255, 0.4)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(0, 243, 255, 0.5)';
        ctx.shadowBlur = 8;

        for (let i = 0; i < segments.length - 1; i++) {
            const curr = this.gridToPixel(segments[i]);
            const next = this.gridToPixel(segments[i + 1]);
            ctx.beginPath();
            ctx.moveTo(curr.x, curr.y);
            ctx.lineTo(next.x, next.y);
            ctx.stroke();
        }

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    drawSnake(snake, alpha = 1, time = 0) {
        if (!snake) return;
        const segments = snake.getInterpolatedBody(alpha);
        if (!segments.length) return;
        const ctx = this.ctx;

        ctx.save();

        // 1. 绘制能量脊椎连接线（在所有体节之前）
        this.drawEnergySpine(segments, alpha);

        // 2. 渲染每个体节（从尾部到头部，确保头部在最上层）
        segments.forEach((segment, index) => {
            const module = snake.getModuleAt(index);
            const { x, y } = this.gridToPixel(segment);
            
            // 计算体节角度（基于前后节的方向）
            let angle = 0;
            if (index === 0 && segments.length > 1) {
                // 头部：朝向下一节
                const next = this.gridToPixel(segments[1]);
                angle = Math.atan2(next.y - y, next.x - x);
            } else if (index > 0) {
                // 体节：朝向上一节
                const prev = this.gridToPixel(segments[index - 1]);
                angle = Math.atan2(y - prev.y, x - prev.x);
            }

            const prevSegment = index > 0 ? segments[index - 1] : null;
            const nextSegment = index < segments.length - 1 ? segments[index + 1] : null;

            // 使用新的视觉系统渲染体节
            if (index === 0) {
                // 头部使用专门的渲染函数（在 drawSnakeHead 中处理）
            } else {
                // 体节使用 visual 字段渲染
                this.renderSegmentByModuleVisual(x, y, angle, module, prevSegment, nextSegment, time);
            }

            // 3. 保留特殊效果渲染（这些是动态的，需要 runtime 数据）
            if (module) {
                // 相位撕裂者刀刃
                if (module.blueprint.behavior?.type === 'phaseRipper') {
                    const runtime = this.game?.combatSystem?.getRuntime(module);
                    if (runtime && runtime.bladeLength) {
                        this.drawPhaseRipperBlade(segment, runtime, ctx, index, segments);
                    }
                }

                // Railgun充能状态
                if (module.blueprint.behavior?.type === 'railgun') {
                    const runtime = this.game?.combatSystem?.getRuntime(module);
                    if (runtime && runtime.state === 'CHARGING') {
                        const chargePercent = runtime.chargeTime / (module.getStat?.('chargeTime') || 1500);
                        ctx.strokeStyle = module.blueprint.color || '#ff6b6b';
                        ctx.lineWidth = 2;
                        ctx.shadowColor = module.blueprint.color || '#ff6b6b';
                        ctx.shadowBlur = 10;
                        ctx.beginPath();
                        ctx.arc(x, y, 12, 0, Math.PI * 2 * chargePercent);
                        ctx.stroke();
                        ctx.shadowBlur = 0;
                    }
                }

                // 自动炮台（使用新的渲染系统，但保留原有函数作为备用）
                if (module.blueprint.behavior?.type === 'autoTurret') {
                    const runtime = this.game?.combatSystem?.getRuntime(module);
                    if (runtime) {
                        // 已经在 renderTurretSegment 中渲染，这里可以添加额外效果
                    }
                }

                // 逻辑环发生器的环绕球（在 drawOrbitGen 中已处理，但需要确保体节已渲染）
                if (module.blueprint.behavior?.type === 'orbitGen') {
                    const runtime = this.game?.combatSystem?.getRuntime(module);
                    if (runtime && runtime.orbs) {
                        this.drawOrbitGen(x, y, segment, module, runtime, ctx, time);
                    }
                }
            }
        });

        // 4. 最后渲染头部（确保在最上层）
        this.drawSnakeHead(segments, time);
        
        ctx.restore();
    }

    drawPhaseRipperBlade(segment, runtime, ctx, index, segments) {
        if (!runtime.direction || !runtime.bladeLength) return;
        
        const { x, y } = this.gridToPixel(segment);
        const dir = runtime.direction;
        const length = runtime.bladeLength * CONFIG.CELL_SIZE;
        const width = (runtime.bladeWidth || 0.8) * CONFIG.CELL_SIZE;
        const isOverdrive = runtime.isOverdrive;
        
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(dir.y, dir.x));
        
        const gradient = ctx.createLinearGradient(0, 0, length, 0);
        const color = isOverdrive ? '#ff00ff' : '#95e1d3';
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        
        ctx.fillStyle = gradient;
        ctx.shadowColor = color;
        ctx.shadowBlur = isOverdrive ? 24 : 12;
        
        const drawBlade = () => {
            ctx.beginPath();
            ctx.moveTo(0, -width / 2);
            ctx.lineTo(length, -width);
            ctx.lineTo(length, width);
            ctx.lineTo(0, width / 2);
            ctx.closePath();
            ctx.fill();
        };
        
        drawBlade();
        ctx.scale(-1, 1);
        drawBlade();
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    drawAutoTurret(x, y, module, runtime, ctx, time) {
        const angle = runtime.angle || 0;
        const recoilOffset = runtime.recoilOffset || 0;
        const targetAngle = runtime.targetAngle || angle;
        const level = module.level || 1;
        
        ctx.save();
        ctx.translate(x, y);
        
        // 1. 绘制底座（随等级变化的圆形）
        ctx.fillStyle = level >= 3 ? '#554000' : '#333';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        
        // LED状态灯（索敌时为红色 / 金色，否则黄色呼吸）
        const hasTarget = Math.abs(angle - targetAngle) < 0.3;
        const pulse = 0.6 + 0.4 * Math.sin(time * 0.01);
        ctx.fillStyle = hasTarget
            ? level >= 3
                ? '#ffdd00'
                : '#ff0000'
            : `rgba(255, 255, 0, ${pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 2. 旋转画布绘制炮塔
        ctx.rotate(angle);
        
        // 3. 绘制炮管（应用后坐力偏移）
        ctx.fillStyle = module.blueprint.color || '#ff8c42';
        ctx.shadowColor =
            level >= 3 ? '#ffd700' : module.blueprint.color || '#ff8c42';
        ctx.shadowBlur = level >= 3 ? 18 : level === 2 ? 12 : 8;
        
        // 根据等级绘制多根炮管：
        // Lv.1：单管
        // Lv.2：双联装（上下各一）
        // Lv.3：三联装 + 更长炮管
        const barrelLength = level >= 3 ? 16 : 12;
        const barrelOffsets =
            level >= 3 ? [-3, 0, 3] : level === 2 ? [-2.5, 2.5] : [0];

        barrelOffsets.forEach((offsetY) => {
            ctx.fillRect(0 - recoilOffset, -2 + offsetY, barrelLength, 4);
        });
        
        // 枪口焰（射击瞬间）
        if (recoilOffset > 3) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(12 - recoilOffset, 0, 4, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // 4. 绘制炮塔核心
        ctx.fillStyle = level >= 3 ? '#ffeaa7' : '#fff';
        ctx.fillRect(-3, -3, 6, 6);
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    drawOrbitGen(x, y, segment, module, runtime, ctx, time) {
        ctx.save();
        ctx.translate(x, y);
        
        // 1. 绘制中心发生器（同心圆环，带呼吸效果）
        const pulse = 1 + Math.sin(time * 0.005) * 0.1;
        ctx.scale(pulse, pulse);
        
        ctx.strokeStyle = module.blueprint.color || '#00f3ff';
        ctx.lineWidth = 2;
        ctx.shadowColor = module.blueprint.color || '#00f3ff';
        ctx.shadowBlur = 8;
        
        // 外圆环
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.stroke();
        
        // 内圆环
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.restore();
        
        // 2. 绘制环绕球
        const orbitRadius = (module.getStat?.('orbitRadius') || 1.6) * CONFIG.CELL_SIZE;
        const orbitAngle = runtime.orbitAngle || 0;
        
        ctx.fillStyle = module.blueprint.color || '#00f3ff';
        ctx.shadowColor = module.blueprint.color || '#00f3ff';
        ctx.shadowBlur = 15;
        
        runtime.orbs.forEach((orb) => {
            const currentAngle = orbitAngle + orb.angle;
            const orbX = x + Math.cos(currentAngle) * orbitRadius;
            const orbY = y + Math.sin(currentAngle) * orbitRadius;
            
            // 绘制球体
            ctx.beginPath();
            ctx.arc(orbX, orbY, 5, 0, Math.PI * 2);
            ctx.fill();
            
            // 可选：绘制拖尾（简化版）
            const trailLength = 3;
            for (let i = 1; i <= trailLength; i++) {
                const trailAngle = currentAngle - i * 0.1;
                const trailX = x + Math.cos(trailAngle) * orbitRadius;
                const trailY = y + Math.sin(trailAngle) * orbitRadius;
                ctx.globalAlpha = 0.3 / i;
                ctx.beginPath();
                ctx.arc(trailX, trailY, 3, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1.0;
        });
        
        ctx.shadowBlur = 0;
    }

    /**
     * 渲染机械蛇头 (Mecha Head Core)
     * 参考案例：流线型重装甲机械头骨，带能量缝隙和光学传感器
     */
    /**
     * 蛇头：顶级掠食者 (Apex Predator V3)
     * 特点：巨大的锯齿颚、红色凶眼、暴露反应堆
     */
    renderMechaHead(x, y, angle, time = 0) {
        const ctx = this.ctx;
        const scale = CONFIG.CELL_SIZE / 20; // 适配 CELL_SIZE
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // A. 颈部连接 (强化版) - 更粗的连接线
        ctx.lineWidth = 10;
        ctx.strokeStyle = "#00ff41";
        ctx.shadowBlur = 20;
        ctx.shadowColor = "#00ff41";
        ctx.beginPath();
        ctx.moveTo(-10 * scale, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();

        // B. 机械巨颚 (Massive Mandibles) - 锯齿状
        const bite = Math.sin(time * 0.15) * 0.15 + 0.1; // 增大开合幅度
        
        ctx.fillStyle = "#0a1510";
        ctx.strokeStyle = "#00ff41";
        ctx.lineWidth = 2;
        ctx.shadowBlur = 0;
        
        const drawJaw = (side) => {
            ctx.save();
            ctx.rotate(side * bite);
            ctx.beginPath();
            // 基部
            ctx.moveTo(2 * scale, side * 4 * scale);
            // 外侧装甲
            ctx.lineTo(8 * scale, side * 7 * scale);
            // 尖端锯齿
            ctx.lineTo(14 * scale, side * 8 * scale); // 主牙尖
            ctx.lineTo(11 * scale, side * 5 * scale); // 回勾
            ctx.lineTo(12 * scale, side * 4 * scale); // 第二牙
            ctx.lineTo(8 * scale, side * 2 * scale);  // 内侧
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // 内部发光刃口
            ctx.shadowBlur = 15;
            ctx.strokeStyle = "#fff";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();
        };
        
        drawJaw(-1); // 左颚
        drawJaw(1);  // 右颚

        // C. 头盖骨装甲 (Armored Cranium) - 更具侵略性的角度
        ctx.fillStyle = "#020a05";
        ctx.strokeStyle = "#00ff41";
        ctx.lineWidth = 2;
        ctx.shadowBlur = 25;
        ctx.shadowColor = "#00ff41";
        ctx.beginPath();
        ctx.moveTo(9 * scale, 0);       // 鼻尖
        ctx.lineTo(0 * scale, 6 * scale);     // 右颧骨
        ctx.lineTo(-6 * scale, 4 * scale);    // 右后脑
        ctx.lineTo(-8 * scale, 0);      // 后颈中点
        ctx.lineTo(-6 * scale, -4 * scale);   // 左后脑
        ctx.lineTo(0 * scale, -6 * scale);    // 左颧骨
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // D. 凶残视觉传感器 (Aggressive Optics) - 红色棱角状
        ctx.fillStyle = "#ff0055"; 
        ctx.shadowColor = "#ff0055";
        ctx.shadowBlur = 20;
        ctx.beginPath();
        // 左眼
        ctx.moveTo(1 * scale, -2 * scale);
        ctx.lineTo(5 * scale, -4 * scale);
        ctx.lineTo(2 * scale, -5 * scale);
        ctx.closePath();
        ctx.fill();
        // 右眼
        ctx.beginPath();
        ctx.moveTo(1 * scale, 2 * scale);
        ctx.lineTo(5 * scale, 4 * scale);
        ctx.lineTo(2 * scale, 5 * scale);
        ctx.closePath();
        ctx.fill();

        // E. 暴露核心反应堆 (Exposed Reactor) - 头部中央脉冲
        const pulse = (Math.sin(time * 0.3) + 1) / 2;
        ctx.fillStyle = `rgba(255, 255, 255, ${0.8 + pulse * 0.2})`;
        ctx.shadowColor = "#00ff41";
        ctx.shadowBlur = 30 * pulse;
        ctx.beginPath();
        ctx.moveTo(0, 2 * scale);
        ctx.lineTo(4 * scale, 0);
        ctx.lineTo(0, -2 * scale);
        ctx.lineTo(-2 * scale, 0);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 根据模块的 visual 字段渲染机械体节
     * 支持多种 archetype：segment_turret, segment_orbit, segment_base 等
     */
    renderSegmentByModuleVisual(x, y, angle, module, prevSegment, nextSegment, time = 0) {
        const visual = module?.blueprint?.visual;
        if (!visual) {
            // 默认基础体节
            this.renderBaseSegment(x, y, angle, module, time);
            return;
        }

        const archetype = visual.archetype;
        const level = module?.level || 1;
        const ctx = this.ctx;

        switch (archetype) {
            case 'segment_turret':
                this.renderTurretSegment(x, y, angle, module, time);
                break;
            case 'segment_orbit':
                this.renderOrbitSegment(x, y, angle, module, time);
                break;
            case 'segment_railgun':
                this.renderRailgunSegment(x, y, angle, module, time);
                break;
            case 'segment_phase_ripper':
                this.renderPhaseRipperSegment(x, y, angle, module, time);
                break;
            case 'segment_prism':
                this.renderPrismSegment(x, y, angle, module, time);
                break;
            case 'segment_radar':
                this.renderRadarSegment(x, y, angle, module, time);
                break;
            case 'segment_repair':
                this.renderRepairSegment(x, y, angle, module, time);
                break;
            case 'segment_hangar':
                this.renderHangarSegment(x, y, angle, module, time);
                break;
            case 'segment_cannon':
                this.renderCannonSegment(x, y, angle, module, time);
                break;
            case 'segment_twin_guns':
                this.renderTwinGunsSegment(x, y, angle, module, time);
                break;
            case 'segment_base':
                this.renderBaseSegment(x, y, angle, module, time);
                break;
            case 'segment_gravity_well':
                this.renderGravityWellSegment(x, y, angle, module, time);
                break;
            default:
                this.renderBaseSegment(x, y, angle, module, time);
                break;
        }
    }

    /**
     * 基础底座（所有模块通用）- 机械底板和能量连接点
     */
    renderBasePlate(ctx, x, y, size, color) {
        ctx.save();
        ctx.translate(x, y);

        // 机械底板
        ctx.fillStyle = '#08080c';
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.rect(-size / 2, -size / 2, size, size);
        ctx.fill();
        ctx.stroke();

        // 能量连接点（四角）
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.5;
        const corner = size / 2 - 2;
        ctx.fillRect(-corner, -corner, 2, 2);
        ctx.fillRect(corner - 2, -corner, 2, 2);
        ctx.fillRect(-corner, corner - 2, 2, 2);
        ctx.fillRect(corner - 2, corner - 2, 2, 2);
        ctx.globalAlpha = 1;

        ctx.restore();
    }

    /**
     * 基础体节：强化等离子导管 (Reinforced Plasma Conduit V3)
     * 特点：显著加粗的能量流，双层渲染增加体积感
     */
    renderBaseSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const baseColor = visual?.baseColor || '#0a1510';
        const energyColor = visual?.energyColor || module?.blueprint?.color || '#00ff41';
        const hasModule = !!module;
        const scale = CONFIG.CELL_SIZE / 20; // 适配 CELL_SIZE

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 噪声函数，用于能量抖动
        const noise = (t) => Math.sin(t * 0.5) * Math.cos(t * 0.3) * 0.5 + 0.5;

        // A. 核心能量导管 (The Conduit) - 显著加粗，双层渲染
        
        // 层1：能量光晕体积 (Volume Glow)
        ctx.shadowBlur = 30;
        ctx.shadowColor = "rgba(0, 255, 65, 0.5)";
        ctx.strokeStyle = "rgba(0, 255, 65, 0.2)";
        ctx.lineWidth = 14 * scale; // 非常宽的底色
        ctx.beginPath();
        ctx.moveTo(-12 * scale, 0);
        ctx.lineTo(12 * scale, 0);
        ctx.stroke();
        
        // 层2：高速核心流 (Core Stream)
        ctx.shadowBlur = 15;
        ctx.shadowColor = energyColor;
        ctx.strokeStyle = "#fff"; // 白热核心
        ctx.lineWidth = 5 * scale; // 加粗的核心
        ctx.setLineDash([10 * scale, 5 * scale]); // 更长的虚线段
        ctx.lineDashOffset = -time * 4; // 更快的流动速度
        ctx.beginPath();
        ctx.moveTo(-12 * scale, 0);
        ctx.lineTo(12 * scale, 0);
        ctx.stroke();
        
        ctx.setLineDash([]); // 重置
        ctx.shadowBlur = 0;

        // B. 悬浮装甲片 (Floating Plating) - 重新设计以适配更粗的身体
        ctx.fillStyle = baseColor;
        ctx.strokeStyle = "#00ff41"; // 边缘发光
        ctx.lineWidth = 1.5;
        
        // 增加一点随机抖动，模拟强大的能量流过
        const jitter = noise(time + x) * 1.5 * scale;
        
        // 上装甲
        ctx.beginPath();
        ctx.moveTo(-6 * scale, -7 * scale - jitter);
        ctx.lineTo(6 * scale, -7 * scale - jitter);
        ctx.lineTo(4 * scale, -4 * scale - jitter);
        ctx.lineTo(-4 * scale, -4 * scale - jitter);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        // 下装甲
        ctx.beginPath();
        ctx.moveTo(-6 * scale, 7 * scale + jitter);
        ctx.lineTo(6 * scale, 7 * scale + jitter);
        ctx.lineTo(4 * scale, 4 * scale + jitter);
        ctx.lineTo(-4 * scale, 4 * scale + jitter);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // C. 模块挂载点 (Mount Point) - 位置微调适配新宽度
        if (hasModule) {
            ctx.strokeStyle = "#00f3ff";
            ctx.lineWidth = 3;
            ctx.shadowColor = "#00f3ff";
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(0, 0, 4 * scale, 0, Math.PI * 2);
            ctx.stroke();
            
            // 能量钉
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, -8 * scale);
            ctx.lineTo(0, -12 * scale);
            ctx.moveTo(0, 8 * scale);
            ctx.lineTo(0, 12 * scale);
            ctx.stroke();
        } else {
            // 空插槽：暗淡的虚线框
            ctx.strokeStyle = "#333";
            ctx.setLineDash([2, 2]);
            ctx.beginPath();
            ctx.rect(-4 * scale, -4 * scale, 8 * scale, 8 * scale);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 炮台模块：旋转机械结构，带底座和炮管
     */
    renderTurretSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const baseColor = visual?.baseColor || '#1a1a1a';
        const turretColor = visual?.turretColor || module?.blueprint?.color || '#ff8c42';
        const level = module?.level || 1;
        const runtime = this.game?.combatSystem?.getRuntime(module);
        const turretAngle = runtime?.angle || 0;
        const targetAngle = runtime?.targetAngle || turretAngle;
        const recoilOffset = runtime?.recoilOffset || 0;
        const scale = 1;

        ctx.save();
        ctx.translate(x, y);

        // A. 连接脊椎（能量脊椎）
        if (module) {
            ctx.strokeStyle = 'rgba(0, 243, 255, 0.3)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-15 * scale, 0);
            ctx.lineTo(15 * scale, 0);
            ctx.stroke();
        }

        // B. 底座（跟随蛇身方向）
        ctx.rotate(angle);
        ctx.fillStyle = level >= 3 ? '#554000' : baseColor;
        ctx.strokeStyle = '#555';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.rect(-10 * scale, -10 * scale, 20 * scale, 20 * scale);
        ctx.fill();
        ctx.stroke();

        // LED状态灯
        const hasTarget = Math.abs(turretAngle - targetAngle) < 0.3;
        const pulse = 0.6 + 0.4 * Math.sin(time * 0.01);
        ctx.fillStyle = hasTarget
            ? (level >= 3 ? '#ffdd00' : '#ff0000')
            : `rgba(255, 255, 0, ${pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();

        // C. 炮塔（独立旋转瞄准）
        ctx.rotate(targetAngle - angle);

        // 炮管（根据等级）
        ctx.fillStyle = turretColor;
        ctx.shadowColor = level >= 3 ? '#ffd700' : turretColor;
        ctx.shadowBlur = level >= 3 ? 18 : level === 2 ? 12 : 8;

        const barrelLength = level >= 3 ? 16 : 12;
        const barrelOffsets = level >= 3 ? [-3, 0, 3] : level === 2 ? [-2.5, 2.5] : [0];

        barrelOffsets.forEach((offsetY) => {
            ctx.fillRect((5 + recoilOffset) * scale, (-2 + offsetY) * scale, barrelLength * scale, 3 * scale);
        });

        // 枪口焰
        if (recoilOffset > 3) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc((12 - recoilOffset) * scale, 0, 4, 0, Math.PI * 2);
            ctx.fill();
        }

        // 炮塔核心
        ctx.fillStyle = level >= 3 ? '#ffeaa7' : '#fff';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(0, 0, 6 * scale, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    /**
     * 逻辑环模块：反向旋转椭圆环 + 核心能量点
     */
    renderOrbitSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const baseColor = visual?.baseColor || '#051020';
        const orbitColor = visual?.orbitColor || module?.blueprint?.color || '#00f3ff';
        const level = module?.level || 1;
        const runtime = this.game?.combatSystem?.getRuntime(module);
        const orbitAngle = runtime?.orbitAngle || time * 0.05;
        const scale = CONFIG.CELL_SIZE / 20;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 绘制基础底座
        this.renderBasePlate(ctx, 0, 0, 16 * scale, orbitColor);

        // 核心磁场发生器 - 两个反向旋转的椭圆环
        ctx.strokeStyle = orbitColor;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 10;
        ctx.shadowColor = orbitColor;

        // 外环（逆时针旋转）
        ctx.save();
        ctx.rotate(orbitAngle);
        ctx.beginPath();
        ctx.ellipse(0, 0, 8 * scale, 4 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 内环（顺时针旋转）
        ctx.save();
        ctx.rotate(-orbitAngle);
        ctx.beginPath();
        ctx.ellipse(0, 0, 8 * scale, 4 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 核心能量点
        ctx.fillStyle = '#fff';
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(0, 0, 2 * scale, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.restore();

        // 环绕能量球在 drawOrbitGen 中处理
    }

    /**
     * Railgun 模块：重型狙击模块 - 充能抖动、加速线圈、激光瞄准线
     */
    renderRailgunSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const railgunColor = visual?.energyColor || module?.blueprint?.color || '#ff6b6b';
        const level = module?.level || 1;
        const runtime = this.game?.combatSystem?.getRuntime(module);
        const isCharging = runtime?.state === 'CHARGING';
        const chargePercent = isCharging 
            ? (runtime.chargeTime / (module.getStat?.('chargeTime') || 1500))
            : 0;
        const scale = CONFIG.CELL_SIZE / 20;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 绘制基础底座
        this.renderBasePlate(ctx, 0, 0, 16 * scale, railgunColor);

        // 充能抖动效果
        const charge = chargePercent;
        const shake = charge > 0.8 ? (Math.random() - 0.5) * 2 : 0;
        ctx.translate(0, shake);

        // 炮管主体（长矩形）
        ctx.fillStyle = '#111';
        ctx.strokeStyle = railgunColor;
        ctx.lineWidth = 1;
        ctx.fillRect(-4 * scale, -2 * scale, 8 * scale, 16 * scale);
        ctx.strokeRect(-4 * scale, -2 * scale, 8 * scale, 16 * scale);

        // 加速线圈（Rail Coils）- 发光环
        ctx.shadowBlur = 10 * charge;
        ctx.shadowColor = railgunColor;
        ctx.fillStyle = `rgba(255, 50, 50, ${0.3 + charge * 0.7})`;

        for (let i = 0; i < 3; i++) {
            const yPos = (-8 + i * 6) * scale;
            ctx.fillRect(-6 * scale, yPos, 12 * scale, 2 * scale);
        }

        // 激光瞄准线（充能时显示）
        if (isCharging && charge > 0.3) {
            ctx.beginPath();
            ctx.moveTo(0, -10 * scale);
            ctx.lineTo(0, -50 * scale);
            ctx.strokeStyle = `rgba(255, 0, 0, ${0.2 + charge * 0.5})`;
            ctx.lineWidth = 1 + charge * 2;
            ctx.stroke();
        }

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 相位撕裂者模块：侧翼发生器 + 能量刃（带抖动效果）
     */
    renderPhaseRipperSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const bladeColor = visual?.bladeColor || module?.blueprint?.color || '#95e1d3';
        const level = module?.level || 1;
        const scale = CONFIG.CELL_SIZE / 20;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 绘制基础底座
        this.renderBasePlate(ctx, 0, 0, 16 * scale, bladeColor);

        // 侧翼发生器
        ctx.fillStyle = '#222';
        ctx.fillRect(-10 * scale, -3 * scale, 4 * scale, 6 * scale); // 左
        ctx.fillRect(6 * scale, -3 * scale, 4 * scale, 6 * scale); // 右

        // 能量刃（不稳定效果）- 仅在非激活状态显示基础形态
        const runtime = this.game?.combatSystem?.getRuntime(module);
        if (!runtime || !runtime.bladeLength) {
            // 基础能量刃预览
            ctx.shadowBlur = 15;
            ctx.shadowColor = bladeColor;
            ctx.strokeStyle = bladeColor;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';

            const drawBladePreview = (offsetX) => {
                ctx.beginPath();
                ctx.moveTo(offsetX, 0);
                const jitter = () => (Math.random() - 0.5) * 3;
                ctx.quadraticCurveTo(
                    offsetX + jitter(),
                    -8 * scale,
                    offsetX + (offsetX > 0 ? 10 : -10) * scale,
                    -5 * scale
                );
                ctx.stroke();
            };

            drawBladePreview(-10 * scale);
            drawBladePreview(10 * scale);
        }

        ctx.shadowBlur = 0;
        ctx.restore();
        // 完整刀刃在 drawPhaseRipperBlade 中处理
    }

    /**
     * 时空折射镜模块：悬浮菱形 + 内部折射光
     */
    renderPrismSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const baseColor = visual?.baseColor || '#1a0f2a';
        const prismColor = visual?.prismColor || module?.blueprint?.color || '#aa96da';
        const level = module?.level || 1;
        const scale = CONFIG.CELL_SIZE / 20;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 绘制基础底座
        this.renderBasePlate(ctx, 0, 0, 16 * scale, prismColor);

        // 悬浮动画
        const floatY = Math.sin(time * 0.03) * 2 * scale;
        ctx.translate(0, floatY);

        // 棱镜主体（菱形）- 半透明内部
        ctx.fillStyle = `rgba(170, 150, 218, 0.1)`;
        ctx.strokeStyle = prismColor;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 20;
        ctx.shadowColor = prismColor;

        ctx.beginPath();
        ctx.moveTo(0, -8 * scale);
        ctx.lineTo(6 * scale, 0);
        ctx.lineTo(0, 8 * scale);
        ctx.lineTo(-6 * scale, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 内部折射光
        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.moveTo(0, -4 * scale);
        ctx.lineTo(3 * scale, 2 * scale);
        ctx.lineTo(-3 * scale, 2 * scale);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.5 + Math.sin(time * 0.1) * 0.3})`;
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';

        // 力场效果（如果激活）
        if (visual?.fieldVisible) {
            ctx.strokeStyle = `rgba(${parseInt(prismColor.slice(1, 3), 16)}, ${parseInt(prismColor.slice(3, 5), 16)}, ${parseInt(prismColor.slice(5, 7), 16)}, 0.4)`;
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(0, 0, 14 * scale, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 雷达模块：雷达盘
     */
    renderRadarSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const baseColor = visual?.baseColor || '#0a1520';
        const radarColor = visual?.radarColor || module?.blueprint?.color || '#6ee2ff';
        const level = module?.level || 1;
        const scale = 1;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 基础体节
        this.renderBaseSegment(x, y, angle, module, time);

        // 雷达盘（如果可见）
        if (visual?.dishVisible) {
            ctx.strokeStyle = radarColor;
            ctx.lineWidth = 1.5;
            ctx.shadowColor = radarColor;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(0, 0, 12 * scale, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, 0, 8 * scale, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 纳米维修站：医疗十字 + 纳米粒子
     */
    renderRepairSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const baseColor = visual?.baseColor || '#0a1a10';
        const repairColor = visual?.repairColor || module?.blueprint?.color || '#4cffa3';
        const scale = CONFIG.CELL_SIZE / 20;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 绘制基础底座
        this.renderBasePlate(ctx, 0, 0, 16 * scale, repairColor);

        // 医疗十字（发光）
        const pulse = (Math.sin(time * 0.05) + 1) / 2 * 0.5 + 0.5;
        ctx.fillStyle = `rgba(76, 255, 163, ${pulse})`;
        ctx.shadowBlur = 20;
        ctx.shadowColor = repairColor;

        ctx.fillRect(-2 * scale, -6 * scale, 4 * scale, 12 * scale); // 竖
        ctx.fillRect(-6 * scale, -2 * scale, 12 * scale, 4 * scale); // 横

        // 纳米粒子（周围漂浮的小点）
        ctx.fillStyle = '#fff';
        ctx.shadowBlur = 5;
        for (let i = 0; i < 4; i++) {
            const angle = time * 0.02 + (i * Math.PI * 2 / 4);
            const px = Math.cos(angle) * 10 * scale;
            const py = Math.sin(angle) * 10 * scale;
            ctx.fillRect(px, py, 2, 2);
        }

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 蜂巢拦截机模块：六边形机库 + 呼吸灯舱门 + 绕飞无人机
     */
    renderHangarSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const baseColor = visual?.baseColor || '#0a1520';
        const hangarColor = visual?.energyColor || module?.blueprint?.color || '#4ecdc4';
        const level = module?.level || 1;
        const scale = CONFIG.CELL_SIZE / 20;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 绘制基础底座
        this.renderBasePlate(ctx, 0, 0, 16 * scale, hangarColor);

        // 机库主体（六边形）
        ctx.fillStyle = baseColor;
        ctx.strokeStyle = hangarColor;
        ctx.lineWidth = 2;
        ctx.shadowColor = hangarColor;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = i * Math.PI * 2 / 6;
            ctx.lineTo(Math.cos(angle) * 8 * scale, Math.sin(angle) * 8 * scale);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 舱门（呼吸灯）
        const pulse = (Math.sin(time * 0.05) + 1) / 2;
        ctx.fillStyle = `rgba(78, 205, 196, ${pulse})`;
        ctx.shadowBlur = 15;
        ctx.shadowColor = hangarColor;
        ctx.beginPath();
        ctx.arc(0, 0, 3 * scale, 0, Math.PI * 2);
        ctx.fill();

        // 无人机（绕飞）- 如果有运行时数据
        const runtime = this.game?.combatSystem?.getRuntime(module);
        const droneCount = runtime?.drones?.length || 0;
        if (droneCount > 0) {
            ctx.fillStyle = '#fff';
            ctx.shadowBlur = 8;
            runtime.drones.forEach((drone, i) => {
                if (!drone.active) return;
                const angle = time * 0.05 + (i * Math.PI * 2 / droneCount);
                const dx = Math.cos(angle) * 14 * scale;
                const dy = Math.sin(angle) * 14 * scale;
                ctx.beginPath();
                ctx.moveTo(dx, dy - 2 * scale);
                ctx.lineTo(dx + 2 * scale, dy + 2 * scale);
                ctx.lineTo(dx - 2 * scale, dy + 2 * scale);
                ctx.closePath();
                ctx.fill();
            });
        }

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 后视火炮模块：炮身 + 炮口 + 装甲板
     */
    renderCannonSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const baseColor = visual?.baseColor || '#1a1510';
        const cannonColor = visual?.cannonColor || module?.blueprint?.color || '#ff8c42';
        const level = module?.level || 1;
        const scale = CONFIG.CELL_SIZE / 20;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 绘制基础底座
        this.renderBasePlate(ctx, 0, 0, 16 * scale, cannonColor);

        // 装甲板（加厚）
        ctx.fillStyle = '#555';
        ctx.beginPath();
        ctx.moveTo(-6 * scale, -4 * scale);
        ctx.lineTo(6 * scale, -4 * scale);
        ctx.lineTo(4 * scale, 4 * scale);
        ctx.lineTo(-4 * scale, 4 * scale);
        ctx.closePath();
        ctx.fill();

        // 炮身（朝下/朝后）
        ctx.fillStyle = '#333';
        ctx.fillRect(-3 * scale, 0, 6 * scale, 8 * scale);

        // 炮口
        ctx.fillStyle = cannonColor;
        ctx.shadowBlur = 10;
        ctx.shadowColor = cannonColor;
        ctx.fillRect(-2 * scale, 6 * scale, 4 * scale, 2 * scale);

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 双子侧炮模块：左右炮管 + 后坐力 + 弹药指示灯
     */
    renderTwinGunsSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const baseColor = visual?.baseColor || '#1a0f15';
        const gunColor = visual?.gunColor || module?.blueprint?.color || '#ff6b9d';
        const level = module?.level || 1;
        const scale = CONFIG.CELL_SIZE / 20;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 绘制基础底座
        this.renderBasePlate(ctx, 0, 0, 16 * scale, gunColor);

        // 中央连接器
        ctx.fillStyle = '#222';
        ctx.fillRect(-4 * scale, -4 * scale, 8 * scale, 8 * scale);

        // 左右炮管（交替后坐力模拟）
        const recoil = Math.sin(time * 0.2) > 0.8 ? -2 * scale : 0;
        ctx.fillStyle = gunColor;
        ctx.shadowBlur = 10;
        ctx.shadowColor = gunColor;

        // 左炮
        ctx.fillRect(-10 * scale + recoil, -2 * scale, 6 * scale, 4 * scale);
        // 右炮
        ctx.fillRect(4 * scale - recoil, -2 * scale, 6 * scale, 4 * scale);

        // 弹药指示灯
        ctx.fillStyle = '#0f0';
        ctx.shadowBlur = 5;
        ctx.fillRect(-1 * scale, -1 * scale, 2 * scale, 2 * scale);

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 引力奇点模块：黑洞核心 + 旋转吸积盘
     */
    renderGravityWellSegment(x, y, angle, module, time = 0) {
        const ctx = this.ctx;
        const visual = module?.blueprint?.visual;
        const baseColor = visual?.baseColor || '#1a0f1a';
        const wellColor = visual?.energyColor || module?.blueprint?.color || '#fcbad3';
        const level = module?.level || 1;
        const scale = CONFIG.CELL_SIZE / 20;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // 绘制基础底座
        this.renderBasePlate(ctx, 0, 0, 16 * scale, wellColor);

        // 黑洞核心
        ctx.fillStyle = '#000';
        ctx.shadowBlur = 5;
        ctx.shadowColor = wellColor; // 反差色光晕
        ctx.beginPath();
        ctx.arc(0, 0, 5 * scale, 0, Math.PI * 2);
        ctx.fill();

        // 吸积盘（Accretion Disk）- 旋转粒子
        ctx.rotate(time * 0.05);
        ctx.strokeStyle = wellColor;
        ctx.lineWidth = 1;
        ctx.shadowBlur = 8;

        for (let i = 0; i < 8; i++) {
            const r = 6 * scale + (i * 1.5);
            const start = i * 0.5;
            const end = start + Math.PI;
            ctx.beginPath();
            ctx.arc(0, 0, r, start, end);
            ctx.stroke();
        }

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    drawSnakeHead(segments, time = 0) {
        const head = this.gridToPixel(segments[0]);
        const neck = segments[1]
            ? this.gridToPixel(segments[1])
            : { x: head.x - 1, y: head.y };
        const angle = Math.atan2(head.y - neck.y, head.x - neck.x);
        this.renderMechaHead(head.x, head.y, angle, time);
    }

    drawRoundedRect(x, y, width, height, radius) {
        this.ctx.beginPath();
        this.ctx.moveTo(x + radius, y);
        this.ctx.lineTo(x + width - radius, y);
        this.ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        this.ctx.lineTo(x + width, y + height - radius);
        this.ctx.quadraticCurveTo(
            x + width,
            y + height,
            x + width - radius,
            y + height
        );
        this.ctx.lineTo(x + radius, y + height);
        this.ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        this.ctx.lineTo(x, y + radius);
        this.ctx.quadraticCurveTo(x, y, x + radius, y);
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.stroke();
    }

    drawEnemies(enemies, alpha = 1, time = 0) {
        enemies.forEach((enemy) => {
            if (!enemy.active) return;
            
            // 使用平滑插值后的渲染位置
            const renderPos = enemy.getRenderPosition?.() || enemy.renderPos || enemy.pos;
            const { x, y } = this.gridToPixel(renderPos);
            
            // 应用抖动和击退偏移
            const shakeX = enemy.shakeOffset?.x || 0;
            const shakeY = enemy.shakeOffset?.y || 0;
            const knockX = enemy.knockbackOffset?.x || 0;
            const knockY = enemy.knockbackOffset?.y || 0;
            const finalX = x + shakeX + knockX;
            const finalY = y + shakeY + knockY;
            
            const id = enemy.archetype?.id;
            switch (id) {
                case 'bug':
                    this.drawBug(enemy, finalX, finalY, alpha, time);
                    break;
                case 'trojan':
                    this.drawTrojan(enemy, finalX, finalY, alpha, time);
                    break;
                case 'worm':
                    this.drawWorm(enemy, finalX, finalY, alpha, time);
                    break;
                case 'firewall':
                    this.drawFirewallEnemy(enemy, finalX, finalY, alpha, time);
                    break;
                case 'logic_bomb':
                    this.drawLogicBomb(enemy, finalX, finalY, alpha, time);
                    break;
                case 'overseer_core':
                    this.drawBossCore(enemy, alpha, time);
                    break;
                case 'overseer_node':
                    this.drawBossNode(enemy, alpha, time);
                    break;
                default:
                    this.drawBug(enemy, finalX, finalY, alpha, time);
                    break;
            }
        });
    }

    /**
     * BOSS - 全视之眼 (The Overseer)
     * 特点：复杂嵌套，巨大的压迫感，神性
     */
    drawBossCore(enemy, alpha, time = 0) {
        const renderPos =
            enemy.getRenderPosition?.() || enemy.renderPos || enemy.pos;
        const { x, y } = this.gridToPixel(renderPos);
        const ctx = this.ctx;
        const scale = CONFIG.CELL_SIZE / 20;
        
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);

        // 邪恶光环（径向渐变）
        const grad = ctx.createRadialGradient(0, 0, 5 * scale, 0, 0, 30 * scale);
        grad.addColorStop(0, '#fff');
        grad.addColorStop(0.2, '#ff0000');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.globalAlpha = alpha * (0.3 + Math.sin(time * 0.1) * 0.1);
        ctx.beginPath();
        ctx.arc(0, 0, 30 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha;

        // 外部旋转的数据方块（8个方块围绕旋转）
        ctx.fillStyle = '#fff';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#f00';
        for (let i = 0; i < 8; i++) {
            const angle = time * 0.02 + (i * Math.PI * 2 / 8);
            const dist = 20 * scale;
            const bx = Math.cos(angle) * dist;
            const by = Math.sin(angle) * dist;
            ctx.fillRect(bx - 2 * scale, by - 2 * scale, 4 * scale, 4 * scale);
        }

        // 核心几何体（八面体线框模拟）
        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff0000';

        // 简单的 3D 旋转模拟
        const rotX = Math.sin(time * 0.03) * 10 * scale;

        ctx.beginPath();
        ctx.moveTo(0, -15 * scale); // 顶
        ctx.lineTo(-10 * scale, 0); // 左
        ctx.lineTo(0, 15 * scale);  // 底
        ctx.lineTo(10 * scale, 0);  // 右
        ctx.closePath();
        ctx.stroke();

        // 内部连线
        ctx.beginPath();
        ctx.moveTo(0, -15 * scale);
        ctx.lineTo(rotX, 0);
        ctx.lineTo(0, 15 * scale);
        ctx.stroke();

        // 瞳孔（椭圆）
        ctx.fillStyle = '#000';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.ellipse(0, 0, 4 * scale, 12 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // 瞳孔高光
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, -3 * scale, 1.5 * scale, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 护盾节点：围绕核心的小型发光立方体
     */
    drawBossNode(enemy, alpha, time = 0) {
        const renderPos =
            enemy.getRenderPosition?.() || enemy.renderPos || enemy.pos;
        const { x, y } = this.gridToPixel(renderPos);
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = alpha;

        const pulse = 1 + Math.sin(time * 0.01) * 0.1;
        const size = (CONFIG.CELL_SIZE * 0.9) * pulse;

        ctx.fillStyle = 'rgba(255,138,128,0.12)';
        ctx.fillRect(
            x - size,
            y - size,
            size * 2,
            size * 2
        );

        ctx.strokeStyle = '#ff8a80';
        ctx.lineWidth = 2;
        ctx.strokeRect(
            x - size * 0.7,
            y - size * 0.7,
            size * 1.4,
            size * 1.4
        );

        ctx.fillStyle = '#ff8a80';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    /**
     * 绘制 BOSS 全屏扫描线
     */
    drawBossScanLines(lines, state = 'idle', time = 0) {
        if (!lines || !lines.length) return;
        const ctx = this.ctx;
        ctx.save();

        const baseAlpha = state === 'warning' ? 0.35 : 0.75;
        const flicker =
            state === 'warning' ? 0.15 + 0.1 * Math.sin(time * 0.02) : 0;

        lines.forEach((line) => {
            if (line.type === 'row') {
                const y = (line.index + 0.5) * CONFIG.CELL_SIZE;
                ctx.globalAlpha = baseAlpha + flicker;
                ctx.fillStyle =
                    state === 'warning'
                        ? 'rgba(255,64,129,1)'
                        : 'rgba(255,23,68,1)';
                ctx.fillRect(0, y - 3, this.width, 6);
            } else if (line.type === 'col') {
                const x = (line.index + 0.5) * CONFIG.CELL_SIZE;
                ctx.globalAlpha = baseAlpha + flicker;
                ctx.fillStyle =
                    state === 'warning'
                        ? 'rgba(255,64,129,1)'
                        : 'rgba(255,23,68,1)';
                ctx.fillRect(x - 3, 0, 6, this.height);
            }
        });

        ctx.restore();
    }

    drawFood(foodItems, time = 0) {
        foodItems.forEach((food, idx) => {
            if (!food.active) return;
            const foodId = food.definition.id;
            const styleType = food.definition.style?.type;
            
            // 根据 ID 和 style 类型分发渲染
            if (foodId === 'loot_box') {
                this.drawLootBox(food, time, idx);
            } else if (foodId === 'data_fragment') {
                this.drawDataFragment(food, time, idx);
            } else {
                switch (styleType) {
                    case 'cube':
                        this.drawDataCube(food, time, idx);
                        break;
                    case 'banana':
                        this.drawBananaFruit(food, time);
                        break;
                    case 'orb':
                        this.drawElementChip(food, time);
                        break;
                    case 'hex':
                        this.drawDataFragment(food, time, idx);
                        break;
                    default:
                        this.drawDefaultOrb(food, time);
                        break;
                }
            }
        });
    }

    drawProjectiles(projectiles, alpha = 1, time = 0) {
        projectiles.forEach((proj) => {
            if (!proj.active) return;
            const pos = proj.getRenderPos ? proj.getRenderPos(alpha) : proj.pos;
            const { x, y } = this.gridToPixel(pos);
            switch (proj.renderShape) {
                case 'beam':
                    this.drawRailgunProjectile(x, y, proj, time);
                    break;
                case 'missile':
                    this.drawMissile(x, y, proj, time);
                    break;
                case 'shard':
                    this.drawIonShard(x, y, proj, time);
                    break;
                default:
                    this.drawPlasmaBolt(x, y, proj, time);
                    break;
            }
        });
    }

    /**
     * 等离子弹 (Plasma Bolt) - 高亮核心，长拖尾，头部钝圆
     */
    drawPlasmaBolt(x, y, proj, time = 0) {
        const ctx = this.ctx;
        const scale = CONFIG.CELL_SIZE / 20;
        const color = proj.color || "#ffd000"; // 橙黄色
        const core = "#ffffff";
        
        ctx.save();
        ctx.translate(x, y);
        
        // 计算飞行角度
        const angle = Math.atan2(proj.direction.y, proj.direction.x);
        ctx.rotate(angle);
        
        // 拖尾 (Gradient Trail)
        const grad = ctx.createLinearGradient(0, 0, -30 * scale, 0);
        grad.addColorStop(0, color);
        grad.addColorStop(1, "transparent");
        
        ctx.shadowBlur = 20;
        ctx.shadowColor = color;
        ctx.fillStyle = grad;
        
        // 胶囊形状
        ctx.beginPath();
        ctx.arc(0, 0, 4 * scale, -Math.PI/2, Math.PI/2); // 头部半圆
        ctx.lineTo(-30 * scale, 4 * scale); // 尾部收缩
        ctx.lineTo(-30 * scale, -4 * scale);
        ctx.closePath();
        ctx.fill();
        
        // 核心高光 (Core)
        ctx.shadowBlur = 5;
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6 * scale, 2 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }
    
    /**
     * 磁轨动能弹 (Railgun Slug) - 极细的白线，周围环绕双螺旋激波
     */
    drawRailgunProjectile(x, y, proj, time = 0) {
        const ctx = this.ctx;
        const scale = CONFIG.CELL_SIZE / 20;
        const color = proj.color || "#ff4444";
        
        ctx.save();
        ctx.translate(x, y);
        
        // 计算飞行角度
        const angle = Math.atan2(proj.direction.y, proj.direction.x);
        ctx.rotate(angle);
        
        // 主弹体 (Main Beam) - 极高亮
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#ff0000";
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 3 * scale;
        ctx.lineCap = "round";
        
        ctx.beginPath();
        ctx.moveTo(-40 * scale, 0);
        ctx.lineTo(40 * scale, 0);
        ctx.stroke();
        
        // 螺旋激波 (Helix Shockwave)
        ctx.lineWidth = 1.5 * scale;
        ctx.shadowBlur = 5;
        
        // 螺旋 A
        ctx.strokeStyle = "rgba(255, 50, 50, 0.8)";
        ctx.beginPath();
        for (let i = -40; i <= 40; i += 2) {
            const amp = 6 * scale * Math.sin(i * 0.1); // 波幅随位置变化
            const wave = Math.sin((i * 0.2) - (time * 0.3)) * 8 * scale;
            const px = i * scale;
            const py = wave;
            if (i === -40) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();
        
        // 螺旋 B (反相)
        ctx.strokeStyle = "rgba(255, 100, 100, 0.5)";
        ctx.beginPath();
        for (let i = -40; i <= 40; i += 2) {
            const wave = Math.sin((i * 0.2) - (time * 0.3) + Math.PI) * 8 * scale;
            const px = i * scale;
            const py = wave;
            if (i === -40) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }
    
    /**
     * 离子碎片 (Ion Shard) - 新月形，快速旋转或带有侧翼
     */
    drawIonShard(x, y, proj, time = 0) {
        const ctx = this.ctx;
        const scale = CONFIG.CELL_SIZE / 20;
        const color = proj.color || "#ff6b9d"; // 粉色
        const PI2 = Math.PI * 2;
        
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(time * 0.1); // 自转
        
        ctx.shadowBlur = 15;
        ctx.shadowColor = color;
        ctx.fillStyle = color;
        
        // 绘制新月形
        ctx.beginPath();
        ctx.arc(0, 0, 8 * scale, 0, PI2); // 外圆
        ctx.globalCompositeOperation = 'destination-out';
        ctx.arc(-4 * scale, 0, 6 * scale, 0, PI2); // 挖空
        ctx.fill();
        
        // 恢复混合模式绘制发光边缘
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 8 * scale, -1, 1); // 仅绘制弧线部分
        ctx.stroke();
        
        // 粒子拖尾
        ctx.fillStyle = `rgba(255, 107, 157, ${Math.random()})`;
        ctx.fillRect(-10 * scale, (Math.random() - 0.5) * 10 * scale, 2 * scale, 2 * scale);
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 微型导弹 (Micro-Missile) - 实体弹头 + 浓烟拖尾
     */
    drawMissile(x, y, proj, time = 0) {
        const ctx = this.ctx;
        const scale = CONFIG.CELL_SIZE / 20;
        const PI2 = Math.PI * 2;
        
        ctx.save();
        ctx.translate(x, y);
        
        // 螺旋飞行轨迹模拟 (摇摆)
        const wobble = Math.sin(time * 0.2) * 5 * scale;
        ctx.translate(0, wobble);
        
        // 计算飞行角度
        const angle = Math.atan2(proj.direction.y, proj.direction.x);
        ctx.rotate(angle);
        
        // 弹体
        ctx.fillStyle = "#eee";
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.moveTo(0, -8 * scale); // 尖头
        ctx.lineTo(3 * scale, 0);
        ctx.lineTo(3 * scale, 6 * scale);
        ctx.lineTo(-3 * scale, 6 * scale);
        ctx.lineTo(-3 * scale, 0);
        ctx.closePath();
        ctx.fill();
        
        // 弹翼
        ctx.fillStyle = "#333";
        ctx.beginPath();
        ctx.moveTo(3 * scale, 4 * scale);
        ctx.lineTo(6 * scale, 8 * scale);
        ctx.lineTo(3 * scale, 8 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-3 * scale, 4 * scale);
        ctx.lineTo(-6 * scale, 8 * scale);
        ctx.lineTo(-3 * scale, 8 * scale);
        ctx.closePath();
        ctx.fill();
        
        // 推进器火焰
        ctx.shadowBlur = 10;
        ctx.shadowColor = "#ff5500";
        ctx.fillStyle = "#ffaa00";
        const jet = Math.random() * 5 * scale;
        ctx.beginPath();
        ctx.moveTo(-2 * scale, 6 * scale);
        ctx.lineTo(0, 12 * scale + jet);
        ctx.lineTo(2 * scale, 6 * scale);
        ctx.closePath();
        ctx.fill();
        
        // 烟雾圈 (Smoke Rings)
        ctx.strokeStyle = "rgba(100, 100, 100, 0.5)";
        ctx.lineWidth = 2;
        for(let i = 1; i <= 3; i++) {
            const offset = (time * 2 + i * 10) % 30;
            const alpha = 1 - (offset / 30);
            const radius = 2 * scale + offset * 0.2;
            
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(0, 6 * scale + offset * scale, radius, 0, PI2);
            ctx.stroke();
        }
        
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 香蕉皮陷阱 - 三瓣结构 + 警戒光圈 + 危险符号
     */
    drawTraps(traps, alpha = 1, time = 0) {
        traps.forEach((trap) => {
            if (!trap.active) return;
            const { x, y } = this.gridToPixel(trap.pos);
            const ctx = this.ctx;
            const scale = CONFIG.CELL_SIZE / 20;
            
            ctx.save();
            ctx.translate(x, y);
            ctx.globalAlpha = alpha;
            
            const color = "#ffaa00";
            const PI2 = Math.PI * 2;
            
            // 1. 警戒光圈（脉冲） - 降低速度，移除脉冲避免闪烁
            ctx.strokeStyle = "rgba(255, 0, 85, 0.6)";
            ctx.lineWidth = 1;
            ctx.shadowBlur = 5;
            ctx.shadowColor = "#ff0055";
            ctx.beginPath();
            ctx.ellipse(0, 0, 16 * scale, 8 * scale, 0, 0, PI2); // 固定大小
            ctx.stroke();
            
            // 2. 三瓣皮
            const peels = 3;
            ctx.fillStyle = "rgba(255, 208, 0, 0.8)";
            ctx.strokeStyle = "#ffe066";
            ctx.lineWidth = 2;
            ctx.shadowBlur = 10;
            ctx.shadowColor = color;
            
            for (let i = 0; i < peels; i++) {
                ctx.save();
                const angle = (i * PI2 / peels); // 移除旋转动画，避免晃动
                ctx.rotate(angle);
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.bezierCurveTo(5 * scale, -2 * scale, 10 * scale, -4 * scale, 14 * scale, 0);
                ctx.bezierCurveTo(10 * scale, 4 * scale, 5 * scale, 2 * scale, 0, 0);
                ctx.fill();
                ctx.stroke();
                
                // 黑斑细节
                ctx.fillStyle = "#333";
                ctx.beginPath();
                ctx.arc(8 * scale, 0, 1 * scale, 0, PI2);
                ctx.fill();
                ctx.fillStyle = "rgba(255, 208, 0, 0.8)";
                ctx.restore();
            }
            
            // 3. 中心核心
            ctx.fillStyle = "#000";
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.arc(0, 0, 2 * scale, 0, PI2);
            ctx.fill();
            
            // 4. 危险符号 (!) - 移除浮动，避免闪烁
            ctx.fillStyle = "#ff0055";
            ctx.font = `bold ${12 * scale}px monospace`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.shadowColor = "#ff0055";
            ctx.shadowBlur = 8;
            ctx.fillText("!", 0, -12 * scale); // 固定位置
            
            ctx.globalAlpha = 1;
            ctx.shadowBlur = 0;
            ctx.restore();
        });
    }

    /**
     * 3D投影辅助函数 - 用于数据碎片等3D效果
     */
    project3D(points, angleX, angleY, scale) {
        return points.map(p => {
            let x1 = p.x * Math.cos(angleY) - p.z * Math.sin(angleY);
            let z1 = p.x * Math.sin(angleY) + p.z * Math.cos(angleY);
            let y1 = p.y * Math.cos(angleX) - z1 * Math.sin(angleX);
            return { x: x1 * scale, y: y1 * scale };
        });
    }

    /**
     * 绘制垂直光柱 (Beacon) - 用于补给箱和元素球
     */
    drawBeacon(ctx, color, height, x = 0, y = 0) {
        ctx.save();
        ctx.translate(x, y);
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createLinearGradient(0, 0, 0, -height);
        grad.addColorStop(0, color);
        grad.addColorStop(1, "transparent");
        
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.15;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(4, 0);
        ctx.lineTo(12, -height); 
        ctx.lineTo(-12, -height);
        ctx.fill();
        
        // 删除核心竖线（按用户要求）
        ctx.restore();
    }

    /**
     * 数据碎片 - 3D旋转超立方体 + 半透明能量填充 + 上下浮动 + 数据流粒子
     */
    drawDataFragment(food, time = 0, idx = 0) {
        const ctx = this.ctx;
        const style = food.definition.style || {};
        const wireColor = style.primary || food.definition.color || '#00ff41';
        const fillColor = style.secondary || '#a0ffd9';
        const scale = CONFIG.CELL_SIZE / 20;
        
        const { x, y } = this.gridToPixel(food.pos);
        
        // 上下浮动动画 (Bobbing) - 进一步降低频率
        const floatY = Math.sin(time * 0.005 + idx) * 4 * scale;
        const finalY = y + floatY;
        
        ctx.save();
        ctx.translate(x, finalY);
        
        // 3D旋转角度 - 进一步降低转速
        const angleX = time * 0.005;
        const angleY = time * 0.008;
        
        // 立方体的8个顶点
        const points = [
            {x:-1, y:-1, z:-1}, {x:1, y:-1, z:-1}, {x:1, y:1, z:-1}, {x:-1, y:1, z:-1},
            {x:-1, y:-1, z:1},  {x:1, y:-1, z:1},  {x:1, y:1, z:1},  {x:-1, y:1, z:1}
        ];
        const proj = this.project3D(points, angleX, angleY, 8 * scale);
        
        // 绘制立方体线框（12条边）
        ctx.strokeStyle = wireColor;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 15;
        ctx.shadowColor = wireColor;
        
        ctx.beginPath();
        const edges = [
            [0,1], [1,2], [2,3], [3,0], // 前面
            [4,5], [5,6], [6,7], [7,4], // 后面
            [0,4], [1,5], [2,6], [3,7]  // 连接前后
        ];
        edges.forEach(e => {
            ctx.moveTo(proj[e[0]].x, proj[e[0]].y);
            ctx.lineTo(proj[e[1]].x, proj[e[1]].y);
        });
        ctx.stroke();
        
        // 内部实心核心
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = 0.8;
        ctx.shadowBlur = 0;
        ctx.fillRect(-2 * scale, -2 * scale, 4 * scale, 4 * scale);
        
        // 数据流粒子
        ctx.fillStyle = wireColor;
        ctx.font = `${10 * scale}px monospace`;
        ctx.globalAlpha = 0.6;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        const bit = Math.floor(time / 10) % 2;
        ctx.fillText(bit, 12 * scale, -8 * scale + (time % 20));
        
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.restore();
        
        // 地面能量涟漪 - 进一步降低频率
        const rippleRadius = (Math.sin(time * 0.005 + idx) * 0.5 + 0.5) * 8 * scale;
        ctx.strokeStyle = `rgba(${parseInt(wireColor.slice(1, 3), 16)}, ${parseInt(wireColor.slice(3, 5), 16)}, ${parseInt(wireColor.slice(5, 7), 16)}, 0.2)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y + CONFIG.CELL_SIZE / 2, rippleRadius, 0, Math.PI * 2);
        ctx.stroke();
    }

    /**
     * 数据碎片（旧版兼容，调用新函数）
     */
    drawDataCube(food, time = 0, idx = 0) {
        this.drawDataFragment(food, time, idx);
    }

    /**
     * 补给箱 - 光柱空投 + 旋转问号 + 底部投影
     */
    drawLootBox(food, time = 0, idx = 0) {
        const ctx = this.ctx;
        const style = food.definition.style || {};
        const color = style.primary || food.definition.color || '#00ccff';
        const scale = CONFIG.CELL_SIZE / 20;
        
        const { x, y } = this.gridToPixel(food.pos);
        
        ctx.save();
        ctx.translate(x, y);
        
        // 1. 悬浮动画 - 进一步降低频率
        const floatY = Math.sin(time * 0.005 + idx) * 4 * scale;
        ctx.translate(0, floatY);
        
        // 2. 冲天光柱（跟随箱体）
        this.drawBeacon(ctx, color, 120 * scale, 0, 0);
        
        // 3. 箱体
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 15;
        ctx.shadowColor = color;
        ctx.fillStyle = `rgba(${parseInt(color.slice(1, 3), 16)}, ${parseInt(color.slice(3, 5), 16)}, ${parseInt(color.slice(5, 7), 16)}, 0.15)`;
        
        const size = 12 * scale;
        ctx.strokeRect(-size/2, -size/2, size, size);
        ctx.fillRect(-size/2, -size/2, size, size);
        
        // 4. 内部旋转问号 - 进一步降低速度
        ctx.save();
        ctx.scale(Math.sin(time * 0.025), 1);
        ctx.fillStyle = "#ffffff";
        ctx.font = `bold ${20 * scale}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowBlur = 8;
        ctx.shadowColor = "#ffffff";
        ctx.fillText("?", 0, 0);
        ctx.restore();
        
        // 5. 底部投影（椭圆） - 进一步降低速度
        ctx.translate(0, 25 * scale);
        ctx.scale(1, 0.3);
        const r = 15 * scale + Math.sin(time * 0.025) * 5 * scale;
        ctx.strokeStyle = color;
        ctx.globalAlpha = 1 - (r / (25 * scale));
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 元素协议包 - 能量球（玻璃罩 + 能量核心 + 环绕粒子 + 光柱）
     */
    drawElementChip(food, time = 0) {
        const ctx = this.ctx;
        const style = food.definition.style || {};
        const color = style.primary || food.definition.color || '#ff4400';
        const core = style.secondary || '#ffaa00';
        const element = food.definition.element;
        const scale = CONFIG.CELL_SIZE / 20;
        
        const { x, y } = this.gridToPixel(food.pos);
        
        // 悬浮动画 - 进一步降低频率
        const floatY = Math.sin(time * 0.005) * 3 * scale;
        
        ctx.save();
        ctx.translate(x, y + floatY);
        
        // 1. 玻璃罩（外圈）
        ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
        ctx.lineWidth = 1;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(0, 0, 12 * scale, 0, Math.PI * 2);
        ctx.stroke();
        
        // 2. 能量核心（动态阴影） - 进一步降低脉冲速度
        ctx.shadowBlur = 25 + Math.sin(time * 0.05) * 10;
        ctx.shadowColor = color;
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(0, 0, 6 * scale, 0, Math.PI * 2);
        ctx.fill();
        
        // 3. 环绕粒子（根据元素类型）
        this.drawElementParticles(ctx, element, time, scale);
        
        // 4. 光柱
        this.drawBeacon(ctx, color, 80 * scale, 0, 0);
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }
    
    /**
     * 绘制元素粒子特效（环绕粒子 - 参考案例）
     */
    drawElementParticles(ctx, element, time, scale) {
        ctx.save();
        ctx.globalAlpha = 0.8;
        
        // 根据元素类型选择颜色
        let particleColor;
        switch (element) {
            case 'FIRE':
                particleColor = '#ff4400';
                break;
            case 'ICE':
                particleColor = '#80f1ff';
                break;
            case 'ELEC':
                particleColor = '#c3a9ff';
                break;
            case 'POISON':
                particleColor = '#a8ff60';
                break;
            case 'VOID':
                particleColor = '#8f6bff';
                break;
            case 'GLITCH':
                particleColor = '#ff9de1';
                break;
            default:
                particleColor = '#ffffff';
        }
        
        // 环绕粒子（参考案例：3个粒子均匀分布） - 进一步降低速度
        for(let i = 0; i < 3; i++) {
            const angle = time * 0.025 + (i * Math.PI * 2 / 3);
            const px = Math.cos(angle) * 12 * scale;
            const py = Math.sin(angle) * 12 * scale;
            
            ctx.fillStyle = particleColor;
            ctx.shadowBlur = 8;
            ctx.shadowColor = particleColor;
            ctx.beginPath();
            ctx.arc(px, py, 2.5 * scale, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 量子香蕉 - 贝塞尔曲线优化版 + 扫描线遮罩 + 故障残影 + 果柄
     */
    drawBananaFruit(food, time = 0) {
        const ctx = this.ctx;
        const style = food.definition.style || {};
        const color = style.primary || food.definition.color || '#ffd000';
        const stemColor = '#00ff41';
        const scale = CONFIG.CELL_SIZE / 20;
        
        const { x, y } = this.gridToPixel(food.pos);
        
        // 上下浮动 - 进一步降低频率
        const floatY = Math.sin(time * 0.008 + x * 0.01) * 4 * scale;
        const wobble = Math.sin(time * 0.008) * 0.1;
        
        ctx.save();
        ctx.translate(x, y + floatY);
        ctx.rotate(wobble);
        
        ctx.shadowBlur = 15;
        ctx.shadowColor = color;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        
        // A. 香蕉主体（贝塞尔曲线）
        ctx.beginPath();
        ctx.moveTo(-10 * scale, 8 * scale);
        ctx.bezierCurveTo(-5 * scale, -5 * scale, 5 * scale, -10 * scale, 12 * scale, -8 * scale);
        ctx.lineTo(10 * scale, -6 * scale);
        ctx.bezierCurveTo(5 * scale, -6 * scale, -2 * scale, -2 * scale, -10 * scale, 8 * scale);
        ctx.closePath();
        
        // 半透明填充
        ctx.fillStyle = `rgba(${parseInt(color.slice(1, 3), 16)}, ${parseInt(color.slice(3, 5), 16)}, ${parseInt(color.slice(5, 7), 16)}, 0.15)`;
        ctx.fill();
        
        // 故障描边
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        
        // 扫描线遮罩效果 - 进一步降低速度
        ctx.save();
        ctx.clip();
        ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
        for(let i = 0; i < 5; i++) {
            const scanY = (time * 0.5 + i * 10) % 40 - 20;
            ctx.fillRect(-20 * scale, scanY * scale, 40 * scale, 1);
        }
        ctx.restore();
        ctx.stroke();
        
        // B. 果柄
        ctx.shadowColor = stemColor;
        ctx.fillStyle = stemColor;
        ctx.beginPath();
        ctx.moveTo(12 * scale, -8 * scale);
        ctx.lineTo(14 * scale, -9 * scale);
        ctx.lineTo(15 * scale, -7 * scale);
        ctx.lineTo(13 * scale, -6 * scale);
        ctx.closePath();
        ctx.fill();
        
        // C. 故障残影（随机触发）
        if (Math.random() > 0.95) {
            ctx.strokeStyle = "#00ffff";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-12 * scale, 8 * scale);
            ctx.lineTo(12 * scale, -8 * scale);
            ctx.stroke();
        }
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 默认球体 - 基础能量球（用于未指定类型的拾取物）
     */
    drawDefaultOrb(food, time = 0) {
        const { x, y } = this.gridToPixel(food.pos);
        const ctx = this.ctx;
        const style = food.definition.style || {};
        const primary = style.primary || food.definition.color || '#00ff95';
        const scale = CONFIG.CELL_SIZE / 20;
        
        // 上下浮动 - 降低频率
        const floatY = Math.sin(time * 0.015) * 2 * scale;
        const pulse = 4 * scale + Math.sin(time * 0.01 + x * 0.01) * 1.5 * scale;
        
        const gradient = ctx.createRadialGradient(x, y + floatY, 1 * scale, x, y + floatY, pulse + 4 * scale);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(1, primary);
        
        ctx.save();
        ctx.fillStyle = gradient;
        ctx.shadowBlur = 10;
        ctx.shadowColor = primary;
        ctx.beginPath();
        ctx.arc(x, y + floatY, pulse + 4 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * BUG - 不稳定的体素云 (Voxel Cloud)
     * 特点：边缘抖动，RGB分离，看起来像坏掉的像素
     */
    drawBug(enemy, x, y, alpha, time) {
        const ctx = this.ctx;
        const style = enemy.archetype?.style || {};
        const primary = style.primary || '#FF0055';
        const secondary = style.secondary || '#ff5ea0';
        const scale = CONFIG.CELL_SIZE / 20;
        
        ctx.save();
        ctx.globalAlpha = alpha;
        
        // 闪白效果（受伤时）
        const isFlashing = enemy.isFlashing && enemy.isFlashing();
        const baseColor = isFlashing ? '#FFFFFF' : primary;
        
        ctx.translate(x, y);
        ctx.shadowBlur = 15;
        ctx.shadowColor = baseColor;
        
        // 核心：不稳定的方块 - 绘制 3-5 个随机偏移的子方块，模拟故障
        ctx.fillStyle = baseColor;
        for (let i = 0; i < 5; i++) {
            const offsetX = (Math.random() - 0.5) * 6 * scale;
            const offsetY = (Math.random() - 0.5) * 6 * scale;
            const size = (4 + Math.random() * 4) * scale;
            
            ctx.globalAlpha = alpha * (0.6 + Math.random() * 0.4);
            ctx.fillRect(offsetX - size / 2, offsetY - size / 2, size, size);
        }
        
        // RGB 分离故障效果 (Glitch Lines) - 随机触发
        if (Math.random() > 0.7) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = '#00ffff'; // 青色偏移
            ctx.globalAlpha = alpha * 0.5;
            ctx.fillRect(-10 * scale, -2 * scale, 20 * scale, 2 * scale);
            ctx.globalCompositeOperation = 'source-over';
        }
        
        // 内部黑核
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#000';
        ctx.fillRect(-2 * scale, -2 * scale, 4 * scale, 4 * scale);
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * TROJAN - 晶体要塞 (Crystal Fortress)
     * 特点：几何旋转，多层装甲，坚硬感
     */
    drawTrojan(enemy, x, y, alpha, time) {
        const ctx = this.ctx;
        const style = enemy.archetype?.style || {};
        const primary = style.primary || '#9D00FF';
        const secondary = style.secondary || '#b36bff';
        const scale = CONFIG.CELL_SIZE / 20;
        
        ctx.save();
        ctx.globalAlpha = alpha;
        
        // 闪白效果
        const isFlashing = enemy.isFlashing && enemy.isFlashing();
        const baseColor = isFlashing ? '#FFFFFF' : primary;
        
        ctx.translate(x, y);
        
        // 外层装甲环（逆时针慢速旋转）
        ctx.save();
        ctx.rotate(-time * 0.02);
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 10;
        ctx.shadowColor = baseColor;
        
        const size = 12 * scale;
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.lineTo(size, 0);
        ctx.lineTo(0, size);
        ctx.lineTo(-size, 0);
        ctx.closePath();
        ctx.stroke();
        
        // 装甲连接点
        ctx.fillStyle = '#fff';
        [0, Math.PI * 2 / 4 * 2, Math.PI * 2 / 4 * 4, Math.PI * 2 / 4 * 6].forEach(a => {
            ctx.fillRect(
                Math.cos(a) * size - scale,
                Math.sin(a) * size - scale,
                2 * scale,
                2 * scale
            );
        });
        ctx.restore();
        
        // 内层核心（顺时针快速旋转）
        ctx.save();
        ctx.rotate(time * 0.05);
        ctx.fillStyle = `rgba(157, 0, 255, 0.3)`;
        ctx.fillRect(-6 * scale, -6 * scale, 12 * scale, 12 * scale); // 半透明填充
        
        ctx.fillStyle = '#fff'; // 核心高光
        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.moveTo(0, -6 * scale);
        ctx.lineTo(6 * scale, 0);
        ctx.lineTo(0, 6 * scale);
        ctx.lineTo(-6 * scale, 0);
        ctx.closePath();
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.restore();
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * WORM - 极速流体 (Speed Stream)
     * 特点：流线型，拖尾，头部尖锐
     */
    drawWorm(enemy, x, y, alpha, time) {
        const ctx = this.ctx;
        const style = enemy.archetype?.style || {};
        const primary = style.primary || '#FFAA00';
        const secondary = style.secondary || '#ff8c42';
        const scale = CONFIG.CELL_SIZE / 20;
        
        ctx.save();
        ctx.globalAlpha = alpha;
        
        // 闪白效果
        const isFlashing = enemy.isFlashing && enemy.isFlashing();
        const baseColor = isFlashing ? '#FFFFFF' : primary;
        
        const angle = Math.atan2(enemy.direction?.y ?? 0, enemy.direction?.x ?? 1);
        ctx.translate(x, y);
        
        // 模拟蛇形摆动
        const wobble = Math.sin(time * 0.2) * 2 * scale;
        ctx.rotate(angle + wobble * 0.1);
        
        ctx.shadowBlur = 15;
        ctx.shadowColor = baseColor;
        
        // 尾焰 (Trail) - 渐变拖尾
        const grad = ctx.createLinearGradient(0, 0, -20 * scale, 0);
        grad.addColorStop(0, baseColor);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -3 * scale);
        ctx.lineTo(-25 * scale, 0); // 拖尾长度
        ctx.lineTo(0, 3 * scale);
        ctx.closePath();
        ctx.fill();
        
        // 身体节 (Segments) - 3个圆形节
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 3; i++) {
            const offset = i * 4 * scale;
            const radius = (4 - i) * scale;
            ctx.beginPath();
            ctx.arc(-offset, 0, radius, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // 头部装甲（尖锐）
        ctx.fillStyle = baseColor;
        ctx.beginPath();
        ctx.moveTo(2 * scale, -5 * scale);
        ctx.lineTo(8 * scale, 0); // 尖头
        ctx.lineTo(2 * scale, 5 * scale);
        ctx.lineTo(-2 * scale, 0);
        ctx.closePath();
        ctx.fill();
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * FIREWALL - 重装卫士 (Heavy Sentinel)
     * 特点：厚重，六边形，护盾场
     */
    drawFirewallEnemy(enemy, x, y, alpha, time) {
        const ctx = this.ctx;
        const style = enemy.archetype?.style || {};
        const primary = style.primary || '#0055FF';
        const secondary = style.secondary || '#ffffff';
        const scale = CONFIG.CELL_SIZE / 20;
        
        ctx.save();
        ctx.globalAlpha = alpha;
        
        const isFlashing = enemy.isFlashing && enemy.isFlashing();
        const baseColor = isFlashing ? '#FFFFFF' : primary;
        
        ctx.translate(x, y);
        
        // 能量护盾 (Pulse) - 外层六边形脉冲
        const pulse = 1 + Math.sin(time * 0.05) * 0.1;
        ctx.scale(pulse, pulse);
        
        ctx.strokeStyle = `rgba(0, 85, 255, 0.4)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const outerRadius = 16 * scale;
        for (let i = 0; i < 6; i++) {
            const a = i * Math.PI * 2 / 6;
            const px = Math.cos(a) * outerRadius;
            const py = Math.sin(a) * outerRadius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        
        // 实体装甲（还原缩放）
        ctx.scale(1 / pulse, 1 / pulse);
        ctx.fillStyle = '#001133';
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 3;
        ctx.shadowBlur = 20;
        ctx.shadowColor = baseColor;
        
        const innerRadius = 10 * scale;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = i * Math.PI * 2 / 6;
            const px = Math.cos(a) * innerRadius;
            const py = Math.sin(a) * innerRadius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        // 核心警告灯（闪烁）
        ctx.fillStyle = Math.sin(time * 0.1) > 0 ? '#fff' : '#f00';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, 3 * scale, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * LOGIC_BOMB - 警告闪烁，脉冲膨胀
     */
    drawLogicBomb(enemy, x, y, alpha, time) {
        const ctx = this.ctx;
        const style = enemy.archetype?.style || {};
        const primary = style.primary || '#FFFF00';
        const secondary = style.secondary || '#ffffff';
        
        ctx.save();
        ctx.globalAlpha = alpha;
        
        ctx.translate(x, y);
        
        // 闪烁警告效果
        const flashRate = style.warning !== false 
            ? (Math.sin(time * 0.02) > 0 ? 1 : 0.3)
            : 1;
        const color = primary + Math.floor(flashRate * 255).toString(16).padStart(2, '0');
        
        ctx.fillStyle = color;
        ctx.shadowColor = primary;
        ctx.shadowBlur = 20;
        
        // 不断膨胀/收缩的圆形脉冲
        const pulse = 8 + Math.sin(time * 0.015) * 4;
        ctx.beginPath();
        ctx.arc(0, 0, pulse, 0, Math.PI * 2);
        ctx.fill();
        
        // 内部核心
        ctx.fillStyle = secondary;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        
        // 警告符号
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 10px JetBrains Mono';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 0);
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    drawMainframe(enemy, alpha, time) {
        const renderPos = enemy.getRenderPosition ? enemy.getRenderPosition() : enemy.renderPos || enemy.pos;
        const { x, y } = this.gridToPixel(renderPos);
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = alpha;
        const pulse = 6 + Math.sin(time * 0.01) * 3;
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x - CELL, y - CELL, CELL * 2, CELL * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - CELL + 6, y - CELL + 6, CELL * 2 - 12, CELL * 2 - 12);
        ctx.fillStyle = '#5ad8ff';
        ctx.beginPath();
        ctx.arc(x, y, pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    drawDefaultDiamond(entity) {
        const x = entity.pos.x * CONFIG.CELL_SIZE;
        const y = entity.pos.y * CONFIG.CELL_SIZE;
        const cx = x + CONFIG.CELL_SIZE / 2;
        const cy = y + CONFIG.CELL_SIZE / 2;
        const half = CONFIG.CELL_SIZE / 2 - 3;
        this.ctx.save();
        this.ctx.fillStyle = entity.color;
        this.ctx.shadowColor = entity.color;
        this.ctx.shadowBlur = 12;
        this.ctx.beginPath();
        this.ctx.moveTo(cx, cy - half);
        this.ctx.lineTo(cx + half, cy);
        this.ctx.lineTo(cx, cy + half);
        this.ctx.lineTo(cx - half, cy);
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.restore();
    }

    drawUI(state, time = 0) {
        if (state !== 'GAMEOVER') return;
        const ctx = this.ctx;
        ctx.save();
        ctx.fillStyle = 'rgba(15,0,0,0.35)';
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.fillStyle = '#fff';
        ctx.font = '32px JetBrains Mono';
        ctx.textAlign = 'center';
        ctx.fillText('FATAL ERROR', this.width / 2, this.height / 2 - 30);
        ctx.font = '16px JetBrains Mono';
        ctx.fillText('PRESS SPACE TO REBOOT', this.width / 2, this.height / 2 + 10);
        ctx.restore();
        this.drawGlitchSlices();
    }

    drawGlitchSlices() {
        for (let i = 0; i < 6; i += 1) {
            const sliceHeight = 10 + Math.random() * 20;
            const y = Math.random() * this.height;
            this.ctx.fillStyle = `rgba(255, 0, 50, ${0.1 + Math.random() * 0.2})`;
            this.ctx.fillRect(0, y, this.width, sliceHeight);
        }
    }

    drawBeams(beams, alpha = 1, time = 0) {
        if (!beams || beams.length === 0) return;
        
        beams.forEach((beam) => {
            if (beam.type === 'arc') {
                this.drawArcChain(beam, alpha);
            } else {
                this.drawRailgunBeam(beam, alpha, time);
            }
        });
    }

    drawRailgunBeam(beam, alpha = 1, time = 0) {
        const ctx = this.ctx;
        const start = this.gridToPixel(beam.start);
        const end = this.gridToPixel(beam.end);
        
        ctx.save();
        ctx.globalAlpha = (beam.alpha || 1) * alpha;
        
        // 光束主体
        const gradient = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
        gradient.addColorStop(0, beam.color || '#ff6b6b');
        gradient.addColorStop(0.5, '#ffffff');
        gradient.addColorStop(1, beam.color || '#ff6b6b');
        
        ctx.strokeStyle = gradient;
        ctx.lineWidth = (beam.width || 0.15) * CONFIG.CELL_SIZE * 2;
        ctx.lineCap = 'round';
        ctx.shadowColor = beam.color || '#ff6b6b';
        ctx.shadowBlur = 15;
        
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    drawArcChain(beam, alpha = 1) {
        const ctx = this.ctx;
        if (!beam.chain || beam.chain.length < 2) return;
        
        ctx.save();
        ctx.globalAlpha = (beam.alpha || 1) * alpha;
        ctx.strokeStyle = beam.color || '#f38181';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.shadowColor = beam.color || '#f38181';
        ctx.shadowBlur = 10;
        
        ctx.beginPath();
        for (let i = 0; i < beam.chain.length; i++) {
            const point = this.gridToPixel(beam.chain[i]);
            if (i === 0) {
                ctx.moveTo(point.x, point.y);
            } else {
                ctx.lineTo(point.x, point.y);
            }
        }
        ctx.stroke();
        
        // 绘制电弧节点
        beam.chain.forEach((pos) => {
            const point = this.gridToPixel(pos);
            ctx.fillStyle = beam.color || '#f38181';
            ctx.beginPath();
            ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
            ctx.fill();
        });
        
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    /**
     * 攻击无人机 (Attack Drone) - 四旋翼反重力结构，带有扫描线
     */
    drawDrones(drones, alpha = 1, time = 0) {
        if (!drones || drones.length === 0) return;
        
        drones.forEach((drone) => {
            if (!drone.active) return;
            const { x, y } = this.gridToPixel(drone.pos);
            const ctx = this.ctx;
            const scale = CONFIG.CELL_SIZE / 20;
            
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(x, y);
            
            // 悬浮动画 (Bobbing) - 降低速度和幅度
            const floatY = Math.sin(time * 0.01) * 1.5 * scale;
            ctx.translate(0, floatY);
            
            // 计算角度（朝向目标或移动方向）
            const angle = Math.atan2(
                drone.target ? drone.target.pos.y - drone.pos.y : (drone.velocity?.y || 0),
                drone.target ? drone.target.pos.x - drone.pos.x : (drone.velocity?.x || 0)
            );
            // 模拟 3D 倾斜（根据移动方向）
            const tilt = angle ? Math.PI / 12 : 0;
            ctx.rotate(angle + tilt);
            
            const color = drone.color || "#4ecdc4"; // 青色
            const coreColor = "#fff";
            const PI2 = Math.PI * 2;
            
            // --- A. 4个反重力旋翼 (Grav-Rotors) ---
            ctx.fillStyle = `rgba(78, 205, 196, 0.2)`;
            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            
            const rotorOffsets = [
                {x: -12, y: -12}, {x: 12, y: -12},
                {x: -12, y: 12},  {x: 12, y: 12}
            ];
            
            rotorOffsets.forEach((off, i) => {
                ctx.save();
                ctx.translate(off.x * scale, off.y * scale);
                // 旋转动画 (模糊效果) - 移除大小变化，避免闪烁
                ctx.scale(1, 0.3); // 压扁成透视圆
                ctx.beginPath();
                ctx.arc(0, 0, 6 * scale, 0, PI2); // 固定大小，不再动态变化
                ctx.fill();
                ctx.stroke();
                
                // 旋翼核心亮点
                ctx.fillStyle = "#fff";
                ctx.beginPath();
                ctx.arc(0, 0, 1 * scale, 0, PI2);
                ctx.fill();
                ctx.restore();
            });
            
            // --- B. 机身主体 (Body) ---
            ctx.shadowBlur = 15;
            ctx.shadowColor = color;
            ctx.fillStyle = "#1a1a2e";
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            
            ctx.beginPath();
            ctx.moveTo(0, -8 * scale);
            ctx.lineTo(6 * scale, 0);
            ctx.lineTo(0, 10 * scale);
            ctx.lineTo(-6 * scale, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            
            // --- C. 核心扫描眼 (Scanner) ---
            ctx.shadowBlur = 5;
            ctx.fillStyle = "#ff0055"; // 红色警戒眼
            ctx.beginPath();
            ctx.arc(0, -2 * scale, 2 * scale, 0, PI2);
            ctx.fill();
            
            // 扫描激光 (Scanner Beam) - 仅在攻击状态显示，固定透明度避免闪烁
            if (drone.state === 'ATTACKING' || drone.target) {
                ctx.globalCompositeOperation = 'lighter';
                ctx.fillStyle = `rgba(255, 0, 85, 0.3)`; // 固定透明度
                ctx.beginPath();
                ctx.moveTo(0, -2 * scale);
                ctx.lineTo(20 * scale, 30 * scale); // 扇形光束
                ctx.lineTo(-10 * scale, 35 * scale);
                ctx.fill();
                ctx.globalCompositeOperation = 'source-over';
            }
            
            // --- D. 引擎尾焰 (Thruster) ---
            ctx.fillStyle = "#00f3ff";
            ctx.globalAlpha = 0.8 * alpha;
            const thrust = Math.random() * 4 * scale;
            ctx.beginPath();
            ctx.moveTo(-2 * scale, 10 * scale);
            ctx.lineTo(0, 10 * scale + 5 * scale + thrust);
            ctx.lineTo(2 * scale, 10 * scale);
            ctx.fill();
            
            // 状态指示（修复状态）
            if (drone.state === 'REPAIRING') {
                ctx.globalAlpha = alpha;
                ctx.fillStyle = '#4cffa3';
                ctx.shadowBlur = 10;
                ctx.shadowColor = '#4cffa3';
                ctx.beginPath();
                ctx.arc(0, 0, 3 * scale, 0, PI2);
                ctx.fill();
            }
            
            ctx.globalAlpha = 1;
            ctx.shadowBlur = 0;
            ctx.restore();
        });
    }

    drawGravityWells(wells, alpha = 1, time = 0) {
        if (!wells || wells.length === 0) return;
        
        wells.forEach((well) => {
            const { x, y } = this.gridToPixel(well.pos);
            const ctx = this.ctx;
            
            ctx.save();
            ctx.globalAlpha = alpha;
            
            if (well.state === 'TRAVELING') {
                // 飞行中的黑洞球
                ctx.fillStyle = '#fcbad3';
                ctx.shadowColor = '#fcbad3';
                ctx.shadowBlur = 10;
                ctx.beginPath();
                ctx.arc(x, y, 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
            } else if (well.state === 'ACTIVE') {
                // 激活的黑洞 - 绘制牵引范围
                const pulse = 0.9 + 0.1 * Math.sin(time * 0.005);
                const radius = (well.pullRadius || 5) * CONFIG.CELL_SIZE * pulse;
                
                const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
                gradient.addColorStop(0, 'rgba(252,186,211,0.3)');
                gradient.addColorStop(0.5, 'rgba(252,186,211,0.1)');
                gradient.addColorStop(1, 'rgba(252,186,211,0)');
                
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.arc(x, y, radius, 0, Math.PI * 2);
                ctx.fill();
                
                // 中心黑洞
                ctx.fillStyle = '#fcbad3';
                ctx.shadowColor = '#fcbad3';
                ctx.shadowBlur = 15;
                ctx.beginPath();
                ctx.arc(x, y, 8, 0, Math.PI * 2);
                ctx.fill();
                
                // 旋转效果
                ctx.strokeStyle = 'rgba(252,186,211,0.6)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                for (let i = 0; i < 8; i++) {
                    const angle = (time * 0.003 + i * Math.PI / 4);
                    const r1 = 10;
                    const r2 = 12;
                    ctx.moveTo(x + Math.cos(angle) * r1, y + Math.sin(angle) * r1);
                    ctx.lineTo(x + Math.cos(angle) * r2, y + Math.sin(angle) * r2);
                }
                ctx.stroke();
                
                ctx.shadowBlur = 0;
            }
            
            ctx.restore();
        });
    }

    drawElectricNets(nets, alpha = 1, time = 0) {
        if (!nets || nets.length === 0) return;
        const ctx = this.ctx;
        const currentTime = Date.now();
        
        nets.forEach((net) => {
            const elapsed = currentTime - net.startTime;
            if (elapsed > net.duration) return;
            
            const fade = 1 - (elapsed / net.duration);
            ctx.save();
            ctx.globalAlpha = alpha * fade;
            
            // 绘制路径网格（向前发射的电弧路径）
            if (net.pathLines) {
                ctx.strokeStyle = net.color || '#f38181';
                ctx.lineWidth = 2;
                ctx.lineCap = 'round';
                ctx.shadowColor = net.color || '#f38181';
                ctx.shadowBlur = 12;
                
                // 绘制每一行的连接线
                net.pathLines.forEach((row, rowIdx) => {
                    if (row.length < 2) return;
                    
                    ctx.beginPath();
                    row.forEach((cell, cellIdx) => {
                        const { x, y } = this.gridToPixel(cell);
                        if (cellIdx === 0) {
                            ctx.moveTo(x, y);
                        } else {
                            ctx.lineTo(x, y);
                        }
                    });
                    ctx.stroke();
                    
                    // 连接前后行
                    if (rowIdx < net.pathLines.length - 1) {
                        const nextRow = net.pathLines[rowIdx + 1];
                        if (nextRow && nextRow.length > 0) {
                            const currCenter = row[Math.floor(row.length / 2)];
                            const nextCenter = nextRow[Math.floor(nextRow.length / 2)];
                            const start = this.gridToPixel(currCenter);
                            const end = this.gridToPixel(nextCenter);
                            
                            ctx.beginPath();
                            ctx.moveTo(start.x, start.y);
                            ctx.lineTo(end.x, end.y);
                            ctx.stroke();
                        }
                    }
                });
                
                // 绘制节点（电弧闪烁点）
                net.pathLines.forEach((row) => {
                    row.forEach((cell) => {
                        const { x, y } = this.gridToPixel(cell);
                        ctx.fillStyle = net.color || '#f38181';
                        ctx.shadowBlur = 8;
                        ctx.beginPath();
                        ctx.arc(x, y, 3 + Math.sin(time * 0.03) * 1, 0, Math.PI * 2);
                        ctx.fill();
                    });
                });
            }
            
            ctx.shadowBlur = 0;
            ctx.restore();
        });
    }

    /**
     * 绘制火墙路径（3火羁绊）
     */
    drawFireTrail(fireTrail, alpha = 1, time = 0) {
        if (!fireTrail || fireTrail.length === 0) return;
        const ctx = this.ctx;
        
        fireTrail.forEach((fire) => {
            const { x, y } = this.gridToPixel(fire.pos);
            const life = 1 - (fire.age / fire.ttl);
            
            ctx.save();
            ctx.globalAlpha = alpha * life * 0.8;
            
            // 绘制火墙效果
            const gradient = ctx.createRadialGradient(x, y, 0, x, y, CONFIG.CELL_SIZE * 0.6);
            gradient.addColorStop(0, '#FF4400FF');
            gradient.addColorStop(0.5, '#FF8844AA');
            gradient.addColorStop(1, '#FF440000');
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(x, y, CONFIG.CELL_SIZE * 0.6, 0, Math.PI * 2);
            ctx.fill();
            
            // 火焰粒子效果
            ctx.globalAlpha = alpha * life * 0.6;
            for (let i = 0; i < 3; i++) {
                const angle = (time * 0.02 + i * 2) % (Math.PI * 2);
                const radius = CONFIG.CELL_SIZE * (0.3 + Math.sin(time * 0.03 + i) * 0.2);
                const px = x + Math.cos(angle) * radius;
                const py = y + Math.sin(angle) * radius;
                ctx.fillStyle = '#FFD700';
                ctx.beginPath();
                ctx.arc(px, py, 3, 0, Math.PI * 2);
                ctx.fill();
            }
            
            ctx.restore();
        });
    }

    gridToPixel(vec) {
        return {
            x: vec.x * CONFIG.CELL_SIZE + CONFIG.CELL_SIZE / 2,
            y: vec.y * CONFIG.CELL_SIZE + CONFIG.CELL_SIZE / 2
        };
    }
}

