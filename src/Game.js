import { CONFIG, SCORE_REWARDS, ELEMENT_PACK_IDS } from './Config.js';
import { Renderer } from './Renderer.js';
import { InputManager } from './Input.js';
import { Snake } from './Entities/Snake.js';
import { Enemy } from './Entities/Enemy.js';
import { DamagePacket } from './Entities/DamagePacket.js';
import { Vec2 } from './Utils.js';
import { ModuleManager } from './managers/ModuleManager.js';
import { CombatSystem } from './managers/CombatSystem.js';
import { DraftUI } from './ui/DraftUI.js';
import { NeonHUD } from './ui/HUD.js';
import { ElementSystem } from './managers/ElementSystem.js';
import { AudioSynth } from './audio/Synth.js';
import { AudioSystem } from './audio/AudioSystem.js';
import { VisualFXSystem } from './fx/VisualFXSystem.js';
import { SynergyUI } from './fx/SynergyUI.js';
import { eventBus, EVENTS } from './events/EventManager.js';
import { TweenManager } from './Utils.js';
import {
    ENEMY_ARCHETYPES,
    FOOD_ITEMS,
    BASE_DROP_TABLE
} from './data/Blueprints.js';
import { Food } from './Entities/Food.js';

/**
 * GAME_STATE 表示简单的状态机阶段。
 */
export const GAME_STATE = {
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    GAMEOVER: 'GAMEOVER'
};

/**
 * Game 类负责持有所有子系统，驱动主循环与调试 UI。
 */
export class Game {
    constructor() {
        this.renderer = new Renderer('gameCanvas');
        this.renderer.game = this; // 允许Renderer访问game实例
        this.input = new InputManager();
        this.gridWidth = CONFIG.SCREEN_WIDTH / CONFIG.CELL_SIZE;
        this.gridHeight = CONFIG.SCREEN_HEIGHT / CONFIG.CELL_SIZE;

        this.snake = null;
        this.enemies = [];
        this.moduleManager = new ModuleManager(null);
        this.elementSystem = new ElementSystem(this);
        this.combatSystem = new CombatSystem(this);
        this.draftUI = new DraftUI('draft-overlay');
        this.isDrafting = false;
        this.audio = new AudioSynth(); // 保留旧接口兼容
        this.audioSystem = new AudioSystem(); // 新的事件驱动音频系统
        this.visualFX = new VisualFXSystem(this); // 视觉特效系统
        this.tweenManager = new TweenManager(); // 动画管理器
        this.synergyUI = null; // 羁绊UI系统（在initLevel中初始化）
        this.scoreRewardsGranted = new Set();

        this.state = GAME_STATE.MENU;
        this.lastTime = 0;
        this.tickAccumulator = 0;
        this.enemySpawnTimer = 0;
        this.enemySpawnInterval = 4000;
        this.enemyUpdateTimer = 0;
        this.foodItems = [];
        this.bananaTraps = [];
        this.score = 0;
        this.xp = 0;
        // BOSS 战相关
        this.boss = null;
        this.bossActive = false;
        this.bossTriggered = false;
        this.bossPhase = 0; // 0=未触发，1=护盾阶段，2=核心可被击中
        this.bossAttackTimer = 0;
        this.bossScanState = 'idle'; // idle / warning / firing
        this.bossScanLines = []; // [{type:'row'|'col', index:number}]
        this.awakened = false;
        this.pendingDraftReasons = [];

        this.hud = new NeonHUD();
        this.hud.setStartHandler(() => {
            this.audio.init();
            this.audioSystem.init(); // 初始化新音频系统
            this.onSpacePressed();
        });
        // 设置HUD的game引用，用于暂停菜单渲染
        this.hud.setGame(this);
        this.hud.updateStats({
            state: this.state,
            score: this.score,
            length: 0,
            integrity: 100,
            health: 3,
            maxHealth: 3,
            abilityName: 'NO_MODULE',
            abilityCharge: 0
        });
        this.hud.updateModuleSlots(null);
        this.hud.log('SYS// 等待唤醒...');

        requestAnimationFrame((t) => this.loop(t));
    }

    initLevel() {
        this.snake = new Snake(
            Math.floor(this.gridWidth / 2),
            Math.floor(this.gridHeight / 2)
        );
        this.enemies = [];
        this.moduleManager = new ModuleManager(this.snake);
        this.moduleManager.setGame(this); // 设置game引用以便模块访问羁绊系统
        this.elementSystem = new ElementSystem(this);
        this.combatSystem = new CombatSystem(this);
        this.synergyUI = new SynergyUI(this); // 初始化羁绊UI系统
        this.isDrafting = false;
        this.enemySpawnTimer = 0;
        this.enemyUpdateTimer = 0;
        this.foodItems = [];
        this.bananaTraps = [];
        this.score = 0;
        this.xp = 0;
        this.boss = null;
        this.bossActive = false;
        this.bossTriggered = false;
        this.bossPhase = 0;
        this.bossAttackTimer = 0;
        this.bossScanState = 'idle';
        this.bossScanLines = [];
        this.awakened = false;
        this.pendingDraftReasons = [];
        this.scoreRewardsGranted = new Set();

        this.spawnEnemy('bug', 5, 5);
        this.spawnEnemy('trojan', 15, 10);
        this.ensureFoodCount();

        this.state = GAME_STATE.PLAYING;
        document.body.classList.remove('glitching');
        document.body.classList.remove('drafting');
        this.audio.resume();
        this.hud.hideStartScreen();
        this.hud.clearLogs();
        this.hud.log('SYS// Integrity thread online.');
        this.hud.log('LORE// “采集 -> 觉醒 -> 构筑 -> 崩塌”循环已初始化。');
        this.updateDebugUI();
        this.hud.updateModuleSlots(this.snake);
        this.hud.updateElements(this.elementSystem.stacks);
        this.hud.showToast('GATHER PHASE');
    }

    onSpacePressed() {
        this.audio.init();
        document.body.classList.remove('glitching');
        this.audio.resume();
        if (this.state === GAME_STATE.MENU) {
            this.initLevel();
        } else if (this.state === GAME_STATE.GAMEOVER) {
            this.initLevel();
        }
    }

    loop(timestamp) {
        const deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;

        // 检查暂停状态
        const isPaused = this.hud?.isPaused || false;

        if (this.state === GAME_STATE.PLAYING && !isPaused) {
            if (!this.isDrafting) {
                this.tickAccumulator += deltaTime;
                while (this.tickAccumulator >= CONFIG.TICK_RATE) {
                    this.updateLogic(CONFIG.TICK_RATE);
                    this.tickAccumulator -= CONFIG.TICK_RATE;
                }
            }
            this.updateEnemies(deltaTime);
            if (this.bossActive) {
                this.updateBoss(deltaTime);
            }
            this.visualFX.update(deltaTime); // 更新视觉特效
            this.tweenManager.update(deltaTime); // 更新动画
            if (this.synergyUI) this.synergyUI.update(deltaTime); // 更新羁绊UI
        }

        const alpha = Math.min(
            this.tickAccumulator / CONFIG.TICK_RATE || 0,
            1
        );
        this.render(alpha, timestamp);
        requestAnimationFrame((t) => this.loop(t));
    }

    updateLogic(delta) {
        if (!this.snake) return; // 防止snake未初始化时崩溃
        
        const dir = this.input.getCommand();
        const gridW = CONFIG.SCREEN_WIDTH / CONFIG.CELL_SIZE;
        const gridH = CONFIG.SCREEN_HEIGHT / CONFIG.CELL_SIZE;

        this.snake.tick(delta);
        this.snake.move(dir, gridW, gridH);
        this.moduleManager.update(delta);
        this.combatSystem.update(delta);

        if (this.snake.dead) {
            this.state = GAME_STATE.GAMEOVER;
            this.updateDebugUI();
            this.hud.showToast('FATAL ERROR // PRESS SPACE');
            this.hud.log('SYS// Fatal error detected. Awaiting reboot.');
            document.body.classList.add('glitching');
            this.audio.playCrash();
            return;
        }

        const head = this.snake.body[0];
        this.handleFoodCollisions(head);
        this.applyAuraEffects();
        this.updateSynergyEffects(delta);

        // BOSS 触发：到达一定分数后进入锁定状态
        if (!this.bossTriggered && this.score >= 1500) {
            this.startBossFight();
        }

        // 只有在未进入 BOSS 战时才继续刷普通怪
        if (!this.bossActive) {
            this.enemySpawnTimer += delta;
            if (this.enemySpawnTimer >= this.enemySpawnInterval) {
                this.spawnRandomEnemy(gridW, gridH);
                this.enemySpawnTimer = 0;
            }
        }

        this.ensureFoodCount();
        this.updateTraps(delta);
        this.processDraftQueue();
    }

    updateEnemies(delta) {
        if (this.isDrafting || this.state !== GAME_STATE.PLAYING) return;
        const gridW = CONFIG.SCREEN_WIDTH / CONFIG.CELL_SIZE;
        const gridH = CONFIG.SCREEN_HEIGHT / CONFIG.CELL_SIZE;
        this.enemies.forEach((enemy) => {
            enemy.update(delta, { snake: this.snake, gridW, gridH, game: this });
            const head = this.snake.body[0];
            if (head && head.equals(enemy.pos) && enemy.active) {
                if (this.combatSystem.consumeShield()) {
                    this.elementSystem.applyOnHit(enemy, { position: enemy.pos });
                    this.damageEnemy(enemy, enemy.hp, 'shield');
                } else {
                    // 使用新的血量系统
                    if (this.snake.takeDamage(1)) {
                        this.audio.playCrash();
                        this.hud.log(`SYS// Integrity damaged. HP: ${this.snake.health}/${this.snake.maxHealth}`);
                        
                        // 触发玩家受伤事件
                        eventBus.emit(EVENTS.PLAYER_DAMAGE, {
                            health: this.snake.health,
                            maxHealth: this.snake.maxHealth
                        });
                        
                        // 屏幕震动和边缘光晕
                        this.visualFX.shake(8, 300);
                        this.visualFX.showVignette('#ff0000', 0.6, 400);
                    }
                }
            }
        });
        this.enemies = this.enemies.filter((e) => e.active);
        this.bananaTraps = this.bananaTraps.filter((trap) => trap.active);
    }

    render(alpha = 1, time = 0) {
        this.renderer.drawBackdrop(time);
        this.renderer.drawFood(this.foodItems, time);
        this.renderer.drawTraps(this.bananaTraps, alpha, time);
        this.renderer.drawProjectiles(
            this.combatSystem.projectiles,
            alpha,
            time
        );
        this.renderer.drawElectricNets(this.combatSystem.electricNets, alpha, time);
        this.renderer.drawFireTrail(this.fireTrail, alpha, time);
        // 渲染新模块效果
        this.renderer.drawBeams(this.combatSystem.beams, alpha, time);
        this.renderer.drawDrones(this.combatSystem.drones, alpha, time);
        this.renderer.drawGravityWells(this.combatSystem.gravityWells, alpha, time);
        if (this.snake) this.renderer.drawSnake(this.snake, alpha, time);
        this.renderer.drawEnemies(this.enemies, alpha, time);
        if (this.bossActive) {
            this.renderer.drawBossScanLines(this.bossScanLines, this.bossScanState, time);
        }
        if (this.synergyUI) this.synergyUI.render(this.renderer, alpha, time); // 渲染羁绊连线
        this.visualFX.render(this.renderer, alpha, time); // 渲染视觉特效（浮动文字、粒子等）
        this.renderer.drawUI(this.state, time);
    }

    triggerDraft(reason = 'LOOT') {
        if (this.isDrafting) return;
        const options = this.moduleManager.pullDraftOptions(3);
        if (!options.length) return;
        this.isDrafting = true;
        this.updateDraftState();
        this.draftUI.show(options, (id) => {
            const result = this.moduleManager.install(id, this);
            if (!result) {
                this.pendingDraftReasons.unshift(reason);
                this.hud.showToast('NO AVAILABLE SLOT');
                this.hud.log('BUS// 无可用插槽，尝试扩展失败。');
            } else if (reason === 'AWAKENING') {
                this.awakened = true;
            }
            if (result && result.instance) {
                const instance = result.instance;
                this.hud.updateModuleSlots(this.snake);
                
                // 根据是否为升级给出不同的反馈
                if (result.wasUpgrade) {
                    if (result.upgraded) {
                        const level = instance.level;
                        const levelText = level >= (instance.maxLevel || 3)
                            ? 'Lv.3 MAX'
                            : `Lv.${level}`;
                        this.hud.showToast(`${instance.blueprint.name} 升级至 ${levelText}`);
                        this.hud.log(`BUS// ${instance.blueprint.name} upgraded to ${levelText}.`);
                    } else {
                        // 已经是 MAX，再次获得只做提示
                        this.hud.showToast(`${instance.blueprint.name} 已达最大等级 (MAX)`);
                        this.hud.log(`BUS// ${instance.blueprint.name} is already at MAX level.`);
                    }
                } else {
                    this.hud.showToast(`模块接入：${instance.blueprint.name}`);
                    this.hud.log(`BUS// ${instance.blueprint.name} online.`);
                }
            }
            this.isDrafting = false;
            this.updateDraftState();
        });
    }

    updateDebugUI() {
        const health = this.snake ? this.snake.health : 3;
        const maxHealth = this.snake ? this.snake.maxHealth : 3;
        const integrity = this.snake?.dead ? 0 : Math.floor((health / maxHealth) * 100);
        
        // 获取当前激活的技能信息
        let abilityName = 'NO_MODULE';
        let abilityCharge = 0;
        if (this.snake) {
            const modules = this.snake.getModules() || [];
            const activeModule = modules.find(m => m && m.blueprint.behavior?.type === 'autoTurret');
            if (activeModule) {
                abilityName = activeModule.blueprint.name || 'MODULE';
                // 这里可以获取技能的充能状态
                const runtime = this.combatSystem?.getRuntime?.(activeModule);
                if (runtime && runtime.chargeTime !== undefined) {
                    const maxCharge = activeModule.getStat?.('chargeTime') || 1000;
                    abilityCharge = Math.min(1, (maxCharge - runtime.chargeTime) / maxCharge);
                }
            }
        }
        
        this.hud.updateStats({
            state: this.state,
            score: this.score,
            length: this.snake ? this.snake.length : 0,
            integrity: integrity,
            health: health,
            maxHealth: maxHealth,
            abilityName: abilityName,
            abilityCharge: abilityCharge
        });
        this.hud.updateModuleSlots(this.snake);
    }

    healSnake(amount = 1) {
        if (!this.snake || this.snake.dead) return 0;
        const newHealth = this.snake.heal(amount);
        this.updateDebugUI();
        if (amount > 0) {
            this.hud.log(`SYS// Nanites repairing integrity. HP: ${newHealth}/${this.snake.maxHealth}`);
        }
        return newHealth;
    }

    /**
     * 获取雷达增益（暴击率、暴击伤害）
     */
    getRadarBonus() {
        const modules = this.snake?.getModules() || [];
        const radarCount = modules.filter(m => 
            m && m.blueprint.behavior?.type === 'radarDish'
        ).length;
        
        if (radarCount === 0) return { critRate: 0, critDamage: 0 };
        
        const critRate = radarCount * 0.05; // 每个雷达+5%
        const critDamage = radarCount * 0.20; // 每个雷达+20%
        
        return { critRate, critDamage };
    }

    addScore(points = 0, xp = 0) {
        this.score += points;
        this.xp += xp;
        this.updateDebugUI();
        this.checkScoreRewards();
    }

    handleFoodCollisions(head) {
        const pickupRadius = this.getPickupRadius();
        // 增大拾取半径，并检查整个蛇身（不只是头部）
        const bodyParts = [head, ...this.snake.body.slice(1, Math.min(3, this.snake.body.length))];
        
        this.foodItems.forEach((food) => {
            if (!food.active) return;
            
            // 检查所有相关身体部位
            let collected = false;
            for (const part of bodyParts) {
                const distance = part.distanceTo(food.pos);
                if (distance <= pickupRadius + 0.15) { // 增加0.15的容差
                    // 获取屏幕坐标用于特效
                    const screenPos = this.renderer.gridToPixel(food.pos);
                    
                if (food.definition.element) {
                    this.collectElement(food.definition.element);
                        // 触发元素拾取事件
                        eventBus.emit(EVENTS.ELEMENT_PICKUP, {
                            element: food.definition.element,
                            position: screenPos
                        });
                } else {
                    this.applyFoodEffect(food);
                        // 触发食物拾取事件
                        eventBus.emit(EVENTS.FOOD_PICKUP, {
                            type: food.definition.id,
                            position: screenPos
                        });
                    }
                    
                    // 添加浮动文字
                    this.visualFX.addFloatingText(
                        `+${food.definition.score || food.definition.xp || ''}`,
                        screenPos.x,
                        screenPos.y,
                        {
                            color: food.definition.color || '#ffffff',
                            fontSize: 14,
                            lifetime: 1000
                        }
                    );
                    
                    food.active = false;
                    collected = true;
                    break;
                }
            }
        });
        this.foodItems = this.foodItems.filter((f) => f.active);
    }

    applyFoodEffect(food) {
        const { id, score = 0, xp = 0 } = food.definition;
        if (score || xp) {
            this.addScore(score, xp);
        }
        switch (id) {
            case 'data_fragment':
                break;
            case 'quantum_banana':
                this.spawnBananaTrap();
                break;
            case 'loot_box':
                if (this.awakened) {
                    this.queueDraft('LOOT');
                } else {
                    this.queueDraft('AWAKENING');
                }
                this.audio.playPowerup();
                break;
            default:
                if (food.definition.element) {
                    this.collectElement(food.definition.element);
                }
                break;
        }
    }

    spawnBananaTrap() {
        const tail = this.snake.body[this.snake.body.length - 1];
        if (!tail) return;
        this.bananaTraps.push({
            pos: tail.copy(),
            ttl: 10000,
            active: true,
            damage: 50,
            radius: 1.2
        });
    }

    updateTraps(delta) {
        this.bananaTraps.forEach((trap) => {
            trap.ttl -= delta;
            if (trap.ttl <= 0) {
                trap.active = false;
            }
            if (this.snake.body[0] && this.snake.body[0].equals(trap.pos)) {
                this.snake.applyStun(2000);
                trap.active = false;
            }
            this.enemies.forEach((enemy) => {
                if (!enemy.active) return;
                if (enemy.pos.equals(trap.pos)) {
                    this.createExplosion(trap.pos, trap.radius, trap.damage, 'banana', true, true);
                    trap.active = false;
                }
            });
        });
        this.bananaTraps = this.bananaTraps.filter((trap) => trap.active);
    }

    ensureFoodCount() {
        while (this.foodItems.length < CONFIG.FOOD_TARGET_COUNT) {
            const x = Math.floor(Math.random() * this.gridWidth);
            const y = Math.floor(Math.random() * this.gridHeight);
            if (this.isCellOccupied(x, y)) continue;
            const food = Food.random(x, y, false);
            this.foodItems.push(food);
        }
    }

    isCellOccupied(x, y) {
        return (
            this.snake.body.some((part) => part.x === x && part.y === y) ||
            this.foodItems.some(
                (food) => food.pos.x === x && food.pos.y === y
            ) ||
            this.enemies.some(
                (enemy) => enemy.pos.x === x && enemy.pos.y === y
            ) ||
            this.bananaTraps.some(
                (trap) => trap.pos.x === x && trap.pos.y === y
            )
        );
    }

    queueDraft(reason) {
        if (reason === 'AWAKENING' && this.awakened) return;
        if (!this.pendingDraftReasons.includes(reason)) {
            this.pendingDraftReasons.push(reason);
            this.hud.log(`SYS// Draft request queued (${reason}).`);
            if (reason === 'AWAKENING') {
                this.hud.showToast('AWAKENING READY');
            } else {
                this.hud.showToast('LOOT CHANNEL OPEN');
            }
        }
    }

    processDraftQueue() {
        if (this.isDrafting || !this.pendingDraftReasons.length) return;
        const reason = this.pendingDraftReasons.shift();
        this.triggerDraft(reason);
    }

    handleEnemyKilled(enemy, reason = 'projectile') {
        enemy.active = false;
        const bonusScore = enemy.archetype.score ?? 30;
        const bonusXp = enemy.archetype.xp ?? 15;
        this.addScore(bonusScore, bonusXp);
        this.hud.log(`WAR// Eliminated ${enemy.archetype.name} via ${reason}.`);
        this.trySpawnLoot(enemy.pos);
        this.tryDataMinerDrop(enemy);
    }

    spawnEnemy(archetypeId, x, y) {
        const enemy = Enemy.fromArchetype(archetypeId, x, y, this.score);
        this.enemies.push(enemy);
        return enemy;
    }

    spawnRandomEnemy(gridW, gridH) {
        const pool = ENEMY_ARCHETYPES.filter(
            (archetype) => archetype.behavior !== 'bossCore' && archetype.behavior !== 'stationary'
        );
        if (!pool.length) return;
        const archetype =
            pool[Math.floor(Math.random() * pool.length)];
        const x = Math.floor(Math.random() * gridW);
        const y = Math.floor(Math.random() * gridH);
        this.spawnEnemy(archetype.id, x, y);
    }

    checkScoreRewards() {
        SCORE_REWARDS.forEach((reward) => {
            if (
                this.score >= reward.score &&
                !this.scoreRewardsGranted.has(reward.score)
            ) {
                this.scoreRewardsGranted.add(reward.score);
                this.applyScoreReward(reward);
            }
        });
    }

    applyScoreReward(reward) {
        switch (reward.type) {
            case 'FIRST_MODULE':
                this.queueDraft('AWAKENING');
                this.hud.log('SYS// 物理插槽扩展权限已开放。');
                break;
            case 'ELEMENT_PACK':
                this.spawnFoodById(
                    this.getRandomElementPackId(),
                    this.snake.body[0].x,
                    this.snake.body[0].y
                );
                this.hud.showToast('ELEMENT PROTOCOL DROPPED');
                break;
            case 'LOOT_PACK':
                this.spawnFoodById(
                    'loot_box',
                    this.snake.body[0].x,
                    this.snake.body[0].y
                );
                this.hud.showToast('SUPPLY CACHE ONLINE');
                break;
            default:
                break;
        }
    }

    getRandomElementPackId() {
        return ELEMENT_PACK_IDS[
            Math.floor(Math.random() * ELEMENT_PACK_IDS.length)
        ];
    }

    collectElement(elementId) {
        if (!elementId) return;
        this.elementSystem.addElement(elementId);
        this.hud.updateElements(this.elementSystem.stacks);
        this.hud.showToast(`ELEMENT PROTOCOL +1 (${elementId})`);
        this.audio.playPowerup();
    }

    getPickupRadius() {
        let radius = 0.5; // 增大基础拾取半径（从0.35增加到0.5）
        const modules = this.snake?.getModules() ?? [];
        modules.forEach((module) => {
            if (module?.blueprint.behavior?.type === 'magnetField') {
                radius += module.getStat('radiusBonus') ?? 0.5;
            }
        });
        return radius;
    }

    /**
     * 更新羁绊效果
     */
    updateSynergyEffects(delta) {
        // 🔥 3火 - 焦土作战：蛇身移动路径留下火墙
        if (this.elementSystem.hasSynergy('3_FIRE') && this.snake) {
            const head = this.snake.body[0];
            if (head) {
                // 在路径上留下火墙点
                const lastFirePoint = this.fireTrail[this.fireTrail.length - 1];
                if (!lastFirePoint || head.distanceTo(lastFirePoint) >= 0.5) {
                    this.fireTrail.push({
                        pos: head.copy(),
                        ttl: 3000, // 3秒持续时间
                        age: 0
                    });
                }
            }
        } else {
            // 清空火墙路径
            this.fireTrail = [];
        }
        
        // 更新火墙计时器
        this.fireTrail.forEach((fire) => {
            fire.age += delta;
        });
        this.fireTrail = this.fireTrail.filter((fire) => fire.age < fire.ttl);
        
        // 火墙伤害敌人
        this.fireTrail.forEach((fire) => {
            this.enemies.forEach((enemy) => {
                if (!enemy.active) return;
                if (enemy.pos.distanceTo(fire.pos) <= 0.6) {
                    // 每秒造成5点伤害（每200ms造成1点）
                    fire.lastDamageTime = fire.lastDamageTime || 0;
                    if (fire.age - fire.lastDamageTime >= 200) {
                        this.damageEnemy(enemy, 1, 'fireTrail');
                        fire.lastDamageTime = fire.age;
                        // 应用点燃
                        if (enemy.applyIgnite) {
                            enemy.applyIgnite(1, 1000);
                        }
                    }
                }
            });
        });
    }

    applyAuraEffects() {
        if (!this.snake) return;
        const modules = this.snake.getModules();
        modules.forEach((module, idx) => {
            if (!module) return;
            if (module.blueprint.behavior?.type !== 'slowField') return;
            const center = this.snake.body[idx];
            if (!center) return;
            const radius = module.getStat('radius') ?? 2;
            this.enemies.forEach((enemy) => {
                if (!enemy.active) return;
                if (enemy.pos.distanceTo(center) <= radius) {
                    enemy.applySlow(0.5, 150);
                }
            });
        });
    }

    getModuleModifiers(slotIndex) {
        const modifiers = { damage: 1, speed: 1, sizeBonus: 0 };
        const modules = this.snake?.getModules() ?? [];
        modules.forEach((module, idx) => {
            if (!module) return;
            switch (module.blueprint.behavior?.type) {
                case 'projectileModifier':
                    if (idx <= slotIndex) {
                        modifiers.damage += module.getStat('damageBonus') ?? 0;
                        modifiers.sizeBonus += module.getStat('sizeBonus') ?? 0;
                    }
                    break;
                case 'coolant':
                    if (Math.abs(idx - slotIndex) === 1) {
                        modifiers.speed += module.getStat('fireRateBonus') ?? 0;
                    }
                    break;
                default:
                    break;
            }
        });
        return modifiers;
    }

    /**
     * 对敌人造成伤害（支持 DamagePacket 或数字）
     * @param {Enemy} enemy - 目标敌人
     * @param {number|DamagePacket} amountOrPacket - 伤害值或伤害包
     * @param {string} reason - 伤害原因（向后兼容）
     */
    damageEnemy(enemy, amountOrPacket, reason = 'generic') {
        if (!enemy || !enemy.active) return { hit: false };

        // BOSS 特判：核心在护盾阶段无法直接受伤
        if (enemy.archetype?.id === 'overseer_core') {
            const hasShield = this.enemies.some(
                (e) => e.active && e.archetype?.id === 'overseer_node'
            );
            if (hasShield) {
                // 护盾阶段：只显示反馈，不掉血
                const screenPos = this.renderer.gridToPixel(enemy.pos);
                this.visualFX.addFloatingText('SHIELDED', screenPos.x, screenPos.y, {
                    color: '#ff8a80',
                    fontSize: 16,
                    lifetime: 600
                });
                return { hit: true, killed: false };
            }
        }
        
        // 支持 DamagePacket 或数字（向后兼容）
        let damagePacket;
        if (typeof amountOrPacket === 'number') {
            // 旧格式：数字直接传递给 takeDamage（兼容模式）
            enemy.takeDamage(amountOrPacket);
            if (enemy.hp <= 0) {
                enemy.die(this);
                this.handleEnemyKilled(enemy, reason);
                return { hit: true, killed: true };
            }
            return { hit: true, killed: false };
        } else {
            // 新格式：使用提供的 DamagePacket
            damagePacket = amountOrPacket;
            if (!damagePacket.reason) {
                damagePacket.reason = reason;
            }

            // BOSS 核心在暴露阶段受到额外伤害
            if (enemy.archetype?.id === 'overseer_core' && this.bossPhase >= 2) {
                damagePacket.amount *= 2;
            }
            
            // 应用伤害
            const oldHp = enemy.hp;
            enemy.takeDamage(damagePacket);
            
            // 应用元素效果
            if (damagePacket.elements && Object.keys(damagePacket.elements).length > 0) {
                this.elementSystem.applyOnHit(enemy, {
                    position: damagePacket.sourcePos || enemy.pos,
                    damagePacket: damagePacket
                });
            }
            
            // 获取屏幕坐标用于特效
            const screenPos = this.renderer.gridToPixel(enemy.pos || damagePacket.sourcePos || enemy.pos);
            
            if (enemy.hp <= 0) {
                enemy.die(this);
                this.handleEnemyKilled(enemy, damagePacket?.reason || reason);
                
                // 触发击杀事件
                eventBus.emit(EVENTS.ENEMY_KILLED, {
                    enemy: enemy,
                    position: screenPos,
                    damagePacket: damagePacket
                });
                
                // 添加浮动文字和粒子
                this.visualFX.addFloatingText(
                    'KILL',
                    screenPos.x,
                    screenPos.y,
                    {
                        color: '#ff4444',
                        fontSize: 24,
                        lifetime: 1500,
                        scale: 1.5,
                        shake: true
                    }
                );
                this.visualFX.emitParticles(screenPos.x, screenPos.y, 8, {
                    color: enemy.archetype?.color || '#ffffff',
                    speed: 0.3,
                    lifetime: 800
                });
                
                return { hit: true, killed: true };
            } else {
                // 触发击中事件
                const damageDealt = oldHp - enemy.hp;
                eventBus.emit(EVENTS.ENEMY_HIT, {
                    enemy: enemy,
                    damage: damageDealt,
                    position: screenPos,
                    damagePacket: damagePacket
                });
                
                // 添加伤害数字
                this.visualFX.addFloatingText(
                    `-${damageDealt}`,
                    screenPos.x,
                    screenPos.y,
                    {
                        color: '#ffffff',
                        fontSize: 16,
                        lifetime: 800
                    }
                );
            }
        }
        
        return { hit: true, killed: false };
    }

    createExplosion(center, radius, damage, reason = 'explosion', knockback = false, applyElements = false, elements = {}) {
        if (reason !== 'laser') {
            if (reason === 'FIRE') {
                if (Math.random() < 0.35) this.audio.playExplosion();
            } else {
                this.audio.playExplosion();
            }
        }
        this.enemies.forEach((enemy) => {
            if (!enemy.active) return;
            const dist = enemy.pos.distanceTo(center);
            if (dist <= radius) {
                this.damageEnemy(enemy, damage, reason);
                if (knockback) {
                    const dir = enemy.pos.sub(center).normalize();
                    enemy.pos = enemy.pos.add(dir.scale(0.5));
                }
                if (applyElements) {
                    this.elementSystem.applyOnHit(enemy, { position: enemy.pos });
                }
            }
        });
    }

    /**
     * 触发 BOSS 战，清场并生成核心与护盾节点
     */
    startBossFight() {
        this.bossTriggered = true;
        this.bossActive = true;
        this.bossPhase = 1;
        this.bossAttackTimer = 0;
        this.bossScanState = 'idle';
        this.bossScanLines = [];

        // 清场：把当前敌人全部爆成数据渣
        this.enemies.forEach((enemy) => {
            if (!enemy.active) return;
            this.createExplosion(enemy.pos, 1.2, 10, 'lockdown', false, false);
            enemy.active = false;
        });
        this.enemies = [];

        this.hud.showToast('SYSTEM LOCKDOWN');
        this.hud.log('SYS// SYSTEM LOCKDOWN engaged. Highest authority awakened.');

        // 在场中央生成 BOSS 核心
        const centerX = Math.floor(this.gridWidth / 2);
        const centerY = Math.floor(this.gridHeight / 2);
        const core = Enemy.fromArchetype('overseer_core', centerX, centerY, 0);
        core.isBossCore = true;
        this.boss = core;
        this.enemies.push(core);

        // 生成 4 个护盾节点
        const offsets = [
            { x: -3, y: 0 },
            { x: 3, y: 0 },
            { x: 0, y: -3 },
            { x: 0, y: 3 }
        ];
        offsets.forEach((off) => {
            const node = Enemy.fromArchetype(
                'overseer_node',
                centerX + off.x,
                centerY + off.y,
                0
            );
            node.isBossShield = true;
            node.boss = core;
            this.enemies.push(node);
        });
    }

    /**
     * BOSS 行为更新（当前仅实现全屏扫描）
     */
    updateBoss(delta) {
        if (!this.boss || !this.bossActive) return;

        // 检查护盾是否全部被摧毁
        const hasShield = this.enemies.some(
            (e) => e.active && e.archetype?.id === 'overseer_node'
        );
        if (!hasShield && this.bossPhase === 1) {
            this.bossPhase = 2;
            this.hud.showToast('CORE EXPOSED');
            this.hud.log('SYS// Overseer core exposed. Damage amplified.');
        }

        // BOSS 已死亡则结束
        if (!this.boss.active || this.boss.hp <= 0) {
            this.bossActive = false;
            this.bossScanLines = [];
            this.bossScanState = 'idle';
            this.hud.showToast('SYSTEM OVERRIDDEN');
            return;
        }

        // 扫描攻击：只有在核心暴露后才开始
        if (this.bossPhase < 2) return;

        const warningTime = 1500;
        const interval = 6000;
        this.bossAttackTimer += delta;

        if (this.bossScanState === 'idle' && this.bossAttackTimer >= interval) {
            this.startBossScan();
        } else if (this.bossScanState === 'warning') {
            if (this.bossAttackTimer >= warningTime) {
                this.fireBossScan();
            }
        } else if (this.bossScanState === 'firing') {
            // 发射阶段只持续一个很短时间，然后回到 idle
            if (this.bossAttackTimer >= warningTime + 400) {
                this.bossScanState = 'idle';
                this.bossScanLines = [];
                this.bossAttackTimer = 0;
            }
        }
    }

    startBossScan() {
        if (!this.snake) return;
        this.bossAttackTimer = 0;
        this.bossScanState = 'warning';
        this.bossScanLines = [];

        const head = this.snake.body[0];
        const rows = new Set();
        const cols = new Set();

        // 随机生成 2–3 条扫描线，优先靠近玩家所在行/列
        const lineCount = 2 + Math.floor(Math.random() * 2); // 2~3
        for (let i = 0; i < lineCount; i += 1) {
            if (Math.random() < 0.5) {
                // 行扫描
                let row =
                    head.y +
                    (Math.random() < 0.5
                        ? -1 - Math.floor(Math.random() * 3)
                        : 1 + Math.floor(Math.random() * 3));
                row = Math.max(0, Math.min(this.gridHeight - 1, row));
                rows.add(row);
            } else {
                // 列扫描
                let col =
                    head.x +
                    (Math.random() < 0.5
                        ? -1 - Math.floor(Math.random() * 3)
                        : 1 + Math.floor(Math.random() * 3));
                col = Math.max(0, Math.min(this.gridWidth - 1, col));
                cols.add(col);
            }
        }

        rows.forEach((r) => {
            this.bossScanLines.push({ type: 'row', index: r });
        });
        cols.forEach((c) => {
            this.bossScanLines.push({ type: 'col', index: c });
        });

        this.visualFX.shake(10, 600);
        this.visualFX.showVignette('#ff0000', 0.7, 800);
    }

    fireBossScan() {
        if (!this.snake) return;
        this.bossScanState = 'firing';
        // 立刻结算伤害
        const head = this.snake.body[0];

        const hitHead = this.bossScanLines.some((line) => {
            if (line.type === 'row') return head.y === line.index;
            if (line.type === 'col') return head.x === line.index;
            return false;
        });

        if (hitHead) {
            if (this.combatSystem.consumeShield()) {
                // 护盾抵消
                this.hud.log('SYS// Scan beam intercepted by shield.');
            } else {
                if (this.snake.takeDamage(1)) {
                    this.audio.playCrash();
                    this.hud.log(
                        `SYS// SYSTEM SCAN HIT. HP: ${this.snake.health}/${this.snake.maxHealth}`
                    );
                    const screenPos = this.renderer.gridToPixel(head);
                    this.visualFX.addFloatingText('SCAN HIT', screenPos.x, screenPos.y, {
                        color: '#ff1744',
                        fontSize: 20,
                        lifetime: 800,
                        shake: true
                    });
                    this.visualFX.shake(12, 500);
                    this.visualFX.showVignette('#ff0000', 0.9, 800);
                }
            }
        }
    }

    pullEnemiesToward(pos, strength = 2) {
        this.enemies.forEach((enemy) => {
            if (!enemy.active) return;
            const dir = pos.sub(enemy.pos);
            const dist = dir.length();
            if (dist > strength) return;
            const normalized = dir.normalize();
            enemy.pos = enemy.pos.add(normalized.scale(0.2));
        });
    }

    findNearestEnemy(pos, radius = Infinity) {
        let nearest = null;
        let minDist = radius;
        this.enemies.forEach((enemy) => {
            if (!enemy.active) return;
            const dist = enemy.pos.distanceTo(pos);
            if (dist < minDist) {
                minDist = dist;
                nearest = enemy;
            }
        });
        return nearest;
    }

    trySpawnLoot(position) {
        if (Math.random() < BASE_DROP_TABLE.enemyDropRate) {
            const lootId =
                BASE_DROP_TABLE.loot[
                    Math.floor(Math.random() * BASE_DROP_TABLE.loot.length)
                ];
            this.spawnFoodById(lootId, position.x, position.y);
        } else {
            const foodPool = BASE_DROP_TABLE.foodPool;
            const foodId =
                foodPool[Math.floor(Math.random() * foodPool.length)] ??
                'data_fragment';
            this.spawnFoodById(foodId, position.x, position.y);
        }
    }

    tryDataMinerDrop(enemy) {
        const modules = this.snake.getModules();
        modules.forEach((module, idx) => {
            if (!module || module.blueprint.behavior?.type !== 'dataMiner') return;
            const pos = this.snake.body[idx];
            if (!pos) return;
            const radius = module.getStat('radius') ?? 3;
            if (pos.distanceTo(enemy.pos) <= radius) {
                this.spawnFoodById('data_fragment', enemy.pos.x, enemy.pos.y);
            }
        });
    }

    spawnFoodById(id, x, y) {
        const def = FOOD_ITEMS.find((item) => item.id === id);
        if (!def) return;
        const food = new Food(def, x, y);
        this.foodItems.push(food);
    }

    updateDraftState() {
        document.body.classList.toggle('drafting', this.isDrafting);
    }
}

