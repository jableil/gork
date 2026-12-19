"use client";

import { useEffect, useState } from "react";
import type { FitnessBaseline } from "@/lib/types";
import {
  SAMPLE_GARMIN_CSV,
  parseGarminCsv,
} from "@/lib/garmin/parse-csv";
import {
  buildBaselineFromManual,
  formatRaceTime,
  parsePacePerKm,
  parseRaceTime,
} from "@/lib/training/paces";
import { formatDuration, formatPace } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface GarminImportProps {
  baseline: FitnessBaseline;
  onBaseline: (baseline: FitnessBaseline) => void;
}

export function GarminImport({ baseline, onBaseline }: GarminImportProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [fiveK, setFiveK] = useState(
    baseline.recent5kSeconds ? formatRaceTime(baseline.recent5kSeconds) : "",
  );
  const [tenK, setTenK] = useState(
    baseline.recent10kSeconds ? formatRaceTime(baseline.recent10kSeconds) : "",
  );
  const [easyPace, setEasyPace] = useState("");
  const [easyHr, setEasyHr] = useState(
    baseline.avgEasyHr?.toString() ?? "",
  );
  const [hardHr, setHardHr] = useState(
    baseline.avgHardHr?.toString() ?? "",
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/api/garmin/status")
      .then((r) => r.json())
      .then((data: { configured?: boolean }) => {
        if (!cancelled) setConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (!cancelled) setConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function syncFromApi() {
    setError(null);
    setMessage(null);
    setSyncing(true);
    try {
      const res = await fetch("/api/garmin/sync", { method: "POST" });
      const data = (await res.json()) as {
        baseline?: FitnessBaseline;
        summary?: string;
        usingSample?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Garmin sync failed");
      }
      if (!data.baseline) throw new Error("No baseline returned");
      onBaseline(data.baseline);
      const paceNote = `Week run targets now use easy ${formatPace(data.baseline.zones.easy)}${
        data.baseline.weeklyRunMinutes
          ? ` and about ${formatDuration(data.baseline.weeklyRunMinutes)} of recent weekly running`
          : ""
      }.`;
      setMessage(
        data.usingSample
          ? `${data.summary ?? "Sample data loaded."} ${paceNote}`
          : `${data.summary ?? "Synced from Garmin."} ${paceNote}`,
      );
      setConfigured(!data.usingSample);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Garmin sync failed");
    } finally {
      setSyncing(false);
    }
  }

  function handleFile(file: File) {
    setError(null);
    setMessage(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? "");
        const result = parseGarminCsv(text);
        onBaseline(result.baseline);
        setMessage(result.summary);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not parse CSV");
      }
    };
    reader.readAsText(file);
  }

  function loadSample() {
    try {
      const result = parseGarminCsv(SAMPLE_GARMIN_CSV);
      onBaseline(result.baseline);
      setMessage(`${result.summary} (sample data)`);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sample import failed");
    }
  }

  function saveManual() {
    setError(null);
    const next = buildBaselineFromManual({
      recent5kSeconds: parseRaceTime(fiveK),
      recent10kSeconds: parseRaceTime(tenK),
      easyPaceSecPerKm: parsePacePerKm(easyPace),
      avgEasyHr: easyHr ? Number(easyHr) : undefined,
      avgHardHr: hardHr ? Number(hardHr) : undefined,
    });
    onBaseline(next);
    setMessage("Baseline saved from manual entry. Week paces refreshed.");
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-[family-name:var(--font-display)] text-2xl text-slate-950">
          Fitness baseline
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Pull recent activities with your Garmin Personal API key, upload a
          CSV, or enter race times. Paces update without wiping flex swaps.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-900/[0.04] p-4 sm:grid-cols-4">
        <Stat label="Easy pace" value={formatPace(baseline.zones.easy)} />
        <Stat
          label="Threshold"
          value={formatPace(baseline.zones.threshold)}
        />
        <Stat
          label="Easy HR cap"
          value={baseline.zones.easyHr ? `≤ ${baseline.zones.easyHr}` : "—"}
        />
        <Stat label="Source" value={sourceLabel(baseline.source)} />
      </div>

      <Tabs defaultValue="api">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="api">Personal API</TabsTrigger>
          <TabsTrigger value="garmin">CSV</TabsTrigger>
          <TabsTrigger value="manual">Manual</TabsTrigger>
        </TabsList>
        <TabsContent value="api" className="space-y-3 pt-3">
          <p className="text-sm text-slate-600">
            Uses <code className="text-xs">GARMIN_PERSONAL_API_KEY</code> on the
            server to pull the last ~60 days of activities and derive training
            paces. Pull only — this does not push workouts to your watch.
          </p>
          <p className="text-xs text-slate-500">
            Key status:{" "}
            {configured === null
              ? "checking…"
              : configured
                ? "configured"
                : "not set yet — locally use flexplan/.env.local; for the published app, update App Secrets"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={syncFromApi} disabled={syncing}>
              {syncing ? "Syncing…" : "Sync from Garmin"}
            </Button>
            <Button type="button" variant="outline" onClick={loadSample}>
              Load sample data
            </Button>
          </div>
        </TabsContent>
        <TabsContent value="garmin" className="space-y-3 pt-3">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
            <li>Open Garmin Connect on the web</li>
            <li>Go to Activities and export CSV for recent weeks</li>
            <li>Upload the file here (stays in your browser)</li>
          </ol>
          <Input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </TabsContent>
        <TabsContent value="manual" className="space-y-3 pt-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Recent 5K (mm:ss)">
              <Input
                placeholder="28:00"
                value={fiveK}
                onChange={(e) => setFiveK(e.target.value)}
              />
            </Field>
            <Field label="Recent 10K (mm:ss)">
              <Input
                placeholder="54:30"
                value={tenK}
                onChange={(e) => setTenK(e.target.value)}
              />
            </Field>
            <Field label="Easy pace (min/mi)">
              <Input
                placeholder="9:30"
                value={easyPace}
                onChange={(e) => setEasyPace(e.target.value)}
              />
            </Field>
            <Field label="Avg easy HR">
              <Input
                placeholder="142"
                value={easyHr}
                onChange={(e) => setEasyHr(e.target.value)}
              />
            </Field>
            <Field label="Avg hard HR">
              <Input
                placeholder="168"
                value={hardHr}
                onChange={(e) => setHardHr(e.target.value)}
              />
            </Field>
          </div>
          <Button type="button" onClick={saveManual}>
            Save baseline
          </Button>
        </TabsContent>
      </Tabs>

      {message && (
        <p className="rounded-xl bg-teal-50 px-3 py-2 text-sm text-teal-950">
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {baseline.notes && (
        <p className="text-xs text-slate-500">{baseline.notes}</p>
      )}
    </div>
  );
}

function sourceLabel(source: FitnessBaseline["source"]): string {
  switch (source) {
    case "garmin-api":
      return "Garmin API";
    case "garmin-csv":
      return "Garmin CSV";
    case "manual":
      return "Manual";
    default:
      return "Sample";
  }
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
        {label}
      </p>
      <p className="mt-1 font-[family-name:var(--font-display)] text-lg text-slate-900">
        {value}
      </p>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
