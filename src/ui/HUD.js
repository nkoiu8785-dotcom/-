/**
 * NeonHUD 负责整个 UI 框架：
 * - 极简战斗 HUD（左上HP、右上分数、底部充能）
 * - 暂停菜单（核心数据、模块矩阵、系统日志）
 * - 开始界面与世界观文案
 */
export class NeonHUD {
    constructor() {
        // 极简战斗 HUD 元素
        this.hudLayer = document.getElementById('hud-layer');
        this.hpTrack = document.getElementById('hp-track');
        this.scoreVal = document.getElementById('score-val');
        this.abilityName = document.getElementById('ability-name');
        this.skillFill = document.getElementById('skill-fill');
        this.lenVal = document.getElementById('len-val');
        
        // 暂停菜单元素
        this.pauseMenu = document.getElementById('pause-menu');
        this.pauseSpeed = document.getElementById('p-speed');
        this.pauseDmg = document.getElementById('p-dmg');
        this.pauseArea = document.getElementById('p-area');
        this.pauseCdr = document.getElementById('p-cdr');
        this.pauseLuck = document.getElementById('p-luck');
        this.pauseInv = document.getElementById('pause-inv');
        this.pauseLog = document.getElementById('pause-log');
        this.moduleDesc = document.getElementById('module-desc');
        
        // 其他元素
        this.startScreen = document.getElementById('start-screen');
        this.startBtn = document.getElementById('start-btn');
        this.toast = document.getElementById('message-toast');
        this.startHandler = null;
        this.logBuffer = [];
        this.maxLogs = 20;
        this.isPaused = false;
        this.game = null; // 将在Game.js中设置

        this.bindStartEvents();
        this.bindPauseEvents();
    }

    setGame(game) {
        this.game = game;
    }

    bindStartEvents() {
        const triggerStart = () => {
            if (this.startHandler) {
                this.startHandler();
            }
        };
        this.startBtn?.addEventListener('click', triggerStart);
        window.addEventListener('keydown', (e) => {
            if (e.key === ' ' && this.isStartScreenVisible()) {
                triggerStart();
            }
        });
    }

    bindPauseEvents() {
        window.addEventListener('keydown', (e) => {
            if (e.code === 'Escape' && !this.isStartScreenVisible()) {
                this.togglePause();
            }
        });
    }

    togglePause() {
        this.isPaused = !this.isPaused;
        if (this.isPaused) {
            this.pauseMenu?.classList.add('active');
            this.hudLayer?.classList.add('hidden');
            if (this.game) {
                this.renderPauseMenu(this.game);
            }
        } else {
            this.pauseMenu?.classList.remove('active');
            this.hudLayer?.classList.remove('hidden');
        }
        return this.isPaused;
    }

    setStartHandler(handler) {
        this.startHandler = handler;
    }

    isStartScreenVisible() {
        return this.startScreen && !this.startScreen.classList.contains('hidden');
    }

    hideStartScreen() {
        if (this.startScreen) {
            this.startScreen.classList.add('hidden');
        }
    }

    showStartScreen() {
        if (this.startScreen) {
            this.startScreen.classList.remove('hidden');
        }
    }

    /**
     * 更新极简战斗 HUD
     */
    updateStats({ state, score, length, integrity, health, maxHealth, abilityName, abilityCharge }) {
        // 更新 HP 晶格条
        if (this.hpTrack) {
            this.hpTrack.innerHTML = '';
            const maxHp = maxHealth || 10;
            for (let i = 0; i < maxHp; i++) {
                const cell = document.createElement('div');
                cell.className = i < (health || 0) ? 'hp-cell active' : 'hp-cell';
                this.hpTrack.appendChild(cell);
            }
        }
        
        // 更新分数（带跳动效果）
        if (this.scoreVal) {
            const oldScore = parseInt(this.scoreVal.innerText) || 0;
            if (score !== oldScore && score > oldScore) {
                this.scoreVal.classList.add('jump');
                setTimeout(() => this.scoreVal?.classList.remove('jump'), 100);
            }
            this.scoreVal.innerText = score.toLocaleString();
        }
        
        // 更新长度
        if (this.lenVal) {
            this.lenVal.innerText = (length || 0).toString().padStart(2, '0');
        }
        
        // 更新技能充能
        if (this.abilityName) {
            this.abilityName.innerText = abilityName || 'NO_MODULE';
        }
        if (this.skillFill) {
            const charge = abilityCharge || 0;
            this.skillFill.style.width = `${charge * 100}%`;
            if (charge >= 1) {
                this.skillFill.style.background = '#00ff41';
                this.skillFill.style.boxShadow = '0 0 10px #00ff41';
            } else {
                this.skillFill.style.background = '#fff';
                this.skillFill.style.boxShadow = '0 0 10px #fff';
            }
        }
    }
    
    /**
     * 渲染暂停菜单
     */
    renderPauseMenu(game) {
        if (!this.isPaused) return;
        
        // 更新核心数据
        const snake = game?.snake;
        if (snake) {
            const speed = 100; // 基础速度百分比（可以后续从模块计算）
            const dmg = 100; // 基础伤害百分比
            const area = 100; // 基础范围百分比
            const cdr = 0; // 冷却缩减百分比
            const luck = 1.0; // 幸运值
            
            if (this.pauseSpeed) this.pauseSpeed.innerText = `${speed}%`;
            if (this.pauseDmg) this.pauseDmg.innerText = `${dmg}%`;
            if (this.pauseArea) this.pauseArea.innerText = `${area}%`;
            if (this.pauseCdr) this.pauseCdr.innerText = `${cdr}%`;
            if (this.pauseLuck) this.pauseLuck.innerText = luck.toFixed(1);
            
            // 更新模块矩阵
            if (this.pauseInv) {
                this.pauseInv.innerHTML = '';
                const modules = snake.getModules() || [];
                modules.forEach((module, idx) => {
                    const slot = document.createElement('div');
                    slot.className = 'module-slot';
                    
                    if (module) {
                        const level = module.level || 1;
                        slot.innerText = this.getModuleIcon(module.blueprint.id);
                        slot.style.color = module.blueprint.color || '#fff';
                        slot.style.borderColor = module.blueprint.color || '#fff';
                        
                        // 等级标识
                        if (level >= 3) {
                            const tier = document.createElement('span');
                            tier.className = 'tier';
                            tier.innerText = 'MAX';
                            slot.appendChild(tier);
                        } else if (level >= 2) {
                            const tier = document.createElement('span');
                            tier.className = 'tier';
                            tier.innerText = 'L2';
                            slot.appendChild(tier);
                        }
                        
                        // 悬停显示详情
                        slot.onmouseenter = () => {
                            if (this.moduleDesc) {
                                this.moduleDesc.innerHTML = `
                                    <span style="color:${module.blueprint.color || '#fff'}; font-weight:bold;">
                                        ${module.blueprint.name} Lv.${level}
                                    </span><br>
                                    ${module.blueprint.description || 'No description'}
                                `;
                            }
                        };
                        slot.onmouseleave = () => {
                            if (this.moduleDesc) {
                                this.moduleDesc.innerHTML = 'HOVER OVER A MODULE TO SCAN...';
                            }
                        };
                    } else {
                        slot.innerText = idx === 0 ? 'CORE' : 'EMPTY';
                        slot.style.color = '#666';
                    }
                    
                    this.pauseInv.appendChild(slot);
                });
            }
        } else {
            // 没有snake时显示默认值
            if (this.pauseSpeed) this.pauseSpeed.innerText = '100%';
            if (this.pauseDmg) this.pauseDmg.innerText = '100%';
            if (this.pauseArea) this.pauseArea.innerText = '100%';
            if (this.pauseCdr) this.pauseCdr.innerText = '0%';
            if (this.pauseLuck) this.pauseLuck.innerText = '1.0';
            if (this.pauseInv) this.pauseInv.innerHTML = '';
        }
        
        // 更新系统日志
        if (this.pauseLog) {
            this.pauseLog.innerHTML = '';
            this.logBuffer.forEach(log => {
                const item = document.createElement('div');
                item.className = 'log-item';
                item.innerText = `> ${log}`;
                this.pauseLog.appendChild(item);
            });
        }
    }
    
    getModuleIcon(moduleId) {
        const icons = {
            'auto_turret': '🔫',
            'drone_hangar': '✈',
            'phase_ripper': '⚔',
            'chrono_prism': '◇',
            'gravity_well': '◉',
            'rearguard_cannon': '◄',
            'twin_side_guns': '◄►',
            'nano_repair': '+',
            'radar_dish': '◐',
            'orbit_gen': '⊚',
            'railgun': '⚡'
        };
        return icons[moduleId] || '?';
    }

    // 这些方法保留用于兼容性，但不再在战斗HUD中显示
    updateModuleSlots(snake) {
        // 模块信息现在只在暂停菜单中显示
    }

    updateElements(stacks = {}) {
        // 元素信息现在只在暂停菜单中显示
    }

    log(message, channel = 'SYS') {
        const entry = `[${channel}] ${message}`;
        this.logBuffer.unshift(entry);
        if (this.logBuffer.length > this.maxLogs) this.logBuffer.pop();
        this.renderLog();
    }

    clearLogs() {
        this.logBuffer = [];
        this.renderLog();
    }

    renderLog() {
        if (!this.logContainer) return;
        this.logContainer.innerHTML = '';
        this.logBuffer.forEach((line) => {
            const div = document.createElement('div');
            div.className = 'log-line';
            const [channel, ...msg] = line.split(' ');
            div.innerHTML = `<strong>${channel}</strong> ${msg.join(' ')}`;
            this.logContainer.appendChild(div);
        });
    }

    showToast(message, duration = 2000) {
        if (!this.toast) return;
        this.toast.innerText = message;
        this.toast.classList.add('visible');
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => {
            this.toast?.classList.remove('visible');
        }, duration);
    }
}

