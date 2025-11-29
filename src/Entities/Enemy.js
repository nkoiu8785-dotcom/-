import { Entity } from './Entity.js';
import { Vec2 } from '../Utils.js';
import { ENEMY_ARCHETYPES } from '../data/Blueprints.js';

/**
 * Enemy - 重写后的敌人系统
 * 支持平滑移动、HP成长、多种AI行为、视觉反馈
 */
export class Enemy extends Entity {
    constructor(archetype, x, y, gameScore = 0) {
        super(x, y, archetype.color);
        this.archetype = archetype;
        
        // 计算动态HP（根据分数成长）
        const baseHp = archetype.baseHp ?? 1;
        const hpMultiplier = 1 + gameScore * 0.005; // 每1000分HP翻倍
        const calculatedHp = archetype.id === 'bug' 
            ? 1 // Bug永远1HP
            : Math.floor(baseHp * hpMultiplier);
        
        this.maxHp = calculatedHp;
        this.hp = this.maxHp;
        
        // 平滑移动相关
        this.prevPos = new Vec2(x, y); // 上一格位置（逻辑）
        this.renderPos = new Vec2(x, y); // 当前渲染位置（逻辑坐标，平滑插值后）
        this.moveProgress = 0; // 移动进度 0-1
        this.timeSinceLastMove = 0;
        
        // AI行为相关
        this.moveTimer = 0;
        this.direction = new Vec2(
            Math.random() < 0.5 ? 1 : -1,
            Math.random() < 0.5 ? 1 : -1
        ).normalize();
        
        // 状态效果
        this.slow = { timer: 0, factor: 1 };
        this.poison = { timer: 0, dps: 0, buffer: 0 };
        this.stun = { timer: 0 };
        
        // 元素状态效果
        // 🔥 点燃 (Ignite) - DoT持续伤害
        this.ignite = { timer: 0, stacks: 0, buffer: 0 };
        
        // ❄️ 寒冷 (Chill) / 冻结 (Freeze)
        this.chill = { stacks: 0, timer: 0 };      // 寒冷层数
        this.freeze = { timer: 0 };                // 冻结时间
        this.brittle = false;                      // 脆化状态（冻结时受物理伤害x300%）
        
        // ⚡ 麻痹 (Shock) - 短暂硬直
        this.shock = { timer: 0 };
        
        // 🧪 腐蚀 (Corrode) - 永久降低防御
        this.corrode = { stacks: 0 };              // 腐蚀层数（永久，每层降低10%防御）
        this.defenseReduction = 1.0;               // 防御系数（1.0 = 无降低）
        
        // 🌌 虚空标记 (Void Mark)
        this.voidMark = false;                     // 虚空标记
        this.lastElementsHit = [];                 // 最近命中的元素（用于复合反应）
        
        // 视觉反馈
        this.hitFlashTimer = 0; // 闪白时间
        this.shakeOffset = new Vec2(0, 0); // 抖动偏移
        this.shakeTimer = 0;
        this.knockbackOffset = new Vec2(0, 0); // 击退偏移
        
        // 特殊属性
        this.isLogicBomb = archetype.id === 'logic_bomb';
        this.exploded = false;
    }

    static fromArchetype(id, x, y, gameScore = 0) {
        const archetype = ENEMY_ARCHETYPES.find((item) => item.id === id);
        if (!archetype) {
            throw new Error(`Enemy archetype ${id} not found`);
        }
        return new Enemy(archetype, x, y, gameScore);
    }

    /**
     * 更新敌人逻辑
     */
    update(delta, context) {
        if (!this.active) return;
        
        this.updateStatus(delta, context.game);
        this.updateVisualFeedback(delta);
        
        // 眩晕或冻结中不移动
        if (this.stun.timer > 0 || this.freeze.timer > 0) {
            this.timeSinceLastMove += delta;
            this.updateRenderPosition(delta);
            return;
        }
        
        const moveInterval = this.archetype.moveInterval / this.getSpeedFactor();
        if (moveInterval === 0) {
            this.updateRenderPosition(delta);
            return;
        }

        this.moveTimer += delta;
        this.timeSinceLastMove += delta;
        
        // 检查是否需要移动
        if (this.moveTimer >= moveInterval) {
        this.moveTimer = 0;
            this.timeSinceLastMove = 0;
            this.moveProgress = 0;
            
            // 执行AI行为
            this.executeAI(context);
        }
        
        // 更新渲染位置（平滑插值）
        this.updateRenderPosition(delta);
    }

    /**
     * 更新渲染位置（平滑插值）
     */
    updateRenderPosition(delta) {
        const moveInterval = this.archetype.moveInterval / this.getSpeedFactor();
        if (moveInterval > 0) {
            this.moveProgress = Math.min(1, this.timeSinceLastMove / moveInterval);
        }
        
        // Lerp插值计算渲染位置
        const lerpPos = this.prevPos.lerp(this.pos, this.moveProgress);
        this.renderPos = lerpPos;
        
        // 添加视觉偏移（抖动、击退）
        const totalOffset = this.shakeOffset.add(this.knockbackOffset);
        this.renderPos = this.renderPos.add(totalOffset);
        }

    /**
     * 更新状态效果
     */
    updateStatus(delta, game) {
        if (this.slow.timer > 0) {
            this.slow.timer = Math.max(this.slow.timer - delta, 0);
            if (this.slow.timer === 0) {
                this.slow.factor = 1;
            }
        }
        
        if (this.stun.timer > 0) {
            this.stun.timer = Math.max(this.stun.timer - delta, 0);
        }
        
        // 🔥 点燃DoT
        if (this.ignite.timer > 0) {
            this.ignite.timer = Math.max(this.ignite.timer - delta, 0);
            this.ignite.buffer += delta;
            if (this.ignite.buffer >= 500) {
                const ticks = Math.floor(this.ignite.buffer / 500);
                this.ignite.buffer -= ticks * 500;
                // 每0.5秒造成 (层数 * 3) 点伤害
                const damage = this.ignite.stacks * 3 * ticks;
                game?.damageEnemy(this, damage, 'ignite');
            }
            if (this.ignite.timer === 0) {
                this.ignite.stacks = 0;
            }
        }
        
        // ❄️ 寒冷层数衰减（每2秒减1层）
        if (this.chill.stacks > 0) {
            this.chill.timer += delta;
            if (this.chill.timer >= 2000) {
                this.chill.stacks = Math.max(0, this.chill.stacks - 1);
                this.chill.timer = 0;
                if (this.chill.stacks === 0) {
                    this.freeze.timer = 0;
                    this.brittle = false;
                }
            }
        }
        
        // 冻结状态
        if (this.freeze.timer > 0) {
            this.freeze.timer = Math.max(this.freeze.timer - delta, 0);
            this.brittle = this.freeze.timer > 0; // 冻结时处于脆化状态
            if (this.freeze.timer === 0) {
                this.brittle = false;
            }
        }
        
        // ⚡ 麻痹时间
        if (this.shock.timer > 0) {
            this.shock.timer = Math.max(this.shock.timer - delta, 0);
        }
        
        if (this.poison.timer > 0) {
            this.poison.timer = Math.max(this.poison.timer - delta, 0);
            this.poison.buffer += delta;
            if (this.poison.buffer >= 500) {
                const ticks = Math.floor(this.poison.buffer / 500);
                this.poison.buffer -= ticks * 500;
                const damage = this.poison.dps * ticks;
                game?.damageEnemy(this, damage, 'poison');
            }
        }
        
        // 更新防御系数（根据腐蚀层数）
        this.defenseReduction = Math.max(0.1, 1.0 - this.corrode.stacks * 0.1);
    }

    /**
     * 更新视觉反馈
     */
    updateVisualFeedback(delta) {
        // 闪白效果
        if (this.hitFlashTimer > 0) {
            this.hitFlashTimer = Math.max(this.hitFlashTimer - delta, 0);
        }
        
        // 抖动效果
        if (this.shakeTimer > 0) {
            this.shakeTimer = Math.max(this.shakeTimer - delta, 0);
            if (this.shakeTimer > 0) {
                this.shakeOffset = new Vec2(
                    (Math.random() - 0.5) * 3,
                    (Math.random() - 0.5) * 3
                );
            } else {
                this.shakeOffset = new Vec2(0, 0);
            }
        }
        
        // 击退效果（弹性复位）
        if (this.knockbackOffset.length() > 0.1) {
            this.knockbackOffset = this.knockbackOffset.scale(0.85);
        } else {
            this.knockbackOffset = new Vec2(0, 0);
        }
    }

    /**
     * 执行AI行为
     */
    executeAI(context) {
        switch (this.archetype.behavior) {
            case 'randomWalk':
                this.randomWalk(context.gridW, context.gridH);
                break;
            case 'manhattanChase':
            case 'chaseHead':
                this.manhattanChase(context.snake, context.gridW, context.gridH);
                break;
            case 'billiardBounce':
            case 'dashBounce':
                this.billiardBounce(context.gridW, context.gridH);
                break;
            case 'areaLockdown':
                this.areaLockdown(context.snake, context.gridW, context.gridH);
                break;
            case 'stationary':
                // 不动
                break;
            default:
                break;
    }
    }

    /**
     * 随机漫步
     */
    randomWalk(gridW, gridH) {
        const directions = [
            new Vec2(1, 0),
            new Vec2(-1, 0),
            new Vec2(0, 1),
            new Vec2(0, -1)
        ];
        const dir = directions[Math.floor(Math.random() * directions.length)];
        this.moveIfValid(dir, gridW, gridH);
    }

    /**
     * 曼哈顿追踪（优先移动距离更远的轴）
     */
    manhattanChase(snake, gridW, gridH) {
        if (!snake) return;
        const head = snake.body[0];
        const dx = head.x - this.pos.x;
        const dy = head.y - this.pos.y;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        
        // 优先移动距离更远的轴
        let moveDir = new Vec2(0, 0);
        if (absDx > absDy) {
            moveDir = new Vec2(Math.sign(dx), 0);
        } else if (absDy > 0) {
            moveDir = new Vec2(0, Math.sign(dy));
        } else {
            moveDir = new Vec2(Math.sign(dx) || 1, 0);
        }
        
        this.moveIfValid(moveDir, gridW, gridH);
    }

    /**
     * 台球反弹
     */
    billiardBounce(gridW, gridH) {
        const next = this.pos.add(this.direction);
        
        // 检查边界碰撞
        if (next.x < 0 || next.x >= gridW || next.y < 0 || next.y >= gridH) {
            // 反弹
            if (next.x < 0 || next.x >= gridW) {
                this.direction = new Vec2(-this.direction.x, this.direction.y);
            }
            if (next.y < 0 || next.y >= gridH) {
                this.direction = new Vec2(this.direction.x, -this.direction.y);
            }
        }
        
        this.moveIfValid(this.direction, gridW, gridH);
    }

    /**
     * 区域封锁（缓慢向玩家移动）
     */
    areaLockdown(snake, gridW, gridH) {
        if (!snake) return;
        const head = snake.body[0];
        const dx = Math.sign(head.x - this.pos.x);
        const dy = Math.sign(head.y - this.pos.y);

        // 随机选择X或Y轴移动（更慢）
        if (Math.random() < 0.5 && dx !== 0) {
            this.moveIfValid(new Vec2(dx, 0), gridW, gridH);
        } else if (dy !== 0) {
            this.moveIfValid(new Vec2(0, dy), gridW, gridH);
        }
    }

    /**
     * 移动验证和执行
     */
    moveIfValid(dir, gridW, gridH) {
        const next = this.pos.add(dir);
        if (
            next.x < 0 ||
            next.x >= gridW ||
            next.y < 0 ||
            next.y >= gridH
        ) {
            return;
        }
        
        // 更新位置
        this.prevPos = this.pos.copy();
        this.pos = next;
        this.moveProgress = 0;
    }

    /**
     * 获取速度因子（考虑减速）
     */
    getSpeedFactor() {
        return this.slow.factor || 1;
    }

    /**
     * 应用减速
     */
    applySlow(factor, duration) {
        if (factor < this.slow.factor || this.slow.timer <= 0) {
            this.slow.factor = factor;
        }
        this.slow.timer = Math.max(this.slow.timer, duration);
    }
    
    /**
     * 🔥 应用点燃（叠加层数，刷新时间）
     */
    applyIgnite(stacks = 1, duration = 3000) {
        this.ignite.stacks = Math.min(this.ignite.stacks + stacks, 5); // 最多5层
        this.ignite.timer = Math.max(this.ignite.timer, duration);
    }
    
    /**
     * ❄️ 应用寒冷（叠加层数）
     */
    applyChill(stacks = 1) {
        this.chill.stacks = Math.min(this.chill.stacks + stacks, 3); // 最多3层
        this.chill.timer = 0; // 重置计时器
        
        // 达到3层时触发冻结
        if (this.chill.stacks >= 3) {
            this.freeze.timer = 2000; // 冻结2秒
            this.brittle = true;
        }
    }
    
    /**
     * ⚡ 应用麻痹（短暂硬直）
     */
    applyShock(duration = 100) {
        this.shock.timer = Math.max(this.shock.timer, duration);
    }
    
    /**
     * 🧪 应用腐蚀（永久降低防御）
     */
    applyCorrode(stacks = 1) {
        this.corrode.stacks += stacks; // 可无限叠加
        // 防御系数会在 updateStatus 中自动更新
    }
    
    /**
     * 🌌 应用虚空标记
     */
    applyVoidMark() {
        this.voidMark = true;
    }

    /**
     * 应用眩晕
     */
    applyStun(duration) {
        this.stun.timer = Math.max(this.stun.timer, duration);
    }

    /**
     * 应用中毒
     */
    applyPoison(dps, duration) {
        this.poison.dps = Math.max(this.poison.dps, dps);
        this.poison.timer = Math.max(this.poison.timer, duration);
    }

    /**
     * 受到伤害（带视觉反馈）
     * @param {number|DamagePacket} amountOrPacket - 伤害值或伤害包
     * @param {Vec2} sourcePos - 伤害来源位置（如果amountOrPacket是数字）
     */
    takeDamage(amountOrPacket, sourcePos = null) {
        // 兼容模式：支持数字或DamagePacket
        let damageAmount = 0;
        let actualSourcePos = sourcePos;
        
        if (typeof amountOrPacket === 'number') {
            // 旧格式：数字 + 位置
            damageAmount = amountOrPacket;
        } else {
            // 新格式：DamagePacket
            damageAmount = amountOrPacket.amount;
            actualSourcePos = amountOrPacket.sourcePos || sourcePos;
            
            // 应用防御系数（腐蚀效果）
            damageAmount = Math.floor(damageAmount * this.defenseReduction);
            
            // 应用脆化加成（冻结时物理伤害x3）
            if (this.brittle && amountOrPacket.reason === 'physical') {
                damageAmount = Math.floor(damageAmount * 3);
            }
        }
        
        this.hp -= damageAmount;
        
        // 视觉反馈
        this.hitFlashTimer = 100; // 闪白100ms
        this.shakeTimer = 200; // 抖动200ms
        
        // 击退效果
        if (actualSourcePos) {
            const knockbackDir = this.pos.sub(actualSourcePos).normalize();
            this.knockbackOffset = knockbackDir.scale(0.3);
        }
    }

    /**
     * 死亡处理（逻辑炸弹特殊处理）
     */
    die(game) {
        if (this.isLogicBomb && !this.exploded) {
            this.exploded = true;
            // 逻辑炸弹爆炸
            game.createExplosion(this.pos, 3, 10, 'logicBomb', false, false);
            // 对玩家造成伤害
            if (game.snake && this.pos.distanceTo(game.snake.body[0]) <= 3) {
                game.snake.takeDamage(1);
            }
        }
        
        this.active = false;
    }

    /**
     * 获取渲染坐标（平滑后的位置）
     */
    getRenderPosition() {
        return this.renderPos;
    }

    /**
     * 是否正在闪白（受伤反馈）
     */
    isFlashing() {
        return this.hitFlashTimer > 0;
    }
}
