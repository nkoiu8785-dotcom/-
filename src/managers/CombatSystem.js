import { Projectile } from '../Entities/Projectile.js';
import { Drone } from '../Entities/Drone.js';
import { DamagePacket } from '../Entities/DamagePacket.js';
import { Vec2 } from '../Utils.js';
import { CONFIG } from '../Config.js';

/**
 * CombatSystem - 重构后的战斗系统
 * 负责所有模块行为的更新和渲染数据管理
 */
export class CombatSystem {
    constructor(game) {
        this.game = game;
        this.projectiles = [];
        this.beams = []; // 光束渲染数据（railgun等）
        this.drones = []; // 无人机列表
        this.gravityWells = []; // 引力奇点列表
        this.electricNets = []; // 电弧防线（旧版，兼容）
        this.runtime = new Map();
    }

    update(delta) {
        const snake = this.game.snake;
        if (!snake) return;

        const modules = snake.getModules();
        modules.forEach((module) => {
            if (!module) return;
            const runtime = this.getRuntime(module);
            runtime.elapsed = (runtime.elapsed ?? 0) + delta;

            switch (module.blueprint.behavior?.type) {
                case 'railgun':
                    this.updateRailgun(module, delta);
                    break;
                case 'droneHangar':
                    this.updateDroneHangar(module, delta);
                    break;
                case 'phaseRipper':
                    this.updatePhaseRipper(module, delta);
                    break;
                case 'chronoPrism':
                    this.updateChronoPrism(module, delta);
                    break;
                case 'gravityWell':
                    this.updateGravityWell(module, delta);
                    break;
                case 'rearguardCannon':
                    this.updateRearguardCannon(module, delta);
                    break;
                case 'twinSideGuns':
                    this.updateTwinSideGuns(module, delta);
                    break;
                case 'nanoRepair':
                    this.updateNanoRepair(module, delta);
                    break;
                case 'radarDish':
                    // 被动效果，不需要更新
                    break;
                case 'autoTurret':
                    this.updateAutoTurret(module, delta);
                    break;
                case 'orbitGen':
                    this.updateOrbitGen(module, delta);
                    break;
                default:
                    break;
            }
        });

        this.updateProjectiles(delta);
        this.updateBeams(delta);
        this.updateDrones(delta);
        this.updateGravityWells(delta);
        this.updateElectricNets(delta);
        this.game.elementSystem?.update?.();
    }

    // ==================== 重型狙击模块 (Railgun) ====================
    updateRailgun(module, delta) {
        const runtime = this.getRuntime(module);
        const segment = this.game.snake.body[module.slotIndex];
        if (!segment) return;

        const STATE = {
            IDLE: 'IDLE',
            TARGETING: 'TARGETING',
            CHARGING: 'CHARGING',
            FIRING: 'FIRING',
            COOLDOWN: 'COOLDOWN'
        };

        runtime.state = runtime.state || STATE.IDLE;
        runtime.chargeTime = runtime.chargeTime || 0;
        runtime.cooldownTimer = runtime.cooldownTimer || 0;
        runtime.target = runtime.target || null;
        runtime.aimAngle = runtime.aimAngle || 0;
        runtime.beamEnd = runtime.beamEnd || null;

        const chargeTime = module.getStat('chargeTime') || 1500;
        const cooldown = module.getStat('cooldown') || 3000;

        switch (runtime.state) {
            case STATE.IDLE:
                // 检查冷却
                if (runtime.cooldownTimer > 0) {
                    runtime.cooldownTimer -= delta;
                    return;
                }
                // 寻找血量最高敌人
                runtime.target = this.findHighestHpEnemy(segment, Infinity);
                if (runtime.target) {
                    runtime.state = STATE.TARGETING;
                }
                break;

            case STATE.TARGETING:
                if (!runtime.target || !runtime.target.active) {
                    runtime.target = null;
                    runtime.state = STATE.IDLE;
                    break;
                }
                // 持续跟踪目标角度
                const toTarget = runtime.target.pos.sub(segment);
                runtime.aimAngle = Math.atan2(toTarget.y, toTarget.x);
                // 立即开始充能（不需要额外瞄准时间）
                runtime.state = STATE.CHARGING;
                runtime.chargeTime = 0;
                break;

            case STATE.CHARGING:
                if (!runtime.target || !runtime.target.active) {
                    runtime.target = null;
                    runtime.state = STATE.IDLE;
                    runtime.chargeTime = 0;
                    break;
                }
                // 充能期间持续跟踪目标，确保瞄准准确
                const toTargetCharging = runtime.target.pos.sub(segment);
                runtime.aimAngle = Math.atan2(toTargetCharging.y, toTargetCharging.x);
                
                runtime.chargeTime += delta;
                if (runtime.chargeTime >= chargeTime) {
                    // 充能完成，发射（此时瞄准角度已经对准目标）
                    this.fireRailgun(module, segment, runtime.aimAngle);
                    runtime.state = STATE.FIRING;
                    runtime.fireTime = 200; // 光束显示时间
                }
                break;

            case STATE.FIRING:
                runtime.fireTime -= delta;
                if (runtime.fireTime <= 0) {
                    runtime.state = STATE.COOLDOWN;
                    runtime.cooldownTimer = cooldown;
                    runtime.beamEnd = null;
                }
                break;

            case STATE.COOLDOWN:
                runtime.cooldownTimer -= delta;
                if (runtime.cooldownTimer <= 0) {
                    runtime.state = STATE.IDLE;
                }
                break;
        }
    }

    fireRailgun(module, origin, angle) {
        const damage = module.getStat('damage') || 120;
        const beamWidth = module.getStat('beamWidth') || 0.15;

        // 创建光束渲染数据
        const beamEnd = this.raycastBeam(origin, angle, damage, beamWidth);
        
        const runtime = this.getRuntime(module);
        runtime.beamEnd = beamEnd;
        runtime.beamStartTime = Date.now();
        runtime.beamDuration = 200;

        this.game.audio.playShoot('sniper');
    }

    raycastBeam(origin, angle, damage, width) {
        // 射线检测 - 计算从origin沿angle方向的射线
        const dir = new Vec2(Math.cos(angle), Math.sin(angle));
        const maxDist = Math.max(this.game.gridWidth, this.game.gridHeight) * 2;
        
        let hitPos = origin.add(dir.scale(maxDist));
        const hitEnemies = [];

        // 检测所有敌人是否在射线路径上 - 扩大判定范围，确保必中
            this.game.enemies.forEach((enemy) => {
                if (!enemy.active) return;
            
            // 计算敌人到射线的垂直距离
            const toEnemy = enemy.pos.sub(origin);
            const projection = toEnemy.x * dir.x + toEnemy.y * dir.y;
            
            // 只检测射线前方的敌人
            if (projection < 0) return;

            const closestPoint = origin.add(dir.scale(projection));
            const distToRay = enemy.pos.distanceTo(closestPoint);
            
            // 扩大判定范围 - 确保高精准度（几乎必中）
            const hitRadius = Math.max(width + 0.5, 0.6); // 至少0.6格的判定范围
            if (distToRay <= hitRadius) {
                hitEnemies.push({
                    enemy,
                    dist: projection,
                    hitPoint: enemy.pos.copy() // 直接使用敌人位置作为命中点
                    });
                }
            });

        // 按距离排序，最近的作为光束终点
        hitEnemies.sort((a, b) => a.dist - b.dist);
        
        if (hitEnemies.length > 0) {
            const first = hitEnemies[0];
            hitPos = first.hitPoint;
            
            // 对所有命中的敌人造成伤害（穿透）
            hitEnemies.forEach(({ enemy }) => {
                this.game.damageEnemy(enemy, damage, 'railgun');
                this.game.elementSystem.applyOnHit(enemy, { position: enemy.pos });
            });
        }

        // 限制在屏幕内
        hitPos.x = Math.max(0, Math.min(this.game.gridWidth, hitPos.x));
        hitPos.y = Math.max(0, Math.min(this.game.gridHeight, hitPos.y));

        return hitPos;
    }

    // ==================== 蜂巢拦截机 (Drone Hangar) ====================
    updateDroneHangar(module, delta) {
        const runtime = this.getRuntime(module);
        const maxDrones = module.getStat('droneCount') || 3;
        const spawnTime = module.getStat('spawnTime') || 4000;

        runtime.drones = runtime.drones || [];
        runtime.spawnTimer = runtime.spawnTimer || 0;

        // 清理无效无人机
        runtime.drones = runtime.drones.filter(d => d.active);

        // 生成新无人机
        if (runtime.drones.length < maxDrones) {
            runtime.spawnTimer += delta;
            if (runtime.spawnTimer >= spawnTime) {
                const drone = new Drone(module, this.game);
                drone.parentModule = module;
                runtime.drones.push(drone);
                runtime.spawnTimer = 0;
            }
        } else {
            runtime.spawnTimer = 0;
        }

        // 更新所有无人机
        runtime.drones.forEach(drone => {
            drone.update(delta);
        });

        // 同步到全局无人机列表（用于渲染）- 简化逻辑
        // 先清空全局列表
        this.drones = [];
        // 重新收集所有模块的无人机
        const allModules = this.game.snake?.getModules() || [];
        allModules.forEach(m => {
            if (m && m.blueprint.behavior?.type === 'droneHangar') {
                const mRuntime = this.getRuntime(m);
                if (mRuntime.drones) {
                    mRuntime.drones.forEach(d => {
                        if (d.active && !this.drones.includes(d)) {
                            this.drones.push(d);
                        }
                    });
                }
            }
        });
    }

    // ==================== 相位撕裂者 (Phase Ripper) ====================
    updatePhaseRipper(module, delta) {
        const runtime = this.getRuntime(module);
        const segment = this.game.snake.body[module.slotIndex];
        if (!segment) return;

        const body = this.game.snake.body;
        const idx = module.slotIndex;
        if (idx >= body.length - 1) return;

        const current = body[idx];
        const next = body[idx - 1] || body[idx + 1] || current.add(new Vec2(1, 0));
        let forward = next.sub(current);
        if (forward.length() === 0) forward = new Vec2(1, 0);
        forward = forward.normalize();
        const sideDir = new Vec2(-forward.y, forward.x).normalize();

        // 计算角速度（转弯速度）
        runtime.prevDir = runtime.prevDir || forward;
        const angleDelta = Math.abs(
            Math.atan2(forward.y, forward.x) - Math.atan2(runtime.prevDir.y, runtime.prevDir.x)
        );
        const angularVelocity = angleDelta / (delta / 1000); // 弧度/秒
        runtime.prevDir = forward;

        // 判断是否过载（急转弯）
        const isOverdrive = angularVelocity > (module.getStat('turnThreshold') || 0.15);
        // 扩大基础范围，使其更容易命中
        const baseLength = module.getStat('baseLength') || 3.5; // 加长刀刃
        const multiplier = isOverdrive ? (module.getStat('overdriveMultiplier') || 3) : 1;
        const bladeLength = baseLength * multiplier;
        const bladeWidth = module.getStat('baseWidth') || 0.8; // 从0.4扩大到0.8
        const damage = module.getStat('damage') || 8;

        // 计算刀刃区域（OBB - 定向包围盒）
        const halfLength = bladeLength / 2;
        const halfWidth = bladeWidth / 2;

        // 检测碰撞
        this.game.enemies.forEach((enemy) => {
            if (!enemy.active) return;
            
            // 将敌人坐标转换到刀刃局部坐标系
            const toEnemy = enemy.pos.sub(current);
            const localSide = toEnemy.x * sideDir.x + toEnemy.y * sideDir.y;
            const localForward = toEnemy.x * forward.x + toEnemy.y * forward.y;

            // 检查是否在左右刀刃范围内
            if (Math.abs(localSide) <= halfLength && Math.abs(localForward) <= halfWidth) {
                this.game.damageEnemy(enemy, damage * (delta / 1000), 'phaseRipper');
                this.game.elementSystem.applyOnHit(enemy, { position: enemy.pos });
            }
        });

        // 保存渲染数据
        runtime.bladeLength = bladeLength;
        runtime.bladeWidth = bladeWidth;
        runtime.direction = sideDir;
        runtime.forward = forward;
        runtime.isOverdrive = isOverdrive;
    }

    // ==================== 时空折射镜 (Chrono Prism) ====================
    updateChronoPrism(module, delta) {
        const runtime = this.getRuntime(module);
        const segment = this.game.snake.body[module.slotIndex];
        if (!segment) return;

        const fieldWidth = module.getStat('fieldWidth') || 1.5;
        const fieldLength = module.getStat('fieldLength') || 1.2;
        const splitCount = module.getStat('splitCount') || 3;
        const speedMultiplier = module.getStat('speedMultiplier') || 1.3;
        const sizeMultiplier = module.getStat('sizeMultiplier') || 1.2;

        // 计算力场区域（菱形）
        const forward = this.getForwardDir(module);
        const perpendicular = new Vec2(-forward.y, forward.x).normalize();

        // 检测所有子弹是否进入力场
        this.projectiles.forEach((proj) => {
            if (!proj.active || proj.hasBeenPrismed) return;
            
            const toProj = proj.pos.sub(segment);
            const dist = toProj.length();
            const localX = toProj.x * forward.x + toProj.y * forward.y;
            const localY = toProj.x * perpendicular.x + toProj.y * perpendicular.y;

            // 检查是否在菱形范围内
            if (Math.abs(localX) <= fieldLength && Math.abs(localY) <= fieldWidth) {
                // 标记已处理，防止无限分裂
                proj.hasBeenPrismed = true;

                // 销毁原子弹
                proj.active = false;

                // 生成新子弹（分裂）
                const baseAngle = Math.atan2(proj.direction.y, proj.direction.x);
                const spreadAngle = Math.PI / 8; // 22.5度扇形

                for (let i = 0; i < splitCount; i++) {
                    const angle = baseAngle + (i - splitCount / 2) * spreadAngle / splitCount;
                    const newDir = new Vec2(Math.cos(angle), Math.sin(angle));
                    
                    const newProj = new Projectile({
                        position: proj.pos.copy(),
                        direction: newDir,
                        speed: proj.speed * speedMultiplier,
                        damage: proj.damage,
                        sourceModule: proj.sourceModule,
                        radius: proj.radius * sizeMultiplier,
                        color: proj.color,
                        pierce: proj.pierce,
                        maxLife: proj.maxLife,
                        homingForce: proj.homingForce,
                        target: proj.target,
                        renderShape: proj.renderShape
                    });

                    // 新子弹也应用元素效果
                    this.game.elementSystem.decorateProjectile(newProj);
                    this.projectiles.push(newProj);
    }
            }
        });
    }

    // ==================== 引力奇点 (Gravity Well) ====================
    updateGravityWell(module, delta) {
        const runtime = this.getRuntime(module);
        runtime.wells = runtime.wells || [];

        // 发射新黑洞球
        if (module.isReady()) {
            const segment = this.game.snake.body[module.slotIndex];
            if (segment) {
                const forward = this.getForwardDir(module);
                const travelDist = module.getStat('travelDistance') || 6;
                
                const well = {
                    pos: segment.copy(),
                    velocity: forward.scale(0.2),
                    travelDistance: 0,
                    maxTravelDistance: travelDist,
                    state: 'TRAVELING', // TRAVELING, ACTIVE, EXPLODING
                    pullRadius: module.getStat('pullRadius') || 5,
                    pullStrength: module.getStat('pullStrength') || 0.35,
                    duration: module.getStat('duration') || 2500,
                    timer: 0,
                    explosionDamage: module.getStat('explosionDamage') || 40,
                    explosionRadius: module.getStat('explosionRadius') || 2.5,
                    pullDamage: module.getStat('pullDamage') || 12,
                    damageTimer: 0,
                    damageTick: 200
                };

                runtime.wells.push(well);
                module.trigger();
            }
        }

        // 更新所有黑洞球
        runtime.wells.forEach((well) => {
            if (well.state === 'TRAVELING') {
                const moveDist = well.velocity.scale(delta / 1000);
                well.pos = well.pos.add(moveDist);
                well.travelDistance += moveDist.length();
                
                if (well.travelDistance >= well.maxTravelDistance) {
                    well.state = 'ACTIVE';
                    well.timer = well.duration;
                }
            } else if (well.state === 'ACTIVE') {
                well.timer -= delta;
                
                // 牵引敌人并减速
                const slowFactor = module.getStat('slowFactor') || 0.4;
                this.game.enemies.forEach((enemy) => {
                    if (!enemy.active) return;
                    const dist = enemy.pos.distanceTo(well.pos);
                    if (dist <= well.pullRadius && dist > 0.1) {
                        // 强力牵引
                        const dir = well.pos.sub(enemy.pos).normalize();
                        const pull = dir.scale((well.pullStrength || 0.35) * (delta / 1000));
                        enemy.pos = enemy.pos.add(pull);
                        
                        // 应用减速效果
                        if (enemy.applySlow) {
                            enemy.applySlow(slowFactor, 500);
                        }
                    }
                });

                // 周期性造成伤害
                well.damageTimer += delta;
                if (well.damageTimer >= well.damageTick) {
                    well.damageTimer = 0;
                    this.game.enemies.forEach((enemy) => {
                        if (!enemy.active) return;
                        if (enemy.pos.distanceTo(well.pos) <= well.pullRadius) {
                            this.game.damageEnemy(enemy, well.pullDamage, 'gravityWell');
                            this.game.elementSystem.applyOnHit(enemy, { position: enemy.pos });
                        }
                    });
                }

                if (well.timer <= 0) {
                    well.state = 'EXPLODING';
                }
            }
        });

        // 处理爆炸
        runtime.wells = runtime.wells.filter((well) => {
            if (well.state === 'EXPLODING') {
                this.game.createExplosion(
                    well.pos,
                    well.explosionRadius,
                    well.explosionDamage,
                    'gravityWell',
                    true,
                    true
                );
                return false;
            }
            return true;
        });

        // 同步到全局列表（用于渲染）- 重新收集所有模块的引力奇点
        this.gravityWells = [];
        const allModules = this.game.snake?.getModules() || [];
        allModules.forEach(m => {
            if (m && m.blueprint.behavior?.type === 'gravityWell') {
                const mRuntime = this.getRuntime(m);
                if (mRuntime.wells) {
                    mRuntime.wells.forEach(w => {
                        if (!this.gravityWells.includes(w)) {
                            this.gravityWells.push(w);
    }
                    });
                }
            }
        });
    }

    // ==================== 更新子弹 ====================
    updateProjectiles(delta) {
        const gridW = this.game.gridWidth;
        const gridH = this.game.gridHeight;
        
        this.projectiles.forEach((proj) => {
            proj.update(delta);
            
            // 边界检查
            if (proj.pos.x < 0 || proj.pos.x >= gridW || 
                proj.pos.y < 0 || proj.pos.y >= gridH) {
                // 榴弹落地爆炸
                if (proj.isGrenade && proj.explosionRadius > 0) {
                    this.explodeGrenade(proj);
                }
                proj.active = false;
                return;
            }

            // 榴弹落地检测（简化：检查是否超过初始Y坐标一定距离，或接近边界）
            if (proj.isGrenade && proj.hasGravity) {
                let shouldExplode = false;
                
                // 检查边界
                if (proj.pos.y >= gridH - 0.2 || proj.pos.y < 0.2 ||
                    proj.pos.x >= gridW - 0.2 || proj.pos.x < 0.2) {
                    shouldExplode = true;
                }
                
                // 检查是否落地（向下速度很大，且已飞行一定时间）
                if (!shouldExplode && proj.velocity && proj.life > 500) {
                    // Y方向速度向下且较大
                    if (proj.velocity.y > 0.3) {
                        // 检查是否低于初始高度（已落地）
                        if (proj.initialY !== null && proj.pos.y > proj.initialY + 2) {
                            shouldExplode = true;
                        }
                    }
                }
                
                if (shouldExplode) {
                    this.explodeGrenade(proj);
                    proj.active = false;
                    return;
                }
            }

            // 碰撞检测
            const hitRadius = (proj.radius ?? 4) / CONFIG.CELL_SIZE;
            this.game.enemies.forEach((enemy) => {
                if (!enemy.active) return;
                if (proj.pos.distanceTo(enemy.pos) < 0.3 + hitRadius) {
                    // 榴弹直接命中敌人也爆炸
                    if (proj.isGrenade) {
                        this.explodeGrenade(proj);
                        proj.active = false;
                        return;
                    }
                    
                    // 使用 DamagePacket（兼容模式）
                    const damagePacket = DamagePacket.fromProjectile(proj, proj.pos);
                    damagePacket.reason = proj.isGrenade ? 'grenade' : 'projectile';
                    
                    const damageResult = this.game.damageEnemy(enemy, damagePacket, damagePacket.reason);
                    
                    if (damageResult.hit) {
                        proj.pierce -= 1;
                        if (proj.pierce <= 0) {
                            proj.active = false;
                        }
                    }
                }
            });
        });

        this.projectiles = this.projectiles.filter((p) => p.active);
    }

    /**
     * 榴弹爆炸
     */
    explodeGrenade(grenade) {
        const radius = grenade.explosionRadius || 1.5;
        const damage = grenade.explosionDamage || grenade.damage * 2;
        
        // 创建爆炸
        this.game.createExplosion(
            grenade.pos,
            radius,
            damage,
            'grenade',
            true, // knockback
            true  // applyElements
        );
        
        // 对范围内的敌人造成伤害
            this.game.enemies.forEach((enemy) => {
                if (!enemy.active) return;
            const dist = enemy.pos.distanceTo(grenade.pos);
            if (dist <= radius) {
                // 使用 DamagePacket 传递火元素
                const damagePacket = new DamagePacket(
                    damage,
                    grenade.elements || {},
                    grenade.sourceModule,
                    grenade.pos
                );
                damagePacket.reason = 'grenade_explosion';
                this.game.damageEnemy(enemy, damagePacket);
                }
            });
        
        this.game.audio.playExplosion();
    }

    // ==================== 更新光束渲染 ====================
    updateBeams(delta) {
        // 光束由各模块的runtime管理，这里只做清理
        this.beams = [];
        
        const modules = this.game.snake?.getModules() || [];
        modules.forEach((module) => {
            if (!module) return;
            const runtime = this.getRuntime(module);
            
            // Railgun光束
            if (module.blueprint.behavior?.type === 'railgun' && runtime.beamEnd) {
                const elapsed = Date.now() - (runtime.beamStartTime || 0);
                if (elapsed < runtime.beamDuration) {
                    const segment = this.game.snake.body[module.slotIndex];
                    if (segment) {
                        this.beams.push({
                            start: segment.copy(),
                            end: runtime.beamEnd.copy(),
                            color: module.blueprint.color || '#ff6b6b',
                            width: module.getStat('beamWidth') || 0.15,
                            alpha: 1 - (elapsed / runtime.beamDuration)
                        });
                    }
                } else {
                    runtime.beamEnd = null;
                }
            }

        });
    }

    // ==================== 更新无人机 ====================
    updateDrones(delta) {
        // 收集所有活跃的无人机 - 已经在updateDroneHangar中同步到this.drones
        this.drones = this.drones.filter(d => d && d.active);
    }

    // ==================== 更新引力奇点 ====================
    updateGravityWells(delta) {
        // 收集所有引力奇点 - 已经在updateGravityWell中同步到this.gravityWells
        // 这里可以添加额外的更新逻辑（如果需要）
    }

    updateElectricNets(delta) {
        if (!this.electricNets.length) return;
        const now = Date.now();
        this.electricNets = this.electricNets.filter(
            (net) => now - (net.startTime || 0) < (net.duration || 0)
        );
    }

    // ==================== 辅助方法 ====================
    findNearestEnemy(fromPos, range = Infinity) {
        let nearest = null;
        let minDist = range;
        
        this.game.enemies.forEach((enemy) => {
            if (!enemy.active) return;
            const dist = fromPos.distanceTo(enemy.pos);
            if (dist < minDist) {
                minDist = dist;
                nearest = enemy;
            }
        });
        
        return nearest;
    }

    findHighestHpEnemy(fromPos, range = Infinity) {
        let highest = null;
        let maxHp = -1;
        
        this.game.enemies.forEach((enemy) => {
            if (!enemy.active) return;
            const dist = fromPos.distanceTo(enemy.pos);
            if (dist > range) return;
            if (enemy.hp > maxHp) {
                maxHp = enemy.hp;
                highest = enemy;
            }
        });
        
        return highest;
    }

    getRuntime(module) {
        if (!this.runtime.has(module)) {
            this.runtime.set(module, {});
        }
        return this.runtime.get(module);
    }

    getForwardDir(module) {
        const body = this.game.snake.body;
        const idx = module.slotIndex;
        const current = body[idx];
        const next = body[idx - 1] ?? body[idx + 1] ?? current.add(new Vec2(1, 0));
        return next.sub(current).normalize();
    }

    // ==================== 后视火炮 (Rearguard Cannon) ====================
    updateRearguardCannon(module, delta) {
        const runtime = this.getRuntime(module);
        const segment = this.game.snake.body[module.slotIndex];
        if (!segment) return;

        const fireRate = module.getStat('fireRate') || 1.5;
        const cooldown = 1000 / fireRate;
        runtime.fireTimer = (runtime.fireTimer || 0) - delta;

        if (runtime.fireTimer <= 0) {
            // 计算移动方向的反方向
            const body = this.game.snake.body;
            const idx = module.slotIndex;
            if (idx >= body.length - 1) return;
            
            const current = body[idx];
            const prev = body[idx + 1] || body[idx - 1];
            if (!prev) return;
            
            // 移动方向
            const moveDir = current.sub(prev).normalize();
            // 反方向（向后）
            const fireDir = moveDir.scale(-1);
            
            const damage = module.getStat('damage') || 10;
            const speed = module.getStat('bulletSpeed') || 12;

            const projectile = new Projectile({
                position: segment.copy(),
                direction: fireDir,
                speed: speed,
                damage: damage,
                sourceModule: module,
                radius: 4,
                color: module.blueprint.color || '#ff8c42',
                pierce: 1,
                maxLife: 2000
            });

            this.game.elementSystem.decorateProjectile(projectile);
            this.projectiles.push(projectile);
            
            runtime.fireTimer = cooldown;
            this.game.audio.playShoot('auto');
        }
    }

    // ==================== 双子侧炮 (Twin Side-Guns) ====================
    updateTwinSideGuns(module, delta) {
        if (!module.isReady()) return;
        
        const segment = this.game.snake.body[module.slotIndex];
        if (!segment) return;

        const body = this.game.snake.body;
        const idx = module.slotIndex;
        if (idx >= body.length - 1) return;

        const current = body[idx];
        const next = body[idx - 1] || body[idx + 1];
        if (!next) return;

        // 前进方向
        const forward = next.sub(current).normalize();
        // 左侧法线 (y, -x)
        const leftDir = new Vec2(forward.y, -forward.x).normalize();
        // 右侧法线 (-y, x)
        const rightDir = new Vec2(-forward.y, forward.x).normalize();

        const damage = module.getStat('damage') || 7;
        const speed = module.getStat('bulletSpeed') || 14;

        // 发射左侧子弹
        const leftProj = new Projectile({
            position: segment.copy(),
            direction: leftDir,
            speed: speed,
            damage: damage,
            sourceModule: module,
            radius: 3,
            color: module.blueprint.color || '#ff6b9d',
            pierce: 1,
            maxLife: 1500
        });

        // 发射右侧子弹
        const rightProj = new Projectile({
            position: segment.copy(),
            direction: rightDir,
            speed: speed,
            damage: damage,
            sourceModule: module,
            radius: 3,
            color: module.blueprint.color || '#ff6b9d',
            pierce: 1,
            maxLife: 1500
        });

        this.game.elementSystem.decorateProjectile(leftProj);
        this.game.elementSystem.decorateProjectile(rightProj);
        this.projectiles.push(leftProj);
        this.projectiles.push(rightProj);

        module.trigger();
        this.game.audio.playShoot('burst');
    }

    // ==================== 纳米维修站 (Nano-Repair Unit) ====================
    updateNanoRepair(module, delta) {
        const runtime = this.getRuntime(module);
        const baseInterval = module.getStat('healInterval') || 15000;
        
        // 计算叠加效果：统计所有维修站数量
        const modules = this.game.snake?.getModules() || [];
        const repairCount = modules.filter(m => 
            m && m.blueprint.behavior?.type === 'nanoRepair'
        ).length;
        
        const stackBonus = module.getStat('stackBonus') || 2000;
        const effectiveInterval = Math.max(1000, baseInterval - (repairCount - 1) * stackBonus);
        
        runtime.healTimer = (runtime.healTimer || 0) + delta;
        
        if (runtime.healTimer >= effectiveInterval) {
            const healAmount = module.getStat('healAmount') || 1;
            this.game.healSnake(healAmount);
            runtime.healTimer = 0;
        }
    }

    // ==================== 自动炮台 (Auto-Turret) ====================
    updateAutoTurret(module, delta) {
        const runtime = this.getRuntime(module);
        const segment = this.game.snake.body[module.slotIndex];
        if (!segment) return;

        const fireRate = module.getStat('fireRate') || 1.2;
        const cooldown = 1000 / fireRate;
        const range = module.getStat('range') || 8;
        const rotationSpeed = module.getStat('rotationSpeed') || 0.2;

        // 初始化运行时数据
        runtime.angle = runtime.angle || 0;
        runtime.targetAngle = runtime.targetAngle || 0;
        runtime.recoilOffset = runtime.recoilOffset || 0;
        runtime.fireTimer = (runtime.fireTimer || 0) - delta;

        // 查找最近敌人
        const target = this.findNearestEnemy(segment, range);

        if (target) {
            // 计算目标角度
            const toTarget = target.pos.sub(segment);
            runtime.targetAngle = Math.atan2(toTarget.y, toTarget.x);

            // 平滑旋转（lerp）
            const angleDiff = runtime.targetAngle - runtime.angle;
            // 归一化角度差
            let normalizedDiff = angleDiff;
            while (normalizedDiff > Math.PI) normalizedDiff -= Math.PI * 2;
            while (normalizedDiff < -Math.PI) normalizedDiff += Math.PI * 2;
            
            runtime.angle += normalizedDiff * rotationSpeed * (delta / 16.67);

            // 检查是否可以射击（角度对准且冷却完成）
            if (runtime.fireTimer <= 0 && Math.abs(normalizedDiff) < 0.15) {
                this.fireAutoTurret(module, segment, runtime.angle);
                runtime.fireTimer = cooldown;
                runtime.recoilOffset = 5; // 后坐力
            }
        }

        // 后坐力复位
        if (runtime.recoilOffset > 0) {
            runtime.recoilOffset = Math.max(0, runtime.recoilOffset - delta * 0.01);
        }
    }

    fireAutoTurret(module, origin, angle) {
        const elementStacks = this.game.elementSystem?.stacks || {};
        const hasFire = elementStacks.FIRE > 0;
        const hasElec = elementStacks.ELEC > 0;
        
        const baseDamage = module.getStat('damage') || 10;
        const baseSpeed = module.getStat('bulletSpeed') || 16;
        const dir = new Vec2(Math.cos(angle), Math.sin(angle));
        
        // ========== 元素融合：自动炮台 + FIRE = 榴弹炮 ==========
        if (hasFire && !hasElec) {
            this.fireGrenadeLauncher(module, origin, dir, baseDamage, baseSpeed);
            return;
        }
        
        // ========== 元素融合：自动炮台 + ELEC = 电磁枪 ==========
        if (hasElec && !hasFire) {
            this.fireElectroGun(module, origin, dir, baseDamage, baseSpeed);
            return;
        }
        
        // ========== 默认：普通自动炮台 ==========
        const projectile = new Projectile({
            position: origin.copy(),
            direction: dir,
            speed: baseSpeed,
            damage: baseDamage,
            sourceModule: module,
            radius: 3,
            color: module.blueprint.color || '#ff8c42',
            pierce: 1,
            maxLife: 2000
        });

        this.game.elementSystem.decorateProjectile(projectile);
        this.projectiles.push(projectile);
        this.game.audio.playShoot('auto');
    }
    
    /**
     * 榴弹炮模式（自动炮台 + FIRE）
     * - 射速变慢
     * - 抛物线轨迹
     * - 落地爆炸AOE
     */
    fireGrenadeLauncher(module, origin, dir, baseDamage, baseSpeed) {
        // 榴弹属性
        const grenade = new Projectile({
            position: origin.copy(),
            direction: dir,
            speed: baseSpeed * 0.6, // 速度减慢
            damage: baseDamage * 1.5, // 伤害提升
            sourceModule: module,
            radius: 4,
            color: '#FF4400', // 火红色
            pierce: 1,
            maxLife: 3000,
            renderShape: 'grenade'
        });
        
        // 添加重力效果（抛物线）
        grenade.gravity = 0.15; // 重力加速度（格子/秒²）
        grenade.velocity = dir.scale(grenade.speed / 1000); // 转换为格子/毫秒
        grenade.hasGravity = true;
        grenade.initialY = origin.y; // 记录初始Y坐标
        
        // 标记为榴弹（落地会爆炸）
        grenade.isGrenade = true;
        grenade.explosionRadius = 1.5;
        grenade.explosionDamage = baseDamage * 2;
        
        // 应用火元素
        grenade.elements = { fire: this.game.elementSystem.stacks.FIRE || 1 };
        
        this.projectiles.push(grenade);
        this.game.audio.playShoot('missile');
    }
    
    /**
     * 电磁枪模式（自动炮台 + ELEC）
     * - 子弹极快
     * - 击穿第一个敌人
     * - 造成麻痹
     */
    fireElectroGun(module, origin, dir, baseDamage, baseSpeed) {
        const projectile = new Projectile({
            position: origin.copy(),
            direction: dir,
            speed: baseSpeed * 2.5, // 速度大幅提升
            damage: baseDamage * 0.8, // 伤害略降
            sourceModule: module,
            radius: 2,
            color: '#FFD700', // 金黄色
            pierce: 2, // 穿透第一个敌人
            maxLife: 1500,
            renderShape: 'lightning'
        });
        
        // 应用电元素
        projectile.elements = { elec: this.game.elementSystem.stacks.ELEC || 1 };
        
        this.projectiles.push(projectile);
        this.game.audio.playShoot('sniper');
    }

    // ==================== 逻辑环发生器 (Orbit Gen) ====================
    updateOrbitGen(module, delta) {
        const runtime = this.getRuntime(module);
        const segment = this.game.snake.body[module.slotIndex];
        if (!segment) return;

        const orbCount = module.getStat('orbCount') || 2;
        const orbitRadius = module.getStat('orbitRadius') || 1.6;
        const orbitSpeed = module.getStat('orbitSpeed') || 0.05;
        const damage = module.getStat('damage') || 12;

        // 初始化轨道数据
        if (!runtime.orbitAngle) runtime.orbitAngle = 0;
        if (!runtime.orbs) {
            runtime.orbs = [];
            for (let i = 0; i < orbCount; i++) {
                runtime.orbs.push({
                    angle: (Math.PI * 2 * i) / orbCount,
                    phase: i
                });
            }
        }

        // 更新旋转角度
        runtime.orbitAngle += orbitSpeed * (delta / 16.67);

        // 计算每个轨道球的位置并检测碰撞
        runtime.orbs.forEach((orb) => {
            const currentAngle = runtime.orbitAngle + orb.angle;
            const orbPos = new Vec2(
                segment.x + Math.cos(currentAngle) * orbitRadius,
                segment.y + Math.sin(currentAngle) * orbitRadius
            );

            // 碰撞检测
            this.game.enemies.forEach((enemy) => {
                if (!enemy.active) return;
                const dist = enemy.pos.distanceTo(orbPos);
                if (dist <= 0.4) {
                    this.game.damageEnemy(enemy, damage, 'orbit');
                    this.game.elementSystem.applyOnHit(enemy, { position: enemy.pos });
                }
            });
        });
    }

    consumeShield() {
        // 旧护盾系统已移除，保留接口兼容性
        return false;
    }
}
