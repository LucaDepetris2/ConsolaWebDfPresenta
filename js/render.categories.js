// js/render.categories.js
import { modulesData } from './data.js';
import { currentModule, setDraggedItem } from './state.js';
import { openFilterModal } from './modal.js';

/**
 * Representación "D": catálogo compacto con chips + popover.
 * - En "global" se mantiene el árbol original (abre expandido).
 * - En módulos (ventas/compras/tesorería) se muestran CHIPS por categoría.
 *   Al click, se abre un POPOVER con las opciones finales en 2–3 columnas.
 */
export function renderCategories() {
    const container = document.getElementById('categories-list');
    container.innerHTML = '';

    // === Modo GLOBAL: se conserva el árbol como lo tenías, expandido por defecto
    if (currentModule === 'global') {
        Object.keys(modulesData).forEach(modKey => {
            const root = {
                id: `root-${modKey}`,
                name: modulesData[modKey].name,
                children: modulesData[modKey].categories
            };
            const el = createCategoryElement(root, modKey);
            container.appendChild(el);
            el.classList.add('open');
            const tog = el.querySelector('.toggle-icon');
            if (tog) tog.textContent = '▾';
        });
        return;
    }

    // === Modo MÓDULO: chips + popover (no empuja el layout)
    const mod = modulesData[currentModule];
    if (!mod) return;

    // barra de chips
    const chipsBar = document.createElement('div');
    chipsBar.className = 'category-chips';
    container.appendChild(chipsBar);

    mod.categories.forEach(cat => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'category-chip';
        chip.textContent = cat.name;
        chip.addEventListener('click', (e) => {
            e.stopPropagation();
            openCategoryPopover({ anchor: chip, node: cat, originModule: currentModule });
        });
        chipsBar.appendChild(chip);
    });

    // hint opcional
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = 'Tip: clic en una categoría para ver sus listados en un panel emergente.';
    container.appendChild(hint);
}

/** ===== Helpers: popover anclado a la chip ===== */
function openCategoryPopover({ anchor, node, originModule }) {
    closeAllCategoryPopovers();

    const pop = document.createElement('div');
    pop.className = 'cat-popover';

    // Construir grilla con TODAS las opciones finales (aplana subniveles)
    const grid = document.createElement('div');
    grid.className = 'pop-grid';

    collectFinalOptions(node).forEach(finalNode => {
        const el = createFinalOption(finalNode, originModule);
        grid.appendChild(el);
    });

    // Fallback: si no hubiese finales directos, mostramos hijos tal cual
    if (!grid.childElementCount && Array.isArray(node.children)) {
        node.children.forEach(ch => {
            const el = (ch.type === 'final')
                ? createFinalOption(ch, originModule)
                : createCategoryElement(ch, originModule);
            if (ch.type !== 'final') el.classList.add('subcategory-item');
            grid.appendChild(el);
        });
    }

    pop.appendChild(grid);
    document.body.appendChild(pop); // overlay para no empujar layout

    // Posicionar junto a la chip con “flip” si no entra hacia abajo
    positionPopover(pop, anchor);

    // Cerrar por click afuera / Esc
    const onClose = (ev) => {
        if (ev.type === 'keydown' && ev.key !== 'Escape') return;
        if (ev.type === 'click' && (pop.contains(ev.target) || anchor.contains(ev.target))) return;
        pop.remove();
        document.removeEventListener('click', onClose, true);
        document.removeEventListener('keydown', onClose, true);
    };
    document.addEventListener('click', onClose, true);
    document.addEventListener('keydown', onClose, true);
}

function closeAllCategoryPopovers() {
    document.querySelectorAll('.cat-popover').forEach(n => n.remove());
}

function positionPopover(pop, anchor) {
    const r = anchor.getBoundingClientRect();
    const margin = 8;
    const vw = window.innerWidth, vh = window.innerHeight;

    // Horizontal (alineado a la chip, con tope al viewport)
    const left = Math.min(
        r.left + window.scrollX,
        window.scrollX + vw - pop.offsetWidth - margin
    );
    pop.style.left = left + 'px';

    // Vertical: abajo por defecto
    let top = r.bottom + window.scrollY + margin;
    pop.style.top = top + 'px';

    const fitsDown = (r.bottom + pop.offsetHeight + margin) <= vh;
    const fitsUp = (r.top - pop.offsetHeight - margin) >= 0;

    if (!fitsDown && fitsUp) {
        pop.classList.add('open-up');
        top = r.top + window.scrollY - pop.offsetHeight - margin;
        pop.style.top = Math.max(window.scrollY + margin, top) + 'px';
    }
}

/** aplanar subniveles y devolver solo nodos type='final' */
function collectFinalOptions(node) {
    const out = [];
    (function walk(n) {
        if (!n) return;
        if (n.type === 'final') { out.push(n); return; }
        if (Array.isArray(n.children)) n.children.forEach(walk);
    })(node);
    return out;
}

/** ===== Construcción de elementos ===== */
function createFinalOption(node, originModule) {
    const optEl = document.createElement('div');
    optEl.className = 'final-option';
    optEl.textContent = node.name;
    optEl.draggable = true;
    optEl.dataset.id = node.id;
    optEl.dataset.module = originModule; // necesario para el menú contextual

    optEl.addEventListener('click', () => openFilterModal(node.name));
    optEl.addEventListener('dragstart', (e) => {
        const payload = { type: 'option', id: node.id, module: originModule };
        setDraggedItem(payload);
        e.dataTransfer.setData('text/plain', JSON.stringify(payload));
        e.dataTransfer.effectAllowed = 'copy';
        optEl.classList.add('dragging');
    });
    optEl.addEventListener('dragend', () => optEl.classList.remove('dragging'));

    return optEl;
}

/** Crea el nodo de categoría/árbol (se usa en GLOBAL y fallback del popover) */
function createCategoryElement(node, originModule) {
    if (node.type === 'final') {
        return createFinalOption(node, originModule);
    }

    const catDiv = document.createElement('div');
    catDiv.className = 'category-item';

    const header = document.createElement('div');
    header.className = 'category-header';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'title';
    titleSpan.textContent = node.name;

    const toggleIcon = document.createElement('span');
    toggleIcon.className = 'toggle-icon';
    toggleIcon.textContent = '▸';

    header.prepend(toggleIcon);
    header.appendChild(titleSpan);
    header.addEventListener('click', () => {
        catDiv.classList.toggle('open');
        toggleIcon.textContent = catDiv.classList.contains('open') ? '▾' : '▸';
    });

    catDiv.appendChild(header);

    const content = document.createElement('div');
    content.className = 'category-content';

    if (Array.isArray(node.children)) {
        node.children.forEach(child => {
            const childEl = (child.type === 'final')
                ? createFinalOption(child, originModule)
                : createCategoryElement(child, originModule);
            if (child.type !== 'final') childEl.classList.add('subcategory-item');
            content.appendChild(childEl);
        });
    }

    catDiv.appendChild(content);
    return catDiv;
}
