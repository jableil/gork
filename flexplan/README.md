# FlexPlan

A run-first weekly training calendar for athletes who also surf, ski, bike, row, and lift. Built for improving 10K fitness and building toward a half marathon—without locking every cardio day to running. Distances and paces display in **miles** (min/mi).

## What it does

- Generates a Mon–Sun plan: **3–4 runs**, **2–3 lifts** (upper/lower or PPL), and **≥1 rest day**
- Protects a **weekend long run** by default (Saturday or Sunday)
- Lets you **flex** easy/moderate cardio into surf, ski, bike, row, or other with duration guidance
- Pulls recent activities via **Garmin Connect Personal API** (`GARMIN_PERSONAL_API_KEY`) to set easy / threshold / interval paces
- Still supports CSV upload or manual race times as fallbacks
- Exports a **manual Garmin sync checklist**, plus `.ics` calendar and JSON backup (watch push still needs the business Training API)

Plans stay in your browser (`localStorage`). The Personal API key lives only in server env / App Secrets — never in client code.

## Run locally

```bash
npm install
npm run dev -- -H 127.0.0.1 -p 43123
```

Open [http://127.0.0.1:43123](http://127.0.0.1:43123).

## Garmin Personal API

1. Create a key at [Garmin Connect → Personal API Token](https://connect.garmin.com/app/settings/personalApiToken).
2. For the published app: add `GARMIN_PERSONAL_API_KEY` under [Apps → App Secrets](https://cursor.com/dashboard/apps/security/secrets) (or the secure form in chat).
3. For local dev: put the same name in `flexplan/.env.local` (gitignored).
4. In the app → **Baseline → Personal API → Sync from Garmin**.

## Typical workflow

1. Open **Baseline** and sync from Garmin (or CSV / race times).
2. Adjust **Settings** (run/lift days, split, long-run day).
3. Use the week calendar; open a day to swap cardio or mark done.
4. When the week settles (or after a flex), open **Garmin sync**, copy the checklist into Garmin Connect → Training → Workouts, and schedule those dates on your Forerunner 970.

## Notes

- Personal API is **pull only**. Automatic watch push needs Garmin’s business Training API.
- Without the key, Sync falls back to sample activities so the UI still works.
