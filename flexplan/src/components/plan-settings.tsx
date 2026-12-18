"use client";

import type { WeekPreferences } from "@/lib/types";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

interface PlanSettingsProps {
  preferences: WeekPreferences;
  onChange: (prefs: WeekPreferences) => void;
  onRegenerate: () => void;
  onReset: () => void;
}

export function PlanSettings({
  preferences,
  onChange,
  onRegenerate,
  onReset,
}: PlanSettingsProps) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-[family-name:var(--font-display)] text-2xl text-slate-950">
          Week shape
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Running stays the priority. Lifting is upper/lower by default so two
          solid sessions still cover you on busy weeks. Changing run/lift counts
          or split rebuilds the week and clears flex swaps—use Rebuild only when
          you want a fresh template.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Run days">
          <Segmented
            value={preferences.runDays}
            options={[
              { value: 3, label: "3" },
              { value: 4, label: "4" },
            ]}
            onChange={(runDays) => onChange({ ...preferences, runDays })}
          />
        </Field>
        <Field label="Lift days">
          <Segmented
            value={preferences.liftDays}
            options={[
              { value: 2, label: "2" },
              { value: 3, label: "3" },
            ]}
            onChange={(liftDays) => onChange({ ...preferences, liftDays })}
          />
        </Field>
        <Field label="Lift split">
          <Segmented
            value={preferences.liftSplit}
            options={[
              { value: "upper-lower", label: "Upper / Lower" },
              { value: "push-pull-legs", label: "PPL" },
            ]}
            onChange={(liftSplit) => onChange({ ...preferences, liftSplit })}
          />
        </Field>
        <Field label="Long run day">
          <Segmented
            value={preferences.longRunDay}
            options={[
              { value: 5, label: "Saturday" },
              { value: 6, label: "Sunday" },
            ]}
            onChange={(longRunDay) =>
              onChange({ ...preferences, longRunDay })
            }
          />
        </Field>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-white/70 px-4 py-3">
        <input
          type="checkbox"
          className="mt-1"
          checked={preferences.protectLongRun}
          onChange={(e) =>
            onChange({ ...preferences, protectLongRun: e.target.checked })
          }
        />
        <span>
          <span className="block text-sm font-semibold text-slate-900">
            Protect long run from flex swaps
          </span>
          <span className="mt-0.5 block text-xs text-slate-500">
            Keeps Saturday/Sunday endurance work as running unless you turn this
            off for a travel or conditions week.
          </span>
        </span>
      </label>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={onRegenerate}>
          Regenerate this week
        </Button>
        <Button type="button" variant="outline" onClick={onReset}>
          Reset all local data
        </Button>
      </div>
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
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            className={
              active
                ? "rounded-full bg-teal-800 px-3 py-1.5 text-sm font-medium text-white"
                : "rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:border-teal-600/40"
            }
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
