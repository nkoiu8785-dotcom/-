/**
 * DraftUI 负责渲染一个简单的模块选择界面。
 * show(options, onSelect) 会展示卡片；点击卡片后调用回调并自动隐藏。
 */
export class DraftUI {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.onSelect = null;
        if (!this.container) {
            console.warn('Draft UI container not found');
        }
    }

    show(options, onSelect) {
        if (!this.container) return;
        this.onSelect = onSelect;
        this.container.innerHTML = '';
        options.forEach((option) => {
            const card = document.createElement('button');
            card.className = 'draft-card';
            card.style.borderColor = option.color;
            const statsHtml = this.renderStats(option.stats);
            card.innerHTML = `
                <div class="draft-card__badge">${option.rarity ?? 'COMMON'}</div>
                <h3>${option.name}</h3>
                <p>${option.description}</p>
                <div class="draft-card__stats">${statsHtml}</div>
                <small>${option.tags?.join(' / ') ?? ''}</small>
            `;
            card.addEventListener('click', () =>
                this.handleSelect(option.id)
            );
            this.container.appendChild(card);
        });
        this.container.classList.add('visible');
    }

    hide() {
        if (!this.container) return;
        this.container.classList.remove('visible');
        this.container.innerHTML = '';
        this.onSelect = null;
    }

    renderStats(stats) {
        if (!stats) return '';
        return Object.entries(stats)
            .map(([key, value]) => `<span>${key}: ${value}</span>`)
            .join('<br>');
    }

    handleSelect(id) {
        if (typeof this.onSelect === 'function') {
            this.onSelect(id);
        }
        this.hide();
    }
}

