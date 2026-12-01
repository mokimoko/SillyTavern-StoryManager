export function bareFilename(value) {
    return String(value || '').replace(/\.jsonl$/i, '');
}

export function chatKey(chat, storyline) {
    const group = chat.source === 'group';
    const owner = group ? chat.groupId || storyline?.primary?.groupId : chat.avatar || storyline?.character?.avatar;
    return JSON.stringify([group ? 'group' : 'character', String(owner || ''), bareFilename(chat.file_name)]);
}

// Legacy filename-only data is usable only when there is one known owner.
export function uniqueChatKeys(chats, storyline) {
    const keys = new Map();
    for (const chat of chats) {
        const name = bareFilename(chat.file_name);
        const key = chatKey(chat, storyline);
        keys.set(name, keys.has(name) && keys.get(name) !== key ? null : key);
    }
    return keys;
}

export function chatDisplayName(chat, keys, label = bareFilename(chat.file_name)) {
    const name = bareFilename(chat.file_name);
    if (keys.get(name) !== null) return label;
    const owner = chat.source === 'group' ? chat.groupId : chat.avatar;
    return owner ? `${label} (${owner})` : label;
}
