import { eventBus, EVENTS } from '../events/EventManager.js';

/**
 * ElementSystem 负责管理元素协议（软件层 Buff）。
 * - 可无限叠加
 * - 统一作用于所有攻击模块
 * 
 * 五大基础元素协议：
 * 🔥 PYRO (烈焰) - 累积与爆发
 * ❄️ CRYO (极寒) - 控制与易伤
 * ⚡ VOLT (超导) - 传递与打断
 * 🧪 TOXIN (腐蚀) - 削弱与扩散
 * 🌌 VOID (虚空) - 位移与斩杀
 */
export const ELEMENTS = {
    FIRE: {
        label: 'Pyro',
        color: '#FF4400',
        onProjectile(projectile, stacks) {
            projectile.elements.fire = stacks;
        }
    },
    ICE: {
        label: 'Cryo',
        color: '#00FFFF',
        onProjectile(projectile, stacks) {
            projectile.elements.ice = stacks;
        }
    },
    POISON: {
        label: 'Toxin',
        color: '#00FF41',
        onProjectile(projectile, stacks) {
            projectile.elements.poison = stacks;
        }
    },
    ELEC: {
        label: 'Volt',
        color: '#FFD700',
        onProjectile(projectile, stacks) {
            projectile.elements.elec = stacks;
        }
    },
    VOID: {
        label: 'Void',
        color: '#9D00FF',
        onProjectile(projectile, stacks) {
            projectile.elements.void = stacks;
        }
    },
    GLITCH: {
        label: 'Glitch',
        color: '#ff9de1',
        onProjectile(projectile, stacks) {
            projectile.elements.glitch = stacks;
        }
    }
};

export class ElementSystem {
    constructor(game) {
        this.game = game;
        this.stacks = {};
        this.synergies = {}; // 羁绊激活状态 { '3_FIRE': true, '3_ELEC': true }
    }

    update() {
        // 计算并更新羁绊状态
        this.calculateSynergies();
    }
    
    /**
     * 计算并激活羁绊
     */
    calculateSynergies() {
        const oldSynergies = { ...this.synergies };
        this.synergies = {};
        
        // 统计各元素数量
        const counts = {};
        Object.keys(ELEMENTS).forEach(key => {
            counts[key] = this.stacks[key] || 0;
        });
        
        // 【3同色羁绊】检查
        // 🔥 3火 - 焦土作战
        if (counts.FIRE >= 3) {
            this.synergies['3_FIRE'] = true;
            if (!oldSynergies['3_FIRE']) {
                this.game?.hud?.log?.('SYNERGY// 🔥 焦土作战激活：移动路径留下火墙！');
                // 触发羁绊激活事件
                if (this.game) {
                    eventBus.emit(EVENTS.SYNERGY_ACTIVATED, {
                        synergyId: '3_FIRE',
                        name: '焦土作战',
                        icon: '🔥'
                    });
                }
            }
        }
        
        // ⚡ 3电 - 超频驱动
        if (counts.ELEC >= 3) {
            this.synergies['3_ELEC'] = true;
            if (!oldSynergies['3_ELEC']) {
                this.game?.hud?.log?.('SYNERGY// ⚡ 超频驱动激活：射速+30%，移动速度+20%！');
                // 触发羁绊激活事件
                if (this.game) {
                    eventBus.emit(EVENTS.SYNERGY_ACTIVATED, {
                        synergyId: '3_ELEC',
                        name: '超频驱动',
                        icon: '⚡'
                    });
                }
            }
        }
        
        // ❄️ 3冰 - 绝对零度（可选）
        if (counts.ICE >= 3) {
            this.synergies['3_ICE'] = true;
            if (!oldSynergies['3_ICE']) {
                this.game?.hud?.log?.('SYNERGY// ❄️ 绝对零度激活：前方生成减速场！');
                // 触发羁绊激活事件
                if (this.game) {
                    eventBus.emit(EVENTS.SYNERGY_ACTIVATED, {
                        synergyId: '3_ICE',
                        name: '绝对零度',
                        icon: '❄️'
                    });
                }
            }
        }
    }
    
    /**
     * 检查是否激活了某个羁绊
     */
    hasSynergy(synergyId) {
        return this.synergies[synergyId] || false;
    }

    addElement(id) {
        this.stacks[id] = (this.stacks[id] ?? 0) + 1;
        this.game?.hud?.log?.(`ELEM// 获得 ${ELEMENTS[id]?.label ?? id} 协议。`);
        this.game?.hud?.updateElements?.(this.stacks);
    }

    decorateProjectile(projectile) {
        projectile.elements = {};
        Object.entries(this.stacks).forEach(([id, stacks]) => {
            if (!ELEMENTS[id]) return;
            ELEMENTS[id].onProjectile?.(projectile, stacks);
        });
    }

    /**
     * 应用元素效果到敌人
     * @param {Enemy} enemy - 目标敌人
     * @param {Object} context - 上下文 { position, projectile, damagePacket }
     */
    applyOnHit(enemy, context = {}) {
        if (!enemy || !enemy.active) return;
        
        const pos = context.position ?? enemy?.pos;
        const projectile = context.projectile;
        const damagePacket = context.damagePacket;
        
        // 从 DamagePacket 或 stacks 获取元素信息
        let elements = {};
        if (damagePacket && damagePacket.elements) {
            elements = damagePacket.elements;
        } else {
            // 向后兼容：从全局 stacks 获取
            elements = this.stacks;
        }
        
        // 记录命中的元素（用于复合反应）
        const elementList = Object.keys(elements).filter(key => elements[key] > 0);
        enemy.lastElementsHit = elementList;
        
        // 🔥 PYRO - 点燃与爆燃
        if (elements.FIRE > 0) {
            const fireStacks = elements.FIRE;
            
            // 如果敌人已经点燃，触发爆燃（小范围爆炸）
            if (enemy.ignite && enemy.ignite.timer > 0) {
                this.game.createExplosion(pos, 1.5, 15, 'FIRE');
                // 刷新点燃时间
                enemy.applyIgnite(fireStacks, 3000);
            } else {
                // 首次点燃
                enemy.applyIgnite(fireStacks, 3000);
            }
            
            // 视觉：火球爆炸效果
            this.game.createExplosion(pos, 0.9 + fireStacks * 0.2, 6 + fireStacks * 2, 'FIRE');
        }
        
        // ❄️ CRYO - 寒冷与冻结
        if (elements.ICE > 0 && enemy.active) {
            const iceStacks = elements.ICE;
            // 应用寒冷层数（每层减速40%，3层冻结）
            enemy.applyChill(iceStacks);
            
            // 额外的移动速度降低
            if (!enemy.freeze || enemy.freeze.timer === 0) {
                enemy.applySlow(0.6, 600 + iceStacks * 200);
            }
        }
        
        // 🧪 TOXIN - 腐蚀与中毒
        if (elements.POISON > 0 && enemy.active) {
            const poisonStacks = elements.POISON;
            // 应用腐蚀（永久降低防御）
            enemy.applyCorrode(poisonStacks);
            // 应用中毒DoT
            enemy.applyPoison?.(poisonStacks * 4, 2000 + poisonStacks * 500);
        }
        
        // ⚡ VOLT - 连锁与麻痹
        if (elements.ELEC > 0) {
            const elecStacks = elements.ELEC;
            
            // 麻痹效果（短暂硬直）
            enemy.applyShock(100);
            
            // 连锁闪电
            const damage = projectile?.damage ?? damagePacket?.amount ?? 8;
            this.chainLightning(pos, elecStacks, damage, enemy);
        }
        
        // 🌌 VOID - 引力与斩杀
        if (elements.VOID > 0) {
            const voidStacks = elements.VOID;
            
            // 虚空标记
            enemy.applyVoidMark();
            
            // 尝试斩杀（生命值低于20%的非Boss敌人）
            if (enemy.hp / enemy.maxHp <= 0.2 && 
                enemy.archetype?.behavior !== 'bossCore') {
                const killChance = Math.min(0.2 + voidStacks * 0.1, 0.8);
                if (Math.random() < killChance) {
                    this.game.damageEnemy(enemy, enemy.hp, 'void_execute');
                    return; // 直接击杀，不再继续
                }
            }
            
            // 引力吸附
            this.tryVoidSingularity(pos, voidStacks);
        }
        
        // GLITCH（保留原有逻辑）
        if (elements.GLITCH && enemy) {
            this.tryGlitch(enemy, elements.GLITCH);
        }
        
        // 检查复合元素反应
        this.checkElementReactions(enemy, elements, pos);
    }
    
    /**
     * 检查并触发复合元素反应
     */
    checkElementReactions(enemy, elements, pos) {
        const hasFire = elements.FIRE > 0;
        const hasIce = elements.ICE > 0;
        const hasPoison = elements.POISON > 0;
        const hasElec = elements.ELEC > 0;
        const hasVoid = elements.VOID > 0;
        
        // 🔥 + ❄️ = 热休克 (Thermal Shock)
        if (hasFire && hasIce) {
            const freezeBefore = enemy.freeze && enemy.freeze.timer > 0;
            if (freezeBefore) {
                // 造成最大生命值20%的真实伤害
                const trueDamage = Math.floor(enemy.maxHp * 0.2);
                this.game.damageEnemy(enemy, trueDamage, 'thermal_shock');
                // 解除冻结
                enemy.freeze.timer = 0;
                enemy.brittle = false;
                // 视觉：白色蒸汽粒子（使用爆炸效果模拟）
                this.game.createExplosion(pos, 2, 20, 'THERMAL_SHOCK');
            }
        }
        
        // 🔥 + 🧪 = 毒爆 (Gas Blast)
        if (hasFire && hasPoison && enemy.poison && enemy.poison.timer > 0) {
            // 引爆毒素，造成大范围AOE毒雾
            const aoeDamage = enemy.poison.dps * 5; // 引爆5秒毒素量
            this.game.enemies.forEach(e => {
                if (e.active && e.pos.distanceTo(pos) <= 3) {
                    this.game.damageEnemy(e, aoeDamage * 0.5, 'gas_blast');
                    e.applyPoison?.(10, 5000); // 残留5秒毒素
                }
            });
            // 清除原中毒素
            enemy.poison.timer = 0;
            // 视觉：绿色火焰爆炸
            this.game.createExplosion(pos, 3, 25, 'GAS_BLAST');
        }
        
        // ⚡ + ❄️ = 超导磁轨 (Superconductor)
        if (hasElec && enemy.freeze && enemy.freeze.timer > 0) {
            // 冻结状态下的敌人导电性极强，闪电链在体内弹射
            const damage = (elements.ELEC * 15); // 每层电元素15伤害
            this.game.damageEnemy(enemy, damage, 'superconductor');
            // 视觉：极高亮的蓝白闪光
            this.game.createExplosion(pos, 1.5, 30, 'SUPERCONDUCTOR');
        }
        
        // 🌌 + 🔥 = 暗物质坍缩 (Implosion) - 待实现
        // if (hasVoid && hasFire) {
        //     // 产生持续3秒的黑洞
        // }
    }

    chainLightning(origin, stacks, damage, skipEnemy = null) {
        const jumps = Math.min(1 + stacks, 6);
        let currentPos = origin;
        const visited = new Set();
        if (skipEnemy) visited.add(skipEnemy);
        
        for (let i = 0; i < jumps; i += 1) {
            let nearest = null;
            let minDist = 3;
            this.game.enemies.forEach((enemy) => {
                if (!enemy.active || visited.has(enemy)) return;
                const dist = enemy.pos.distanceTo(currentPos);
                if (dist < minDist) {
                    minDist = dist;
                    nearest = enemy;
                }
            });
            const target = nearest;
            if (!target) break;
            visited.add(target);
            
            // 连锁伤害递减
            const chainDamage = Math.floor(damage * 0.6);
            this.game.damageEnemy(target, chainDamage, 'lightning');
            // 也应用麻痹
            target.applyShock?.(100);
            currentPos = target.pos;
        }
    }

    tryVoidSingularity(pos, stacks) {
        const chance = Math.min(0.1 + stacks * 0.05, 0.6);
        if (Math.random() > chance) return;
        this.game.pullEnemiesToward(pos, 2 + stacks * 0.3);
    }

    tryGlitch(enemy, stacks) {
        if (enemy.archetype?.behavior === 'bossCore') return;
        const chance = Math.min(0.05 * stacks, 0.5);
        if (Math.random() < chance) {
            this.game.damageEnemy(enemy, enemy.hp, 'glitch');
        }
    }
}

