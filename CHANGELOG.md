# Changelog

Earlier releases were not recorded here.

## Unreleased

## 0.1.6 — 2026-12-17

- Ebook Studio’s chapter Editor offers Smooth and Overhaul passes, a dedicated model connection, and reusable writing prompts. Review and edit the suggested revision before applying it. Saved chapters retain the original text and the current manuscript.
- Chapter review shows the source and editable revision side by side. On narrow screens, the editor stacks the two panes.
- The Ebook Studio header uses compact icon buttons and includes a shortcut to Editor settings.
- Choose a TauriTavern Model Only connection for generated descriptions or chapter revisions.

## 0.1.5 — 2026-12-01

### Save reliability

- A failed library read now blocks writes until the archive loads successfully. Overlapping saves finish in order, and explicit saves wait for the server to confirm.
- The ebook editor keeps edits that arrive during an upload and lets you save them before closing.

### Chats and storylines

- Removing several adjacent chats from a storyline now removes every selected chat.
- Chats with the same filename under different characters or groups stay distinct in the editor, summary indicators, word counts, and ebook imports.
- Opening a chat verifies its owner. Group ebook imports and description generation now read the group transcript.
- Click a storyline row in Management to open its editor. The ebook and Delete buttons still perform their own actions.

### Performance and integrations

- Message edits update the affected word counts and save totals in a separate cache. Opening large cast and chat pickers takes fewer library scans, and storyline saves apply chat changes in a batch.
- Summary indicators use SimpleSummarizer’s index. Opening a recap, pulling quotes, or generating a description can read its per-chat archives, including readable filenames, older ID-only filenames, and legacy shared archives.
- New images in `user/images/_storymanager` use readable names based on the book, storyline, or chat title and the image’s role. Each filename has a unique suffix, and its thumbnail ends in `_thumb`.

## 0.1.3

- Added an MIT license and started tracking project changes in this changelog.
