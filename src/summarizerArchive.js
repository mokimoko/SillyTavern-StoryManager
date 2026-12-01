import { chatKey } from './chatIdentity.js';

/** Read Summarizer's index lazily; never treat the retained legacy backup as current. */
const INDEX_FILE = 'summarizer-index.json';
const LEGACY_FILE = 'archive_summarizer.json';
const normalizeFilename = value => String(value || '').replace(/\.jsonl$/i, '');
const filenameOf = reference => typeof reference === 'string' ? reference : reference?.file_name;

function ownerOf(reference) {
    if (!reference || typeof reference === 'string') return '';
    if (reference.source === 'group' || reference.groupId) {
        return reference.groupId ? `group:${reference.groupId}` : '';
    }
    return reference.avatar ? `character:${reference.avatar}` : '';
}

function catalogFrom(data, modern) {
    const entries = modern ? data.archives : data.summaries;
    const byFilename = new Map();
    for (const [id, value] of Object.entries(entries)) {
        const entry = { ...value, id };
        const names = modern
            ? [entry.chatFilename, entry.identity?.chatFilename, ...(entry.aliases || [])]
            : [id];
        for (const name of new Set(names.filter(Boolean).map(normalizeFilename))) {
            if (!byFilename.has(name)) byFilename.set(name, []);
            byFilename.get(name).push(entry);
        }
    }
    return { modern, entries, byFilename };
}

function resolveEntry(catalog, reference) {
    const filename = filenameOf(reference);
    if (!filename) return null;
    if (catalog.modern && Object.hasOwn(catalog.entries, filename)) {
        return { ...catalog.entries[filename], id: filename };
    }
    let matches = catalog.byFilename.get(normalizeFilename(filename)) || [];
    const owner = ownerOf(reference);
    if (owner) {
        const entryOwner = entry => entry.identity?.owner
            || (entry.metadata?.character?.avatar ? `character:${entry.metadata.character.avatar}` : '');
        const owned = matches.filter(entry => entryOwner(entry) === owner);
        matches = owned.length ? owned : matches.filter(entry => !entryOwner(entry));
    }
    // Filename-only callers must not accidentally read a different character's chat.
    return matches.length === 1 ? matches[0] : null;
}

export function createSummarizerReader({ readFile, getAPI = () => null, now = Date.now }) {
    const cache = new Map();
    const pendingSummaries = new Map();
    let generation = 0;

    function cached(key, load) {
        const existing = cache.get(key);
        if (existing && now() - existing.time < 30_000) return existing.promise;
        const record = { time: now(), promise: Promise.resolve().then(load) };
        cache.delete(key);
        cache.set(key, record);
        if (cache.size > 10) cache.delete(cache.keys().next().value);
        record.promise.catch(() => { if (cache.get(key) === record) cache.delete(key); });
        return record.promise;
    }

    function loadCatalog() {
        return cached('catalog', async () => {
            const index = await readFile(INDEX_FILE);
            if (index !== null) {
                if (index.version !== 2 || !index.archives || Array.isArray(index.archives)) {
                    throw new Error('Unsupported Summarizer index.');
                }
                return catalogFrom(index, true);
            }
            const legacy = await readFile(LEGACY_FILE);
            return legacy?.summaries ? catalogFrom(legacy, false) : null;
        });
    }

    async function readSummary(reference) {
        const catalog = await loadCatalog();
        const api = getAPI();
        if (!catalog) return typeof api?.getSummary === 'function' ? api.getSummary(filenameOf(reference)) : null;
        const entry = resolveEntry(catalog, reference);
        if (!entry) return null;
        if (typeof api?.getSummary === 'function') return api.getSummary(entry.id);
        if (!catalog.modern) return entry;
        if (!/^[a-z0-9_-]{8,80}$/i.test(entry.id)) throw new Error('Invalid Summarizer archive ID.');
        const legacyFilename = `summarizer-chat-${entry.id}.json`;
        const filename = entry.filename ?? legacyFilename;
        if (typeof filename !== 'string' || filename.length > 240 || !filename.startsWith('summarizer-chat-')
            || (filename !== legacyFilename && !filename.endsWith(`--${entry.id}.json`))
            || /[<>:"/\\|?*\u0000-\u001f]/u.test(filename)) throw new Error('Invalid Summarizer archive filename.');
        const archive = await cached(entry.id, () => readFile(filename));
        if (archive) {
            if (archive.version !== 2 || archive.id !== entry.id) throw new Error('Invalid Summarizer archive.');
            return archive.comprehensive || null;
        }
        // Unmigrated index entries explicitly identify the old recap they still use.
        if (!entry.legacyFilename) return null;
        const legacy = await cached('legacy', () => readFile(LEGACY_FILE));
        return legacy?.summaries?.[entry.legacyFilename] || null;
    }

    function getSummary(reference) {
        if (!filenameOf(reference)) return Promise.resolve(null);
        const key = JSON.stringify([filenameOf(reference), ownerOf(reference)]);
        if (pendingSummaries.has(key)) return pendingSummaries.get(key);
        const currentGeneration = generation;
        const promise = readSummary(reference).finally(() => {
            if (generation === currentGeneration) pendingSummaries.delete(key);
        });
        pendingSummaries.set(key, promise);
        return promise;
    }

    async function getPresence(references) {
        const catalog = await loadCatalog();
        const result = {};
        if (!catalog) return result;
        for (const reference of references) {
            const entry = resolveEntry(catalog, reference);
            if (!entry) continue;
            const hasText = catalog.modern ? entry.hasSummary === true : Boolean(entry.text?.trim());
            const hasQuotes = catalog.modern ? false : Boolean(entry.quotes?.length);
            if (hasText || hasQuotes) result[typeof reference === 'string' ? reference : chatKey(reference)] = { hasText, hasQuotes };
        }
        return result;
    }

    return {
        getSummary,
        getPresence,
        isAvailable: async () => Boolean(getAPI()?.getSummary || await loadCatalog()),
        invalidate() { generation++; cache.clear(); pendingSummaries.clear(); },
    };
}
