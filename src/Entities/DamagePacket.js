/**
 * DamagePacket - 伤害包系统
 * 统一封装伤害数据，支持元素属性和模块来源追踪
 */
export class DamagePacket {
    constructor(amount, elements = {}, sourceModule = null, sourcePos = null) {
        this.amount = amount;                    // 基础伤害值
        this.elements = elements;                // 元素标记对象 { FIRE: 1, ICE: 1, ... } 或元素数组
        this.sourceModule = sourceModule;        // 来源模块
        this.sourcePos = sourcePos;              // 伤害来源位置（用于击退等）
        this.reason = 'generic';                 // 伤害原因
    }

    /**
     * 从 Projectile 创建 DamagePacket
     */
    static fromProjectile(projectile, sourcePos = null) {
        const elements = {};
        if (projectile.elements) {
            // 转换元素格式：从 { fire: 1, ice: 1 } 到 { FIRE: 1, ICE: 1 }
            Object.keys(projectile.elements).forEach(key => {
                const upperKey = key.toUpperCase();
                elements[upperKey] = projectile.elements[key];
            });
        }
        
        return new DamagePacket(
            projectile.damage || 0,
            elements,
            projectile.sourceModule,
            sourcePos || projectile.pos
        );
    }

    /**
     * 从简单数值创建（向后兼容）
     */
    static fromAmount(amount, reason = 'generic') {
        const packet = new DamagePacket(amount);
        packet.reason = reason;
        return packet;
    }

    /**
     * 检查是否包含某个元素
     */
    hasElement(elementId) {
        return this.elements[elementId] > 0;
    }

    /**
     * 获取元素列表（数组形式）
     */
    getElementList() {
        return Object.keys(this.elements).filter(key => this.elements[key] > 0);
    }
}

