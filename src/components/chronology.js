/** Reorder and edit the supplied chat objects in chronological order. */
import { chatDisplayName, uniqueChatKeys } from '../chatIdentity.js';
import { escapeHtml, escapeAttr } from '../display/util.js';

// ============================================================
// Render
// ============================================================

export function renderChronology(container, chats, onReorder, onLabelChange, opts = {}) {
    const sorted = [...(chats || [])].sort(
        (a, b) => (a.chronoOrder ?? 0) - (b.chronoOrder ?? 0),
    );

    if (!sorted.length) {
        container.innerHTML = `
            <div class="sm-empty">No chats assigned yet — assign chats to set their order.</div>`;
        return;
    }

    const keys = uniqueChatKeys(sorted);
    container.innerHTML = `
        <div class="sm-chrono-list">
            ${sorted.map((c, i) => itemHtml(c, i, keys)).join('')}
        </div>
    `;

    wire(container, sorted, onReorder, onLabelChange, opts);
}

function itemHtml(chat, index, keys) {
    const order = index + 1;
    return `
        <div class="sm-chrono-item">
            <div class="sm-chrono-row" draggable="true"
                 data-index="${index}">
                <i class="fa-solid fa-grip-vertical sm-chrono-handle" title="Drag to reorder"></i>
                <span class="sm-chrono-order">${order}</span>
                <div class="sm-chrono-main">
                    <div class="sm-chrono-file" title="${escapeAttr(chat.file_name)}">
                        ${escapeHtml(chatDisplayName(chat, keys))}
                    </div>
                    <input type="text" class="sm-input sm-chrono-label"
                           value="${escapeAttr(chat.chronoLabel || '')}"
                           placeholder="in-universe time (e.g. Spring, Year 412)" />
                    <div class="sm-chrono-blurb-row">
                        <input type="text" class="sm-input sm-chrono-blurb"
                               value="${escapeAttr(chat.blurb || '')}"
                               placeholder="blurb — a short line about this chat" />
                        <button type="button" class="sm-gen-btn sm-chrono-blurb-gen"
                                title="Generate blurb from chat content">
                            <i class="fa-solid fa-wand-magic-sparkles"></i> Generate
                        </button>
                    </div>
                    <div class="sm-gen-status sm-chrono-blurb-status"></div>
                </div>
            </div>
        </div>
    `;
}

// ============================================================
// Wiring — drag reorder + label edit
// ============================================================

function wire(container, sorted, onReorder, onLabelChange, opts = {}) {
    const listEl = container.querySelector('.sm-chrono-list');
    if (!listEl) return;

    let dragIndex = null;

    listEl.querySelectorAll('.sm-chrono-row').forEach(row => {
        row.addEventListener('dragstart', (e) => {
            dragIndex = Number(row.dataset.index);
            row.classList.add('sm-chrono-dragging');
            e.dataTransfer.effectAllowed = 'move';
        });

        row.addEventListener('dragend', () => {
            dragIndex = null;
            row.classList.remove('sm-chrono-dragging');
            listEl.querySelectorAll('.sm-chrono-row').forEach(r =>
                r.classList.remove('sm-chrono-over'));
        });

        row.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            row.classList.add('sm-chrono-over');
        });

        row.addEventListener('dragleave', () => {
            row.classList.remove('sm-chrono-over');
        });

        row.addEventListener('drop', (e) => {
            e.preventDefault();
            row.classList.remove('sm-chrono-over');
            const targetIndex = Number(row.dataset.index);
            if (dragIndex === null || dragIndex === targetIndex) return;
            const order = sorted.slice();
            order.splice(targetIndex, 0, order.splice(dragIndex, 1)[0]);
            onReorder?.(order);
        });
    });

    // Label edits commit on blur (and on Enter via blur()).
    listEl.querySelectorAll('.sm-chrono-label').forEach(input => {
        const row = input.closest('.sm-chrono-row');
        const chat = sorted[Number(row.dataset.index)];
        input.addEventListener('change', () => onLabelChange?.(chat, input.value.trim()));
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
        });
    });

    // Blurb edits commit on blur / Enter.
    listEl.querySelectorAll('.sm-chrono-blurb').forEach(input => {
        const chat = sorted[Number(input.closest('.sm-chrono-row').dataset.index)];
        input.addEventListener('change', () => opts.onBlurbChange?.(chat, input.value.trim()));
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
        });
    });

    // Blurb generate buttons.
    listEl.querySelectorAll('.sm-chrono-blurb-gen').forEach(btn => {
        const chat = sorted[Number(btn.closest('.sm-chrono-row').dataset.index)];
        const item = btn.closest('.sm-chrono-item');
        const statusEl = item?.querySelector('.sm-chrono-blurb-status');
        const inputEl = item?.querySelector('.sm-chrono-blurb');

        btn.addEventListener('click', async () => {
            if (btn.disabled || !opts.onBlurbGenerate) return;
            await opts.onBlurbGenerate(file, statusEl, inputEl, btn);
        });
    });
}
