# Pimsleur Tracker

[Track a lesson](https://oushima.github.io/pimsleur-tracker/) in English, Japanese or Dutch. Play the audio separately. Press **1** for a miss or **2** for a correct answer. Aim for **80%**.

![Four correct answers and one miss at 01:46](design/lesson.png)

The first answer starts the timer. Filter the log to revisit missed prompts. **Finish lesson** saves your result in this browser.

## Local development

Use Node.js 24 and Java 21. For phone testing, replace `dev` with `dev:lan`.

```sh
npm ci
npx playwright install --only-shell chromium webkit
npm run dev
```

**`npm run check`** runs formatting, lint, type and scoring checks, builds the site, tests Chromium and WebKit, and validates HTML with Nu. Actions publishes the checked build from `master`.

[Mobile wireframes](design/mobile.svg) · [Desktop wireframes](design/desktop.svg) · [Notices](public/notices.txt)

Independent companion. Pimsleur® and its logo belong to their respective owners.
