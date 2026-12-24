---
"@opennextjs/aws": patch
---

perf: do not patch the Next.js runtimes that the app never loads

Next.js ships each of its large production runtimes (e.g. `app-page.runtime.prod.js`) for webpack and Turbopack, with and without the experimental React. Next.js 15 traces most of them, so they were all patched even though only the ones matching the build are loaded.

The runtimes of the other bundler are now skipped, and so are the experimental ones when the app does not enable a feature that needs them. Next.js 16 already traces only the runtimes it needs, so its builds do not change.
