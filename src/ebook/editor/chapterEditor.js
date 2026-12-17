import { getEditorProfiles, requestChapterRevision } from '../../stContext.js';
import { editorSettings, openEditorDialog, openEditorSettings } from './editorSettings.js';

const MODES = {
    smooth: 'Correct spelling, grammar, paragraphing, and awkward transitions between viewpoints. Keep the wording, dialogue, scene order, and narrative voice close to the source. Trim repeated roleplay beats and clarify who is speaking. A change of speaker need not change the viewpoint.',
    overhaul: 'Rewrite the full chapter as a coherent chapter of a novel. Reshape paragraphs, pacing, transitions, and scene structure freely. Preserve the emotional arc, events, character intent, and substance of the dialogue. Consolidate redundant beats. Keep the original style unless the author requests another.',
};

export function openChapterEditor({ chapter, book, onChange, onApply }) {
    const dialog = openEditorDialog('Chapter Editor', `
        <div class="sm-eb-editor-form sm-eb-review-form">
            <header class="sm-eb-review-header">
                <i class="fa-solid fa-feather-pointed" aria-hidden="true"></i><h2>Chapter Editor</h2>
                <button type="button" data-settings title="Editor settings" aria-label="Editor settings"><i class="fa-solid fa-gear"></i></button>
                <button type="button" data-close title="Close editor" aria-label="Close editor"><i class="fa-solid fa-xmark"></i></button>
            </header>
            <div class="sm-eb-pass-options">
                <fieldset class="sm-eb-pass-switch"><legend>Editing pass</legend>
                    <div><label title="Polish wording and POV transitions"><input type="radio" name="sm-eb-pass" value="smooth">Smooth</label>
                    <label title="Rewrite the scene as novel prose"><input type="radio" name="sm-eb-pass" value="overhaul">Overhaul</label></div>
                </fieldset>
                <label>Start from<select data-source><option value="current">Current chapter</option><option value="original">Original roleplay</option></select></label>
                <label>Reusable prompt<select data-preset></select></label>
                <details><summary><i class="fa-regular fa-pen-to-square" aria-hidden="true"></i> Pass note</summary>
                    <textarea data-note rows="2" aria-label="Note for this pass"></textarea></details>
            </div>
            <section class="sm-eb-review-manuscript"><h3 data-title></h3>
                <div class="sm-eb-review-pages">
                    <label>Source<textarea data-source-text readonly></textarea></label>
                    <label><span>Revision <i class="fa-solid fa-pencil" aria-hidden="true"></i></span><textarea data-revision readonly></textarea></label>
                </div>
            </section>
            <p role="status" aria-live="polite" data-status></p>
            <footer data-actions>
                <button type="button" data-profile-settings title="Change connection profile"><i class="fa-solid fa-plug" aria-hidden="true"></i> <span data-profile></span></button>
                <button type="button" data-cancel-request hidden>Cancel request</button>
                <button type="button" data-generate class="sm-eb-button-primary"><i class="fa-solid fa-feather-pointed" aria-hidden="true"></i> <span>Revise chapter</span></button>
                <button type="button" data-apply class="sm-eb-button-primary" hidden><i class="fa-solid fa-check" aria-hidden="true"></i> Apply revision</button>
            </footer>
            <div data-leave hidden><p>Apply this revision before closing?</p><footer>
                <button type="button" data-stay>Keep reviewing</button><button type="button" data-discard>Discard revision</button>
                <button type="button" data-accept class="sm-eb-button-primary">Apply revision</button></footer></div>
        </div>`);
    const el = name => dialog.querySelector('[data-' + name + ']');
    dialog.classList.add('sm-eb-review-dialog');
    const modes = dialog.querySelectorAll('.sm-eb-pass-switch input');
    const source = el('source'), preset = el('preset'), revision = el('revision');
    const status = el('status'), generate = el('generate'), apply = el('apply');
    function confirmClose(show) {
        el('actions').hidden = show;
        el('leave').hidden = !show;
    }
    let request = null;
    let previewBase = null;
    let profileAvailable = false;
    el('title').textContent = chapter.title;
    const initialMode = book.editor?.mode === 'overhaul' ? 'overhaul' : 'smooth';
    for (const input of modes) input.checked = input.value === initialMode;
    const sourceText = () => source.value === 'original' ? chapter.originalContent : chapter.content;
    function updateControls() {
        generate.disabled = !!request || !profileAvailable || !sourceText()?.trim();
        apply.disabled = !!request || !revision.value.trim();
        el('accept').disabled = apply.disabled;
        source.options[1].disabled = typeof chapter.originalContent !== 'string';
        source.disabled = preset.disabled = el('settings').disabled = el('profile-settings').disabled = !!request;
        for (const input of modes) input.disabled = !!request;
        el('cancel-request').hidden = !request;
        revision.readOnly = !!request || previewBase === null;
        el('note').readOnly = !!request;
    }
    function refreshSettings(promptId) {
        const settings = editorSettings();
        preset.replaceChildren(new Option('Base prompt only', ''));
        settings.prompts.forEach(item => preset.add(new Option(item.name, item.id)));
        preset.value = settings.prompts.some(item => item.id === promptId) ? promptId : '';
        const profile = getEditorProfiles().find(item => item.id === settings.profileId);
        profileAvailable = !!profile;
        el('profile').textContent = profile?.name || 'Choose connection profile';
        updateControls();
    }
    function updateSource() {
        el('source-text').value = sourceText() ?? '';
        if (!request) status.textContent = sourceText()?.trim() ? '' : 'The selected source is empty.';
        updateControls();
    }
    source.onchange = updateSource;
    revision.oninput = () => {
        apply.disabled = !revision.value.trim();
        el('accept').disabled = apply.disabled;
    };
    el('profile-settings').onclick = el('settings').onclick = () => {
        const settingsDialog = openEditorSettings();
        settingsDialog.addEventListener('close', () => refreshSettings(preset.value), { once: true });
    };
    generate.onclick = async () => {
        if (request) return;
        const settings = editorSettings();
        const manuscript = sourceText();
        if (!manuscript?.trim()) return;
        const before = chapter.content;
        const mode = dialog.querySelector('.sm-eb-pass-switch input:checked').value;
        const style = settings.prompts.find(item => item.id === preset.value);
        const instructions = [settings.basePrompt, MODES[mode], style?.text, el('note').value.trim()].filter(Boolean).join('\n\n');
        if (chapter.originalContent === undefined || book.editor?.mode !== mode || book.editor?.promptId !== preset.value) {
            chapter.originalContent ??= before;
            book.editor = { mode, promptId: preset.value };
            onChange();
        }
        const controller = new AbortController();
        request = controller;
        status.textContent = 'Revising chapter…';
        updateControls();
        try {
            const text = await requestChapterRevision(settings.profileId, [
                { role: 'system', content: instructions }, { role: 'user', content: manuscript },
            ], controller.signal);
            if (controller.signal.aborted || !dialog.open) return;
            previewBase = before;
            revision.value = text;
            apply.hidden = false;
            generate.querySelector('span').textContent = 'Try again';
            generate.querySelector('i').className = 'fa-solid fa-rotate-left';
            generate.classList.remove('sm-eb-button-primary');
            status.textContent = '';
            revision.focus();
        } catch (error) {
            if (!controller.signal.aborted) status.textContent = error.message || 'The Editor request failed.';
        } finally {
            if (request === controller) {
                request = null;
                updateControls();
            }
        }
    };
    function accept() {
        if (request || previewBase === null || !revision.value.trim()) return;
        if (chapter.content !== previewBase) {
            previewBase = chapter.content;
            source.value = 'current';
            updateSource();
            confirmClose(false);
            status.textContent = 'The chapter changed during this pass. Review the updated source, then apply again to replace it.';
            return;
        }
        onApply(revision.value);
        dialog.close();
    }
    function close() {
        if (request) {
            request.abort();
            request = null;
            status.textContent = 'Request canceled.';
            updateControls();
        } else if (previewBase !== null) {
            confirmClose(true);
            el('stay').focus();
        } else dialog.close();
    }
    el('cancel-request').onclick = el('close').onclick = close;
    dialog.oncancel = event => { event.preventDefault(); close(); };
    dialog.addEventListener('close', () => request?.abort(), { once: true });
    el('stay').onclick = () => { confirmClose(false); revision.focus(); };
    el('discard').onclick = () => dialog.close();
    apply.onclick = el('accept').onclick = accept;
    refreshSettings(book.editor?.promptId);
    updateSource();
}
