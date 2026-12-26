# Band Six

Ten free, full-length practice tests for the TOEFL iBT in the format used since January 2026. Each test is put together from your last results.

**Open it: https://tanzeel-a.github.io/band-six/**

Band Six is an independent practice site. It is not affiliated with or endorsed by ETS. TOEFL and TOEFL iBT are registered trademarks of ETS. All questions were written for this site; none are official.

## What it does

- **Full tests.** Reading (30 min), Listening (29 min), Writing (23 min) and Speaking (8 min), with the 12 task types of the current exam and a clock for each part.
- **Adapts to you.** Reading and Listening get harder or easier halfway through a test. The next test starts at your new level, and its texts lean toward the skills you miss. No text appears twice in your ten tests.
- **Scores.** Bands from 1 to 6 for each section, with a rough match to the old 0–120 scale, the right answer to every question and the reason for it.
- **Practice.** Short sets by task or by skill, with feedback after each answer.
- **Mistakes and words.** What you miss comes back after 1, 3, 7, 16 and 35 days. The same goes for more than 300 academic words and the words you add.
- **Accounts or no account.** Progress is saved in the browser. With an account it is also saved online and works on all your devices.
- **Works offline** after the first visit, and can be installed like an app.

Good to know:

- Scores are estimates. Writing feedback checks length, task points, structure, linking words and common errors; it cannot judge ideas the way a person can.
- Recordings are read by the voices of your device or browser.
- Speaking answers are turned into text by the browser. This works best in Chrome or Edge on a computer. In other browsers you listen back and rate yourself.

## Run it on your computer

There is nothing to install. You need Python or any other simple web server:

```bash
python3 -m http.server 8765 --directory public --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/.

With Node 22 or newer you can also run the checks and the build:

```bash
node tools/check.mjs
```

```bash
node --test tools/test.mjs
```

```bash
node tools/build.mjs
```

Every push to `main` runs all three and puts the result online (`.github/workflows/deploy.yml`).

## Where things are

| Path | What it is |
| --- | --- |
| `public/data/` | The questions. `tools/check.mjs` checks their format |
| `public/js/engine.js` | Test design, scoring, review dates |
| `public/js/runner.js` | The test and practice screens |
| `public/js/views.js`, `words.js` | All other screens |
| `public/js/store.js` | Saved progress, backups, merging two copies |
| `public/js/cloud.js` | Accounts and sync |
| `public/js/config.js` | Sign-in settings |
| `firestore.rules` | Who can read and write what online |
| `tools/build.mjs` | Builds `dist/`, the published site |

## Accounts

Accounts use [Firebase](https://firebase.google.com/) Authentication and Firestore. While `firebase` in `public/js/config.js` is `null`, the site runs without accounts and hides the sign-in buttons.

To use your own project, create one in the Firebase console with a web app, copy its settings into `config.js`, add your web address under Authentication → Settings → Authorized domains, and run:

```bash
firebase deploy --only auth,firestore --project YOUR-PROJECT-ID
```

The values in `config.js` are not secrets. They only name the project. What each person can read and write is decided by `firestore.rules`: only their own data.

To try accounts on your computer without a project, start the sign-in emulator and the small stand-in database in two terminals:

```bash
firebase emulators:start --only auth --project demo-band-six
```

```bash
node tools/fake-cloud.mjs
```

Then open the local site, run `localStorage.setItem('bandsix.emulator', '1')` in the browser console, and reload.

## Privacy

No ads and no analytics. The [privacy page](https://tanzeel-a.github.io/band-six/#privacy) lists everything that is stored or sent.
