# The Study Garden

A standalone, offline-capable study dashboard: tasks, reminders, calendar and weekly planner, Pomodoro Study Hub, subjects with a gradebook, exams, goals, document links and a brain dump. No build step, no dependencies, no server, no API keys.

## Publish on GitHub Pages
1. Create a repository and upload **the contents of this folder** (so `index.html` sits at the repository root).
2. Repository **Settings → Pages → Build and deployment → Source: Deploy from a branch**, choose `main` and `/ (root)`, then **Save**.
3. After a minute the site is live at `https://<your-username>.github.io/<repo-name>/`. Open it in Chrome and use **Install** in the address bar to add it as an app.

You can also open `index.html` directly from disk. Everything works except installing and offline caching, which need http(s).

## Replace the banner
The forest banner is `assets/banner.svg`, drawn as a placeholder. To use your own art, save it as `assets/banner.jpg` (or `.png`/`.webp`) and change `assets/banner.svg` to that file name in the `<img class="cover">` line of `index.html` and in the `SHELL` list in `sw.js`. The sidebar arch is `assets/arch.svg`.

## Your data
Stored in this browser with localStorage. It survives refreshes and restarts but **does not sync between devices** and is erased if you clear site data. Use **Settings & Backup → Export** regularly. Import validates the file and asks before replacing anything. Each save keeps the previous version as a safety copy, and unreadable data is set aside instead of overwritten.

## Editing
Everything is editable in place, like a document: click any title, description, note, grade, link or checklist item and type. Changes save as you type (no Save buttons). **Add Task**, **Add Reminder**, **+ New …** and calendar **+** open a page panel where you just start typing; dates and priorities are inline pickers. Press Enter to finish a title (Enter in a checklist starts the next item). A blank new item that you leave untitled is discarded. The dashboard title and the writing area under it are editable too.

## Layout
The layout follows the original Notion template: full-width cover with the book icon, **Menu** column with the arch image beside the **To-do List** and **Subjects** gallery, side-peek panels for adding/editing, and subject pages with Notes, Class Goals, Quick Links, Document Hub and Grades. A ☰ button on every page opens the menu.

## Features
- Dashboard built from real data: to-do list, exams with countdowns, reminders, subjects, study statistics, weekly overview
- Tasks: add/edit/delete, complete/undo, due dates, 4 priorities, subjects, descriptions, subtasks, notes; All / Today / Upcoming / Overdue / Completed views; search, subject filter, sort
- Reminders with date and time; optional browser alerts (asked only when you click Enable)
- Month and week calendar showing events, exams, reminders and tasks; click a day to add; edit/delete anywhere
- Study Hub: Pomodoro (focus, short, long, custom lengths, pause/resume/reset) based on timestamps so it stays accurate in background tabs and across reloads; session history, totals, today/week time, streak; checklist; YouTube video/playlist embed
- Subjects gallery and subject pages (topic notes, class goals, quick links, documents, grades, tasks, exams); GPA page with automatic percentage, grade and grade points from a configurable grading scale (`90 A 4`), plus per-subject and overall averages
- Exam tracker with preparation checklists; goals with progress; document hub with search and categories; brain dump with search and timestamps
- Export/import, installable PWA, network-first service worker (you always get the newest version when online)

## Known limitations
- Data lives in one browser on one device; there is no cloud sync.
- Reminder and timer alerts only fire while the app is open (no background push without a server).
- Spotify and non-YouTube links can be saved and opened but not played inside the app.
- Fonts load from Google Fonts when online; Georgia/system fonts are used otherwise.
- Not yet included: global search across all sections, light theme, recurring tasks, dashboard widget reordering.
- Grade averages count every assessment equally (no weighting).
