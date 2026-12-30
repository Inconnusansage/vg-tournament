# VG Music Tournament: setup guide

Your 4,876 songs in groups of 96 and 100. Each player picks a favourite in every duel until one champion is left. That's 4,735 duels per player.

- **Accounts:** username + password. Firebase never stores the username itself, only a scrambled ID made from it.
- **Progress:** encrypted in the browser with the player's own password before it's saved. Nobody can read it, not you and not Firebase. Nobody can reset a forgotten password either.
- **Round 1 match-ups:** stored encrypted in `data/bracket.enc.json`. Browsing the GitHub code doesn't show them. The key to unlock them sits in Firebase and only logged-in players can read it.
- **Updating the code on GitHub never deletes progress.** Progress lives in Firebase, and picks are saved by "which songs were in the duel", not by duel position.
- **Dark mode:** use the ☀/☾ button at the top. The site remembers the choice.

> Right now `data/bracket.enc.json` is a **random placeholder** so you can test the site. Once the real match-ups are done, I'll give you a new `bracket.enc.json` and a new key.

---

## 1. Create the Firebase project (about 10 minutes)

1. Go to https://console.firebase.google.com and click **Create a project**. Pick any name, like `vg-tournament`. Google Analytics isn't needed.
2. **Turn on accounts:** go to **Build → Authentication → Get started → Sign-in method → Email/Password**. Turn on the first switch (not "Email link") and click **Save**.
   - Players never type an email. The site makes a hidden one from the username.
3. **Create the database:** go to **Build → Realtime Database → Create Database**.
   - Location: **Belgium (europe-west1)**.
   - Start in **locked mode**.
4. **Set the rules:** in the database, open the **Rules** tab. Delete everything there and paste the content of `database.rules.json`, then click **Publish**.
5. **Add the bracket key:** in the database, open the **Data** tab.
   - Hover over the top line and click **+**.
   - Name: `config`, then click **+** again inside it.
   - Name: `bracketKey`. Value: the key I give you (for the placeholder, it's in my message).
   - Click **Add**.
6. **Get the web config:** go to **⚙ Project settings → Your apps → Web (</>)**. Give it any nickname (no Hosting needed) and click **Register app**.
   - Copy the values from `firebaseConfig` into `js/firebase-config.js`, replacing `PASTE_YOUR_API_KEY` and the empty fields.
   - `databaseURL` must be filled in. It looks like `https://...europe-west1.firebasedatabase.app`.

## 2. Put it on GitHub Pages

1. Create a new repository on GitHub, for example `vg-tournament`.
2. Upload **everything in this folder**: `index.html`, `css/`, `js/`, `data/`, `database.rules.json`, `README.md`.
3. Go to **Settings → Pages → Branch: main / (root) → Save**. After a minute, the site is at `https://YOURNAME.github.io/vg-tournament/`.
4. Back in Firebase, go to **Authentication → Settings → Authorized domains → Add domain** and add `YOURNAME.github.io`.

## 3. Test it

Open the site, create an account, pick a few duels, and log off. Log back in: your picks should still be there.

If the "Demo mode" line still shows under the login box, `js/firebase-config.js` isn't filled in correctly.

---

## Updating later

- **Changing the design or code:** upload the new files to GitHub. Progress isn't touched.
- **New match-ups:** replace `data/bracket.enc.json` and put the new key in Firebase (`config → bracketKey`).
  - Picks from duels that still exist are kept.
  - Only changed duels are asked again.
- **Never upload a `BRACKET-KEY.txt` file to GitHub.** It would let anyone unlock the match-ups.

## Files

| File | What it is |
|---|---|
| `index.html`, `css/style.css` | The page and its look (light + dark) |
| `js/app.js` | Login, duels, saving, undo |
| `js/engine.js` | Tournament rules (groups of 96/100, 1v1v1s, final stage) |
| `js/crypto.js` | Encryption |
| `js/backend.js` | Firebase connection (or demo mode when no config is set) |
| `js/firebase-config.js` | **Your Firebase config goes here** |
| `data/songs.js` | The 4,876 songs (number, game, title, YouTube link) |
| `data/bracket.enc.json` | Round 1 match-ups, encrypted |
| `database.rules.json` | Firebase rules: each player can only read/write their own progress |
