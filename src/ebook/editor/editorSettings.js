import { getSetting, setSetting } from '../../settings.js';
import { getEditorProfiles } from '../../stContext.js';

export const DEFAULT_EDITOR_PROMPT = 'Edit the supplied roleplay chapter into novel prose. Preserve what happens, character voices, and what each character knows. Follow any requested style, otherwise retain the author’s style. Use speaker labels for attribution and remove the labels from the prose. Keep meaningful Markdown formatting, scene breaks, links, and image references. Return only the complete edited chapter in its original language, without commentary, a new title, or a code fence.';

export function editorSettings() {
    const settings = getSetting('ebookEditor');
    return {
        profileId: settings?.profileId || '',
        basePrompt: settings?.basePrompt || DEFAULT_EDITOR_PROMPT,
        prompts: Array.isArray(settings?.prompts) ? settings.prompts : [],
    };
}

export function openEditorDialog(title, markup) {
    const dialog = document.createElement('dialog');
    dialog.className = 'sm-eb-editor-dialog';
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = markup;
    document.getElementById('sm-ebook-editor').append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.showModal();
    return dialog;
}

export function openEditorSettings() {
    const saved = editorSettings();
    const dialog = openEditorDialog('Editor settings', `
        <form class="sm-eb-editor-form">
            <h2>Editor settings</h2>
            <label>Connection profile<select name="profile"></select></label>
            <label>Base Editor prompt<textarea name="base" rows="5" required></textarea></label>
            <button type="button" class="sm-eb-editor-link" data-restore>Restore default prompt</button>
            <section><h3>Reusable prompts</h3><div data-prompts></div>
                <button type="button" data-add><i class="fa-solid fa-plus"></i> Add prompt</button>
            </section>
            <footer><button type="button" data-cancel>Cancel</button>
                <button class="sm-eb-button-primary" type="submit">Save settings</button></footer>
        </form>`);
    const form = dialog.querySelector('form');
    const profile = form.elements.profile;
    const profiles = getEditorProfiles();
    profile.add(new Option('Choose a profile…', ''));
    for (const item of profiles) profile.add(new Option(item.name, item.id));
    if (saved.profileId && !profiles.some(item => item.id === saved.profileId)) {
        profile.add(new Option('Previously selected profile (unavailable)', saved.profileId));
    }
    profile.value = saved.profileId;
    form.elements.base.value = saved.basePrompt;
    const list = form.querySelector('[data-prompts]');
    function addPrompt(prompt) {
        const row = document.createElement('fieldset');
        row.dataset.id = prompt.id;
        row.innerHTML = `<label>Prompt name<input required maxlength="100"></label>
            <label>Style instructions<textarea required rows="3"></textarea></label>
            <button type="button" class="sm-eb-editor-link">Remove prompt</button>`;
        row.querySelector('input').value = prompt.name;
        row.querySelector('textarea').value = prompt.text;
        row.querySelector('button').onclick = () => row.remove();
        list.append(row);
        return row;
    }
    saved.prompts.forEach(addPrompt);
    form.querySelector('[data-add]').onclick = () => {
        const row = addPrompt({ id: 'prompt_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name: '', text: '' });
        row.querySelector('input').focus();
    };
    form.querySelector('[data-restore]').onclick = () => { form.elements.base.value = DEFAULT_EDITOR_PROMPT; };
    form.querySelector('[data-cancel]').onclick = () => dialog.close();
    form.onsubmit = event => {
        event.preventDefault();
        for (const field of form.querySelectorAll('[required]')) {
            if (field.value.trim()) continue;
            field.value = '';
            field.reportValidity();
            return;
        }
        const prompts = Array.from(list.children, row => ({
            id: row.dataset.id, name: row.querySelector('input').value.trim(), text: row.querySelector('textarea').value.trim(),
        }));
        const base = form.elements.base.value.trim();
        setSetting('ebookEditor', { profileId: profile.value, basePrompt: base === DEFAULT_EDITOR_PROMPT ? '' : base, prompts });
        dialog.close('saved');
    };
    return dialog;
}
