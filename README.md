# Pimsleur Tracker

[Open the tracker](https://oushima.github.io/pimsleur-tracker/?v=2) in your browser. Choose English, Japanese or Dutch. Play the audio separately. Press **1** for a miss or **2** for a correct answer. Aim for **80%**.

![Four correct answers and one miss at 01:46](design/lesson.png)

The first answer starts the timer. Filter the log to revisit missed prompts. **Finish lesson** saves your result in this browser.

## Local development

To work on the source, use Node.js 24.

```sh
npm ci
npm run dev
```

For phone testing, use `npm run dev:lan`.

Before the first check, run `npx playwright install --only-shell chromium webkit`. Then run **`npm run check`** for formatting, lint, types, tests, a production build and Nu HTML validation.

[Mobile wireframes](design/mobile.svg) · [Desktop wireframes](design/desktop.svg) · [Notices](public/notices.txt)

Independent companion. Pimsleur® and its logo belong to their respective owners.
