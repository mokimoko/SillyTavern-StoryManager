import { getRequestHeaders } from '../../../../../script.js';

const logError = (...args) => console.error('[StoryManager FileStore]', ...args);

const FILENAME = 'archive_storymanager.json';
let store = null;
let loading = null;
let initialized = false;

function encodeBase64(data) {
    const json = JSON.stringify(data);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
}

function decodeBase64(b64) {
    const binary = atob(b64.trim());
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
}

// Parse the store file. It should be plain JSON, but a bad save path can leave
// it base64-encoded on disk (e.g. a media/verbatim writer that skipped the
// server's base64 decode). A raw JSON.parse on that throws — which would make
// getStore() fall back to an EMPTY store and then save that empty store over
// your data (the "my books vanished" wipe). So we self-heal: on parse failure,
// try decoding base64 and parsing again. The next save rewrites the file as
// plain JSON, so this recovers cleanly. If it's neither, the real error surfaces.
function parseStoreText(text) {
    try {
        return JSON.parse(text);
    } catch (parseErr) {
        try {
            return JSON.parse(decodeBase64(text));
        } catch {
            throw parseErr;
        }
    }
}

async function uploadJSON(filename, data, closing) {
    const body = JSON.stringify({ name: filename, data: encodeBase64(data) });
    const response = await fetch('/api/files/upload', {
        method: 'POST',
        headers: getRequestHeaders(),
        body,
        keepalive: closing && body.length <= 60000,
    });
    if (!response.ok) throw new Error(`Could not save ${filename} (HTTP ${response.status}).`);
}

export async function readArchive(filename) {
    const response = await fetch(`/user/files/${filename}`, {
        headers: getRequestHeaders(), cache: 'no-store',
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Could not read ${filename} (HTTP ${response.status}).`);
    const data = parseStoreText(await response.text());
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error(`Invalid archive: ${filename}`);
    }
    return data;
}

// Only one upload per file may be in flight. A later edit stays dirty until
// the server acknowledges the snapshot containing it.
export function createArchiveWriter(filename, delay) {
    let pending = null;
    let revision = 0;
    let writing = null;
    let timer = null;
    let reportedError = false;

    function schedule(data) {
        pending = data;
        revision++;
        if (timer === null) timer = setTimeout(backgroundFlush, delay);
    }

    async function flush(closing = false) {
        clearTimeout(timer);
        timer = null;
        if (writing) {
            await writing;
            if (pending) await flush(closing);
            return;
        }
        if (!pending) return;
        writing = (async () => {
            while (pending) {
                const snapshotRevision = revision;
                await uploadJSON(filename, pending, closing);
                if (revision === snapshotRevision) pending = null;
            }
            reportedError = false;
        })().catch(error => {
            if (!reportedError) globalThis.toastr?.error(error.message, 'Story Manager');
            reportedError = true;
            throw error;
        }).finally(() => { writing = null; });
        return writing;
    }

    function backgroundFlush() {
        void flush().catch(error => logError(error.message));
    }

    return { schedule, flush };
}

const libraryWriter = createArchiveWriter(FILENAME, 2000);
export const countWriter = createArchiveWriter('archive_storymanager_counts.json', 30000);

export function createEmptyStore() {
    return {
        version: 1,
        lastModified: new Date().toISOString(),
        books: {},
        storylines: {},
    };
}

// ============================================================
// Public API
// ============================================================

export function initFileStore() {
    if (initialized) return;
    initialized = true;
    const flush = closing => {
        for (const writer of [libraryWriter, countWriter]) {
            void writer.flush(closing).catch(error => logError(error.message));
        }
    };
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flush(true);
    });
    window.addEventListener('pagehide', () => flush(true));
    window.addEventListener('online', () => flush(false));
}

export async function getStore() {
    if (store) return store;
    if (!loading) {
        loading = readArchive(FILENAME).then(data => {
            if (data !== null && (!isCollection(data.books) || !isCollection(data.storylines))) {
                throw new Error('The Story Manager library has an invalid format.');
            }
            store = data ?? createEmptyStore();
            return store;
        }).finally(() => { loading = null; });
    }
    return loading;
}

function isCollection(value) {
    return value && typeof value === 'object' && !Array.isArray(value);
}

export function saveStore(data = store) {
    if (!store || data !== store) throw new Error('Load the library before saving.');
    store.lastModified = new Date().toISOString();
    libraryWriter.schedule(store);
}

export function flushStore() {
    return libraryWriter.flush();
}
