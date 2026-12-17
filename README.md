# Story Manager

Your chats pile up fast, and after a while it's a wall of nameless entries you can't tell apart. Story Manager gives them a shelf to live on.

It's an archival librarian for your roleplay: organize chats into **Storylines**, group storylines into **Books**, and browse the whole thing as a proper library instead of a flat list. It reads your existing chats and characters and works completely standalone.

Enjoy :) -moki

---

## The Structure

Three layers, nested:

- **Book** — A collection. Think of it as a series, a shared world, or just a shelf you made up. Holds storylines.
- **Storyline** — A single thread tied to a character and persona(s). Holds chats.
- **Chat** — Your actual ST chats. Each one belongs to at most one storyline, so there's no confusion about where something lives.

Books hold storylines, storylines hold chats. Assign a chat once and it stays put until you move it (you'll get a warning before a move so you don't reassign something by accident).

## The Surfaces

Story Manager opens three different ways depending on what you're doing:

- **Display** — The gallery view. This is the default entry point: cover images, book and storyline cards, the whole library laid out to browse. Open it from the wand menu or `/storymanager`.
- **Modal** — The management panel for creating, editing, and reorganizing books and storylines. Open with `/storymanager-modal`.
- **Sidebar** — A quick in-chat panel for assigning the current chat to a storyline without leaving the scene. Open with `/storymanager-sidebar`.

## Books & Storylines

Both books and storylines carry a **title**, a **description**, **cover art**, and **tags**. Storylines also track their character, main personas, and a hero image.

**Generated descriptions** — Don't feel like writing a blurb? Story Manager can generate a description for a book or storyline for you using a connection profile of your choosing.

**Tags** — Freeform tags plus your existing SillyTavern tags, so you can filter and sort the library however you think about it.

**Timespans** — Books can carry a timespan (auto-derived from their chats, or a custom label) for when you want a sense of chronology across a series.

**Image uploads** — Covers, hero images, and chat gallery uploads are saved in `user/images/_storymanager`. Names use the book, storyline, or chat title and image purpose, such as `storyline_my-story_cover_<unique-suffix>.png`, with `_thumb` appended for thumbnails. Existing images keep their saved paths.

## Ebook Studio

Each storyline can have one optional ebook edition built from the roleplay you already wrote. Use the book button beside a storyline in Management to open the full-screen studio.

- Import any assigned chats into **Raws** in storyline order. System messages are excluded by default and can be included explicitly from the import menu.
- Keep or remove speaker names, and remove selected XML wrappers or whole XML blocks.
- Edit in Markdown, insert storyline images, and move selected text into named, reorderable chapters.
- Open the gear in the studio header to choose the Editor’s connection profile, edit its base instructions, and manage reusable writing prompts.
- Use the feather beside a chapter title to **Smooth** the prose or **Overhaul** the chapter. Choose the current chapter or its first submitted original, review the result, and apply it when ready. **Save ebook** keeps the original and current text. Suggestions are temporary, and the reader and EPUB use the current text.
- Choose a light or dark reader with its own remembered accent palette, chapter-heading and drop-cap designs, page numbering, a title page with optional author and custom edition line, and an optional epigraph.
- Save explicitly to a separate per-storyline JSON file. Unsaved work also receives a local recovery draft in case the editor is interrupted.

Once an ebook is saved, read and download buttons appear on the storyline cover in Display. The reader supports Auto, one-page, and two-page layouts and remembers your choice. It also includes a chapter jump menu, arrow key and Space navigation, and a Cover shortcut. EPUB downloads are reflowable and include the cover, manuscript images, typography, and accent styling.

## Settings

In the Extensions drawer under Story Manager.

- **Entry Point** — Whether the wand button opens straight to the Display gallery (default) or the management Modal.
- **Connection Profile** — Which API connection/preset to use for generated descriptions. Run a cheap model here since blurbs don't need your best one.
- **Generation Length** — Target length for generated descriptions (short, medium, long).
- **Warn on Chat Move** — Toggle the confirmation prompt when reassigning a chat that already belongs to a storyline.

## Works With

All optional, all feature-detected. Story Manager runs fine without any of them.

- **SimpleSummarizer** — Pulls in your chat summaries where they're useful.
- **UIBedazzler** — If you have the side-button strip active, Story Manager adds itself there and hides its wand entries automatically, so you don't get duplicate buttons.

*Story Manager Display View*
![Story Manager Display View](https://files.catbox.moe/8uirlm.png)

*Example of an Ebook*
![Example of an Ebook](https://files.catbox.moe/4hn0gy.png)

## Installation

Use SillyTavern's built-in extension installer:

1. Open **Extensions** → **Install Extension**
2. Paste this URL:
   ```
   https://github.com/mokimoko/SillyTavern-StoryManager
   ```
3. Click **Install** and reload if prompted

## Slash Commands

- `/storymanager` — Open the Display gallery
- `/storymanager-modal` — Open the management modal
- `/storymanager-sidebar` — Open the in-chat sidebar

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT. See [LICENSE](LICENSE).

