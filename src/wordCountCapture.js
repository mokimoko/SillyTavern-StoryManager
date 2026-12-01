/** Maintain the active chat's count without tokenizing its history on every edit. */
import { eventSource, event_types, getCurrentChatId } from '../../../../../script.js';
import { getContext } from '../../../../extensions.js';
import { recordChatWordCount } from './storage.js';
import { chatKey } from './chatIdentity.js';
import { logWarn } from './display/util.js';

let activeKey = '';
let counts = [];
let total = 0;
let previousTail;
let timer;
let rebuild = true;
const changed = new Set();
const messageCounts = new WeakMap();

function words(message) {
    if (!message || message.is_system) return 0;
    const text = message.mes;
    if (typeof text !== 'string') return 0;
    const cached = messageCounts.get(message);
    if (cached?.text === text) return cached.count;
    const count = text.match(/\S+/g)?.length || 0;
    messageCounts.set(message, { text, count });
    return count;
}

async function capture() {
    const ctx = getContext();
    const chat = ctx.chat;
    const reference = { file_name: getCurrentChatId(), source: ctx.groupId ? 'group' : 'character',
        groupId: ctx.groupId, avatar: ctx.characters?.[ctx.characterId]?.avatar };
    if (!reference.file_name || !(reference.groupId || reference.avatar) || !Array.isArray(chat)) return;
    const key = chatKey(reference);
    const inserted = counts.length > 0 && counts.length < chat.length && chat[counts.length - 1] !== previousTail;
    if (key !== activeKey || rebuild || inserted || counts.length > chat.length) {
        counts = chat.map(words);
        total = counts.reduce((sum, count) => sum + count, 0);
    } else {
        for (let i = counts.length; i < chat.length; i++) changed.add(i);
        for (const index of changed) {
            if (index >= chat.length) continue;
            const count = words(chat[index]);
            total += count - (counts[index] || 0);
            counts[index] = count;
        }
    }
    activeKey = key;
    previousTail = chat.at(-1);
    rebuild = false;
    changed.clear();
    await recordChatWordCount(reference, total);
}

function schedule(index) {
    if (Number.isInteger(index) && index >= 0) changed.add(index);
    else rebuild = true;
    clearTimeout(timer);
    timer = setTimeout(() => capture().catch(error => logWarn('Word count unavailable:', error)), 600);
}

export function initWordCountCapture() {
    // Deletion events carry the remaining length, not the removed position.
    for (const event of [event_types.CHAT_CHANGED, event_types.MESSAGE_DELETED].filter(Boolean)) {
        eventSource.on(event, () => schedule());
    }
    for (const event of [event_types.MESSAGE_SENT, event_types.MESSAGE_RECEIVED, event_types.MESSAGE_EDITED,
        event_types.MESSAGE_UPDATED, event_types.MESSAGE_SWIPED].filter(Boolean)) {
        eventSource.on(event, id => schedule(id == null ? undefined : Number(id)));
    }
    schedule();
}
