"use client";

import { useState } from "react";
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
import { formatPace } from "@/lib/utils";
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
          Import a Garmin Connect activities CSV, or enter race times. We update
          paces and heart-rate targets on this week without wiping flex swaps.
          Use Rebuild week in Settings if you want a fresh template from the new
          baseline.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-900/[0.04] p-4 sm:grid-cols-4">
        <Stat label="Easy pace" value={formatPace(baseline.zones.easy)} />
        <Stat
          label="Threshold"
          value={formatPace(baseline.zones.threshold)}
        />
        <Stat
          label="Easy HR"
          value={baseline.zones.easyHr ? `${baseline.zones.easyHr}` : "—"}
        />
        <Stat
          label="Source"
          value={
            baseline.source === "garmin-csv"
              ? "Garmin CSV"
              : baseline.source === "manual"
                ? "Manual"
                : "Sample"
          }
        />
      </div>

      <Tabs defaultValue="garmin">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="garmin">Garmin CSV</TabsTrigger>
          <TabsTrigger value="manual">Manual</TabsTrigger>
        </TabsList>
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
          <Button type="button" variant="outline" onClick={loadSample}>
            Load sample Garmin CSV
          </Button>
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
            <Field label="Easy pace (min/km)">
              <Input
                placeholder="5:50"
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
