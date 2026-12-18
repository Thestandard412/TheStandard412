# Standard412 Command Center

A private, installable web app (PWA) for running The Standard412 from your iPhone. Not an App Store app.
No paid APIs, no database, no subscriptions. Your data stays in your phone's browser.

## Deploy free (about 10 minutes, GitHub Pages)

1. Create a free GitHub account, then a **new repository** (name it e.g. `standard412`). Public is required for free Pages.
2. Upload every file and folder in this project (including the hidden `.github` folder) to the repo. Easiest: on the repo page choose **Add file → Upload files** and drag the unzipped folder contents in.
3. Repo **Settings → Pages → Source: Deploy from a branch → `main` / root → Save**.
4. After about a minute your URL appears: `https://YOUR-USERNAME.github.io/standard412/`
5. Repo **Settings → Actions → General → Workflow permissions → Read and write permissions → Save**.
6. Repo **Actions** tab → **Hourly Steelers news** → **Run workflow** once to fill `data/news.json`.

The page is publicly reachable by URL, but contains no personal data. Everything you enter lives only on your device. `noindex` is set so search engines skip it. Set a PIN in Settings if you want a casual screen lock.

## Install on iPhone
Open the URL in **Safari** → Share → **Add to Home Screen**. It opens full-screen like an app.

## Update the app
Upload changed files to the repo (same names). In `sw.js`, change `VERSION` (for example `s412-v2`) so phones refresh. Close and reopen the app twice.

## Back up your data
Settings → **Backup (JSON)**. Save it to Files/iCloud. **Restore backup** loads it on any device. Data is per device and per browser; Home Screen app storage is separate from Safari's, so back up before switching.

## What is automated, honestly
| Mode | What |
|---|---|
| Fully automated | GitHub Action collects Steelers headlines from public RSS feeds hourly (free; GitHub may delay runs a few minutes; scheduled runs can pause after 60 days of repo inactivity, re-enable in Actions). |
| When you open the app | Re-reads `news.json`, merges new stories, creates in-app alerts. |
| Press Run | The four agents (drafts, follow-ups, analytics review, priorities). |
| Manual | Analytics data, leads, outreach, and posting on X. |
| Needs a paid service | Phone alerts while the app is closed, direct X analytics/posting, AI-written copy on a schedule. |

Post drafts are templates you edit. For fully AI-written variations, use **Copy Claude prompt** in the Studio and paste into Claude. The Growth Scout cannot browse the web itself: use **Copy research prompt** in Partnerships, run it in Claude, paste the JSON into **Import leads**, and verify each lead.

News labels (Official / Reported / Rumor) and importance are automatic guesses from headlines and sources. Always click through and verify before posting.

## The approval rule (built into the code)
- Posts can only be marked Published if they hold an approved, unused approval. Editing an approved post cancels the approval.
- Leads can only become "Contacted" after an approved message; each approval is single-use.
- The app has no code that posts to X or sends email/DMs, so nothing can happen automatically.

## Using each section
- **Home**: stats, recommendations built from your real data, latest news, agent activity.
- **News**: filter by category, refresh, add stories by hand, tap *Draft post*.
- **Studio**: pick a type and story, generate 5 labeled variations, edit, submit for review. Copy approved posts and post on X yourself, then tap *Mark as Published*.
- **Approvals**: review everything agents propose; Approve, Reject, Edit first, or Save for later.
- **Partnerships**: CRM with 9 statuses, duplicate protection, outreach drafts (email, DM, proposal, giveaway, follow-up, sponsorship).
- **Analytics**: import X analytics CSVs or add days by hand; charts, insights, weekly/monthly reports.
- **Agents**: run agents, see what each really did.
- **Settings**: brand info, follower count, hashtags, alerts, backup/restore, CSV export, PIN.

## Files
`index.html`, `styles.css`, `core.js` (logic), `ui.js` (screens), `sw.js` (offline), `manifest.webmanifest`, `icons/`, `data/news.json`, `scripts/fetch_news.py`, `.github/workflows/news.yml`.
