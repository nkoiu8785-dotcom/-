/**
 * 该文件集中描述游戏中所有“静态”蓝图数据：
 * - 模块化蛇身的模块类型与模板
 * - 敌人原型与 AI 配置
 * - 食物/资源与升级物品
 * - 元素附魔与标签共鸣
 * 
 * 这些数据会被运行时代码引用，用于生成实际的实体或 UI 选项。
 */

// -----------------------------
// 模块系统相关定义
// -----------------------------

export const MODULE_SLOT_TYPE = {
    CORE: 'CORE', // 蛇头专属
    BODY: 'BODY' // 蛇身通用插槽
};

export const MODULE_CATEGORY = {
    ATTACK: 'ATTACK',
    SUPPORT: 'SUPPORT',
    CORE_SKILL: 'CORE_SKILL'
};

export const MODULE_TAG = {
    FIRE: 'FIRE',
    ICE: 'ICE',
    POISON: 'POISON',
    ELEC: 'ELEC',
    AOE: 'AOE',
    BEAM: 'BEAM',
    PROJECTILE: 'PROJECTILE',
    SHIELD: 'SHIELD',
    AURA: 'AURA',
    DASH: 'DASH',
    UTILITY: 'UTILITY'
};

/**
 * 模块蓝图用于驱动升级界面与战斗行为。
 * - id: 唯一字段
 * - slot: 可安装的插槽类型
 * - stats: 数值基线，用于后续升级公式
 * - behavior: 描述 update/render 所需的行为关键字，供系统匹配对应脚本
 */
export const MODULE_BLUEPRINTS = [
    {
        id: 'railgun',
        name: '重型狙击模块',
        rarity: 'EPIC',
        category: MODULE_CATEGORY.ATTACK,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#ff6b6b',
        tags: [MODULE_TAG.BEAM, MODULE_TAG.PROJECTILE],
        description: '充能后发射贯穿全屏的高能光束，必定命中，巨额伤害。',
        stats: { 
            chargeTime: 1500,      // 充能时间（毫秒）
            cooldown: 5000,        // 冷却时间（毫秒）
            damage: 120,           // 伤害
            beamWidth: 0.15,       // 光束宽度（格）
            range: Infinity        // 射程（无限）
        },
        behavior: { type: 'railgun' },
        visual: {
            archetype: 'segment_railgun',
            baseColor: '#1a1a1a',
            energyColor: '#ff6b6b',
            glowIntensity: 0.8
        }
    },
    {
        id: 'drone_hangar',
        name: '蜂巢拦截机',
        rarity: 'RARE',
        category: MODULE_CATEGORY.ATTACK,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#4ecdc4',
        tags: [MODULE_TAG.UTILITY, MODULE_TAG.AOE],
        description: '维护2-4架无人机，自动拦截范围内敌人。',
        stats: {
            droneCount: 3,         // 最大无人机数量
            spawnTime: 4000,       // 无人机生成时间（毫秒）
            alertRange: 8,         // 警戒范围
            droneDamage: 15,       // 无人机伤害
            droneHealth: 100       // 无人机生命值
        },
        behavior: { type: 'droneHangar' },
        visual: {
            archetype: 'segment_hangar',
            baseColor: '#0a1520',
            energyColor: '#4ecdc4',
            hangarCount: 2
        }
    },
    {
        id: 'phase_ripper',
        name: '相位撕裂者',
        rarity: 'EPIC',
        category: MODULE_CATEGORY.ATTACK,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#95e1d3',
        tags: [MODULE_TAG.AOE, MODULE_TAG.BEAM],
        description: '身体两侧产生能量刀刃，触碰敌人造成持续切割伤害。急转弯时刀刃暴涨3倍。',
        stats: {
            baseLength: 3.5,       // 基础刀刃长度（格，加长）
            baseWidth: 0.4,        // 基础刀刃宽度
            damage: 8,             // 每帧伤害
            overdriveMultiplier: 3, // 过载倍数
            turnThreshold: 0.15    // 急转弯判定阈值（角速度）
        },
        behavior: { type: 'phaseRipper' },
        visual: {
            archetype: 'segment_phase_ripper',
            baseColor: '#0f1a20',
            bladeColor: '#95e1d3',
            energyFlow: true
        }
    },
    {
        id: 'chrono_prism',
        name: '时空折射镜',
        rarity: 'EPIC',
        category: MODULE_CATEGORY.SUPPORT,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#aa96da',
        tags: [MODULE_TAG.UTILITY],
        description: '展开菱形力场，友方子弹穿过时发生裂变（1变3）或加速。',
        stats: {
            fieldWidth: 1.5,       // 力场宽度（格）
            fieldLength: 1.2,      // 力场长度
            splitCount: 3,         // 裂变数量
            speedMultiplier: 1.3,  // 速度加成
            sizeMultiplier: 1.2    // 大小加成
        },
        behavior: { type: 'chronoPrism' },
        visual: {
            archetype: 'segment_prism',
            baseColor: '#1a0f2a',
            prismColor: '#aa96da',
            fieldVisible: true
        }
    },
    {
        id: 'gravity_well',
        name: '引力奇点',
        rarity: 'RARE',
        category: MODULE_CATEGORY.SUPPORT,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#fcbad3',
        tags: [MODULE_TAG.AOE, MODULE_TAG.UTILITY],
        description: '发射黑洞球，停滞后牵引并减速周围敌人，结束后爆炸。',
        stats: {
            cooldown: 3500,        // 冷却时间（毫秒，缩短）
            travelDistance: 6,     // 飞行距离（格）
            pullRadius: 5,         // 牵引范围
            pullStrength: 0.35,    // 牵引强度（大幅增强）
            slowFactor: 0.4,       // 减速系数（60%减速）
            duration: 2500,        // 持续时间（毫秒，缩短）
            explosionDamage: 40,   // 爆炸伤害
            explosionRadius: 2.5,  // 爆炸范围
            pullDamage: 12         // 活动状态伤害
        },
        behavior: { type: 'gravityWell' },
        visual: {
            archetype: 'segment_gravity_well',
            baseColor: '#1a0f1a',
            energyColor: '#fcbad3'
        }
    },
    {
        id: 'rearguard_cannon',
        name: '后视火炮',
        rarity: 'COMMON',
        category: MODULE_CATEGORY.ATTACK,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#ff8c42',
        tags: [MODULE_TAG.PROJECTILE],
        description: '向蛇身移动的反方向发射子弹，填补逃跑时的火力空白。',
        stats: {
            fireRate: 1.5,          // 射速（发/秒）
            damage: 10,             // 伤害
            range: 5,               // 射程（格）
            bulletSpeed: 12         // 子弹速度
        },
        behavior: { type: 'rearguardCannon' },
        visual: {
            archetype: 'segment_cannon',
            baseColor: '#1a1510',
            cannonColor: '#ff8c42',
            barrelCount: 1
        }
    },
    {
        id: 'twin_side_guns',
        name: '双子侧炮',
        rarity: 'UNCOMMON',
        category: MODULE_CATEGORY.ATTACK,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#ff6b9d',
        tags: [MODULE_TAG.PROJECTILE, MODULE_TAG.AOE],
        description: '同时向左右两侧发射子弹，覆盖两侧火力。',
        stats: {
            cooldown: 1200,         // 冷却时间（毫秒）
            damage: 7,              // 每发伤害
            bulletSpeed: 14         // 子弹速度
        },
        behavior: { type: 'twinSideGuns' },
        visual: {
            archetype: 'segment_twin_guns',
            baseColor: '#1a0f15',
            gunColor: '#ff6b9d',
            barrelCount: 2
        }
    },
    {
        id: 'nano_repair',
        name: '纳米维修站',
        rarity: 'UNCOMMON',
        category: MODULE_CATEGORY.SUPPORT,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#4cffa3',
        tags: [MODULE_TAG.UTILITY],
        description: '每15秒自动回复1点HP，每多装一个间隔缩短2秒。',
        stats: {
            healInterval: 15000,    // 回复间隔（毫秒）
            healAmount: 1,          // 回复量
            stackBonus: 2000        // 每叠加一个缩短的时间
        },
        behavior: { type: 'nanoRepair' },
        visual: {
            archetype: 'segment_repair',
            baseColor: '#0a1a10',
            repairColor: '#4cffa3',
            pulseEffect: true
        }
    },
    {
        id: 'radar_dish',
        name: '广域雷达',
        rarity: 'RARE',
        category: MODULE_CATEGORY.SUPPORT,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#6ee2ff',
        tags: [MODULE_TAG.UTILITY],
        description: '全局增益：全体攻击模块暴击率+5%，暴击伤害+20%。',
        stats: {
            critRateBonus: 0.05,    // 暴击率加成
            critDamageBonus: 0.20   // 暴击伤害加成
        },
        behavior: { type: 'radarDish' },
        visual: {
            archetype: 'segment_radar',
            baseColor: '#0a1520',
            radarColor: '#6ee2ff',
            dishVisible: true
        }
    },
    {
        id: 'auto_turret',
        name: '自动炮台',
        rarity: 'COMMON',
        category: MODULE_CATEGORY.ATTACK,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#ff8c42',
        tags: [MODULE_TAG.PROJECTILE],
        description: '双轴旋转炮塔，自动瞄准最近敌人并发射弹丸，带后坐力动画。',
        stats: {
            fireRate: 1.2,          // 射速（发/秒）
            damage: 10,             // 伤害
            range: 8,               // 索敌范围（格）
            bulletSpeed: 16,        // 子弹速度
            rotationSpeed: 0.2      // 旋转速度（lerp系数）
        },
        behavior: { type: 'autoTurret' },
        visual: {
            archetype: 'segment_turret',
            baseColor: '#1a1a1a',
            turretColor: '#ff8c42',
            barrelCount: 2
        }
    },
    {
        id: 'orbit_gen',
        name: '逻辑环发生器',
        rarity: 'COMMON',
        category: MODULE_CATEGORY.SUPPORT,
        slot: MODULE_SLOT_TYPE.BODY,
        color: '#00f3ff',
        tags: [MODULE_TAG.AURA],
        description: '生成围绕该节旋转的能量球，可阻挡或消灭撞上的敌人。',
        stats: {
            orbCount: 2,            // 能量球数量
            damage: 12,             // 伤害
            orbitRadius: 1.6,       // 环绕半径（格）
            orbitSpeed: 0.05        // 旋转速度
        },
        behavior: { type: 'orbitGen' },
        visual: {
            archetype: 'segment_orbit',
            baseColor: '#051020',
            orbitColor: '#00f3ff',
            coreVisible: true,
            ringCount: 2
        }
    }
];

// -----------------------------
// 元素附魔与共鸣
// -----------------------------

export const ELEMENT_ENCHANTS = [
    {
        id: 'fire_exe',
        tag: MODULE_TAG.FIRE,
        name: '高爆编译',
        effect: '所有攻击附带爆炸 AOE。'
    },
    {
        id: 'ice_exe',
        tag: MODULE_TAG.ICE,
        name: '低温节流',
        effect: '命中后冻结敌人，减速 80%。'
    },
    {
        id: 'poison_exe',
        tag: MODULE_TAG.POISON,
        name: '病毒注入',
        effect: '造成持续伤害，死亡可传染。'
    },
    {
        id: 'elec_exe',
        tag: MODULE_TAG.ELEC,
        name: '高压短路',
        effect: '触发连锁闪电，横扫密集敌群。'
    }
];

/**
 * Resonance 规则用于检测某些标签组合触发的全局增益。
 * condition 函数会在运行时传入玩家当前模块数组以判断是否满足。
 */
export const RESONANCE_RULES = [
    {
        id: 'frostfire',
        name: '霜火协议',
        description: '爆炸会冻结敌人，被冻结目标必定暴击。',
        condition: (modules) =>
            modules.some((m) => m.tags?.includes(MODULE_TAG.FIRE)) &&
            modules.some((m) => m.tags?.includes(MODULE_TAG.ICE)),
        effects: [
            { type: 'explosionApplyFreeze', value: true },
            { type: 'freezeCrit', value: 1 }
        ]
    },
    {
        id: 'overclock',
        name: '超载运作',
        description: '3 个相邻攻击模块：射速 +50%，移动 -10%。',
        condition: (modules) =>
            modules.some((_, idx) => {
                const slice = modules.slice(idx, idx + 3);
                return (
                    slice.length === 3 &&
                    slice.every((m) => m.category === MODULE_CATEGORY.ATTACK)
                );
            }),
        effects: [
            { type: 'attackFireRateMul', value: 1.5 },
            { type: 'moveSpeedMul', value: 0.9 }
        ]
    },
    {
        id: 'absolute_defense',
        name: '绝对防御',
        description: '3 个护盾模块：获得推开小型敌人的力场。',
        condition: (modules) =>
            modules.filter((m) => m.tags?.includes(MODULE_TAG.SHIELD)).length >= 3,
        effects: [{ type: 'permanentForceField', value: true }]
    }
];

// -----------------------------
// 敌人原型
// -----------------------------

export const ENEMY_ARCHETYPES = [
    {
        id: 'bug',
        name: 'BUG',
        color: '#FF0055',
        behavior: 'randomWalk',
        moveInterval: 400,
        baseHp: 1,
        description: '随机游走封路，数量众多，容易让玩家误撞。',
        score: 20,
        xp: 10,
        lore: '被遗弃的调试指针，成簇游荡在缓存角落，喜欢拥堵走廊。',
        style: {
            type: 'swarm',
            primary: '#FF0055',
            secondary: '#ff5ea0',
            jitter: true // 抖动效果
        }
    },
    {
        id: 'trojan',
        name: 'TROJAN',
        color: '#9D00FF',
        behavior: 'manhattanChase',
        moveInterval: 250,
        baseHp: 3,
        description: '持续向蛇头逼近，提供压迫感，必须优先击杀。',
        score: 35,
        xp: 20,
        lore: '伪装成系统补丁的幽灵包，嗅到核心即不死不休。',
        style: {
            type: 'diamond',
            primary: '#9D00FF',
            secondary: '#b36bff',
            pulse: true // 呼吸灯效果
        }
    },
    {
        id: 'worm',
        name: 'WORM',
        color: '#FFAA00',
        behavior: 'billiardBounce',
        moveInterval: 100,
        baseHp: 2,
        description: '高速沿直线冲刺并反弹，类似失控台球。',
        score: 45,
        xp: 25,
        lore: '驻扎在总线中的缓存虫，沿导线直冲直撞，直至烧毁为止。',
        style: {
            type: 'needle',
            primary: '#FFAA00',
            secondary: '#ff8c42',
            trail: true // 残影效果
        }
    },
    {
        id: 'firewall',
        name: 'FIREWALL',
        color: '#0055FF',
        behavior: 'areaLockdown',
        moveInterval: 800,
        baseHp: 15,
        description: '厚重且缓慢，试图物理挤压流氓进程的生存空间。',
        score: 80,
        xp: 40,
        lore: '系统底层的防御矩阵，厚重且缓慢，试图物理挤压流氓进程的生存空间。',
        style: {
            type: 'hexagon',
            primary: '#0055FF',
            secondary: '#ffffff',
            shield: true // 护盾效果
        }
    },
    {
        id: 'logic_bomb',
        name: 'LOGIC_BOMB',
        color: '#FFFF00',
        behavior: 'stationary',
        moveInterval: 0,
        baseHp: 1,
        description: '倒计时中的错误堆栈，一旦触碰或被毁就会引发内存溢出。',
        score: 30,
        xp: 15,
        lore: '倒计时中的错误堆栈，一旦触碰或被毁就会引发内存溢出。',
        style: {
            type: 'pulse',
            primary: '#FFFF00',
            secondary: '#ffffff',
            warning: true // 警告闪烁
        }
    },
    // BOSS 核心：THE OVERSEER
    {
        id: 'overseer_core',
        name: 'THE OVERSEER',
        color: '#ff1744',
        behavior: 'stationary',
        moveInterval: 0,
        baseHp: 500,
        description: '旧时代主机遗留的最高权限安全协议，是战场本身的意志。',
        score: 0,
        xp: 0,
        style: {
            type: 'boss_core',
            primary: '#ff1744',
            secondary: '#ff8a80'
        }
    },
    // BOSS 护盾节点
    {
        id: 'overseer_node',
        name: 'COOLING NODE',
        color: '#ff8a80',
        behavior: 'stationary',
        moveInterval: 0,
        baseHp: 35,
        description: '监视者的散热护盾节点，摧毁它们才能让核心暴露。',
        score: 0,
        xp: 0,
        style: {
            type: 'boss_node',
            primary: '#ff8a80',
            secondary: '#ffffff'
        }
    }
];

// -----------------------------
// 食物与掉落
// -----------------------------

export const FOOD_ITEMS = [
    {
        id: 'data_fragment',
        name: '数据块',
        score: 10,
        xp: 10,
        color: '#00ff95',
        effect: '基础补给',
        lore: '来自档案馆的记忆晶粒，能修补进程缺口。',
        style: { type: 'hex', primary: '#00ff95', secondary: '#a0ffd9' }
    },
    {
        id: 'quantum_banana',
        name: '量子香蕉',
        score: 20,
        xp: 15,
        color: '#ffe066',
        effect: '在蛇尾留下香蕉皮陷阱，敌人踩中即删除。',
        lore: '物理层恶作剧程序，踩到者会被写入幽默日志。',
        style: { type: 'banana', primary: '#ffe066', secondary: '#ff9f1c' }
    },
    {
        id: 'loot_box',
        name: '补给箱',
        score: 0,
        xp: 0,
        color: '#66a3ff',
        effect: '触发“三选一”升级界面。',
        lore: '旧战场掉落的武器缓存，内置随机草图协议。',
        style: { type: 'cube', primary: '#66a3ff', secondary: '#a7c7ff' }
    },
    {
        id: 'element_pyro',
        name: '烈焰协议包',
        score: 0,
        xp: 0,
        color: '#ff6b6b',
        effect: '获得一层火元素协议，所有攻击附带爆炸。',
        lore: '灼热脚本，一旦装载即让所有火力附带高温爆破。',
        style: { type: 'orb', primary: '#ff6b6b', secondary: '#ffd166' },
        element: 'FIRE'
    },
    {
        id: 'element_cryo',
        name: '极寒协议包',
        score: 0,
        xp: 0,
        color: '#80f1ff',
        effect: '获得一层冰元素协议，攻击附带冻结。',
        lore: '冻结总线的低温补丁，让敌人像芯片一样降频。',
        style: { type: 'orb', primary: '#80f1ff', secondary: '#e0f7ff' },
        element: 'ICE'
    },
    {
        id: 'element_toxic',
        name: '腐蚀协议包',
        score: 0,
        xp: 0,
        color: '#a8ff60',
        effect: '获得一层毒元素协议，造成持续腐蚀。',
        lore: '来自失控病毒库的“绿色补丁”，专治拥挤敌群。',
        style: { type: 'orb', primary: '#a8ff60', secondary: '#faffd8' },
        element: 'POISON'
    },
    {
        id: 'element_volt',
        name: '超导协议包',
        score: 0,
        xp: 0,
        color: '#c3a9ff',
        effect: '获得一层电元素协议，攻击触发连锁闪电。',
        lore: '高压短路数据，令所有弹道带上闪电尾迹。',
        style: { type: 'orb', primary: '#c3a9ff', secondary: '#f6edff' },
        element: 'ELEC'
    },
    {
        id: 'element_void',
        name: '虚空协议包',
        score: 0,
        xp: 0,
        color: '#8f6bff',
        effect: '获得一层虚空协议，偶发引力奇点。',
        lore: '来自底层的引力脚本，能短暂撕裂小范围空间。',
        style: { type: 'orb', primary: '#8f6bff', secondary: '#dcb6ff' },
        element: 'VOID'
    },
    {
        id: 'element_glitch',
        name: '故障协议包',
        score: 0,
        xp: 0,
        color: '#ff9de1',
        effect: '获得一层故障协议，攻击使敌人叛变或被删除。',
        lore: '极不稳定的黑客脚本，偶尔会直接删除敌人的存在。',
        style: { type: 'orb', primary: '#ff9de1', secondary: '#ffe0f5' },
        element: 'GLITCH'
    }
];

export const BASE_DROP_TABLE = {
    enemyDropRate: 0.15,
    loot: ['loot_box'],
    foodPool: [
        'data_fragment',
        'quantum_banana',
        'element_pyro',
        'element_cryo',
        'element_toxic',
        'element_volt',
        'element_void',
        'element_glitch'
    ]
};

