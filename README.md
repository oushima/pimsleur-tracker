# Pimsleur Tracker

[Track a lesson](https://oushima.github.io/pimsleur-tracker/) in English, Japanese or Dutch. Play the audio separately. Press **1** for a miss or **2** for a correct answer. Aim for **80%**.

<img src="docs/lesson.png" alt="Four correct answers and one miss at 01:46" width="455">

The first answer starts the timer. Filter the log to revisit missed prompts. **Finish lesson** saves your result in this browser.

## Local development

Use Node.js 24 and Java 21.

```sh
npm ci
npx playwright install --only-shell chromium webkit
npm run dev
```

For phone testing, use `npm run dev:lan`. Both servers reload on edits.

**`npm run check`** verifies formatting, lint, types and scoring, builds the site, tests it in Chromium and WebKit, and runs Nu on built and rendered HTML. GitHub Actions publishes the checked `dist/` from `master`.

[Mobile wireframes](docs/mobile.svg) · [Desktop wireframes](docs/desktop.svg) · [Notices](public/notices.txt)

Independent companion. Pimsleur® and its logo belong to their respective owners.
