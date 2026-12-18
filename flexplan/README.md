# FlexPlan

A run-first weekly training calendar for athletes who also surf, ski, bike, row, and lift. Built for improving 10K fitness and building toward a half marathon—without locking every cardio day to running.

## What it does

- Generates a Mon–Sun plan: **3–4 runs**, **2–3 lifts** (upper/lower or PPL), and **≥1 rest day**
- Protects a **weekend long run** by default (Saturday or Sunday)
- Lets you **flex** easy/moderate cardio into surf, ski, bike, row, or other with duration guidance
- Imports a **Garmin Connect activities CSV** (or manual race times) to set easy / threshold / interval paces
- Exports a **manual Garmin sync checklist**, plus `.ics` calendar and JSON backup

Data stays in your browser (`localStorage`). CSV imports are parsed locally.

## Run locally

```bash
npm install
npm run dev -- -H 127.0.0.1 -p 43123
```

Open [http://127.0.0.1:43123](http://127.0.0.1:43123).

## Typical workflow

1. Open **Baseline** and upload a Garmin Connect activities CSV (or enter 5K/10K times).
2. Adjust **Settings** (run/lift days, split, long-run day).
3. Use the week calendar; open a day to swap cardio or mark done.
4. When the week settles (or after a flex), open **Garmin sync**, copy the checklist into Garmin Connect → Training → Workouts, and schedule those dates on your Forerunner 970.

## Notes

- Automatic watch push needs Garmin’s Training API / developer program. This version assumes **manual weekly sync**, which matches a flexible multi-sport schedule well.
- Sample baseline and sample CSV are included so you can explore before importing your own data.
