/** Shared read-only Summarizer bridge for display, quotes, and description generation. */
import { getRequestHeaders } from '../../../../../script.js';
import { chatKey } from './chatIdentity.js';
import { logWarn } from './display/util.js';
import { createSummarizerReader } from './summarizerArchive.js';

const reader = createSummarizerReader({
    getAPI: () => globalThis.Summarizer,
    readFile: async filename => {
        const response = await fetch(`/user/files/${encodeURIComponent(filename)}`, {
            headers: getRequestHeaders(), cache: 'no-store',
        });
        if (response.status === 404) return null;
        if (!response.ok) throw new Error(`Could not read Summarizer memory (${response.status}).`);
        return response.json();
    },
});

async function safely(read, fallback) {
    try { return await read(); }
    catch (error) {
        logWarn('SimpleSummarizer memory not available:', error.message);
        return fallback;
    }
}

export function isSummarizerAvailable() {
    return safely(() => reader.isAvailable(), false);
}

/** Accepts a filename or a chat entry carrying its character/group owner. */
export function getComprehensiveSummary(reference) {
    return safely(() => reader.getSummary(reference), null);
}

export async function getQuotesForChat(reference) {
    const summary = await getComprehensiveSummary(reference);
    if (!Array.isArray(summary?.quotes)) return [];
    return summary.quotes.map(quote => ({
        text: quote.text || '', speaker: quote.speaker || '',
        context: quote.context || '', source: 'summarizer',
    }));
}

export async function getQuotesForChats(references) {
    const result = {};
    // Full archives load only for requested quotes, with bounded concurrency.
    for (let start = 0; start < references.length; start += 4) {
        await Promise.all(references.slice(start, start + 4).map(async reference => {
            const quotes = await getQuotesForChat(reference);
            const filename = typeof reference === 'string' ? reference : chatKey(reference);
            if (quotes.length) result[filename] = quotes;
        }));
    }
    return result;
}

/** Uses only the cached index; opening a storyline never loads every full archive. */
export function getSummaryPresenceForChats(references) {
    return safely(() => reader.getPresence(references), {});
}

export function invalidateCache() { reader.invalidate(); }

export function initSummarizerBridge() {
    globalThis.addEventListener('summarizer:comprehensive-changed', invalidateCache);
    return () => globalThis.removeEventListener('summarizer:comprehensive-changed', invalidateCache);
}
