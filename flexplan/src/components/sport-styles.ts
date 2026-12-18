import type { SportKind } from "@/lib/types";

export const sportAccent: Record<
  SportKind,
  { bar: string; chip: string; soft: string }
> = {
  run: {
    bar: "bg-teal-600",
    chip: "bg-teal-600/15 text-teal-900 border-teal-700/20",
    soft: "from-teal-500/15 to-transparent",
  },
  lift: {
    bar: "bg-amber-600",
    chip: "bg-amber-600/15 text-amber-950 border-amber-700/20",
    soft: "from-amber-500/15 to-transparent",
  },
  surf: {
    bar: "bg-sky-600",
    chip: "bg-sky-600/15 text-sky-950 border-sky-700/20",
    soft: "from-sky-500/15 to-transparent",
  },
  ski: {
    bar: "bg-indigo-500",
    chip: "bg-indigo-500/15 text-indigo-950 border-indigo-600/20",
    soft: "from-indigo-400/15 to-transparent",
  },
  bike: {
    bar: "bg-lime-600",
    chip: "bg-lime-600/15 text-lime-950 border-lime-700/20",
    soft: "from-lime-500/15 to-transparent",
  },
  row: {
    bar: "bg-cyan-700",
    chip: "bg-cyan-700/15 text-cyan-950 border-cyan-800/20",
    soft: "from-cyan-600/15 to-transparent",
  },
  rest: {
    bar: "bg-stone-400",
    chip: "bg-stone-400/15 text-stone-700 border-stone-500/20",
    soft: "from-stone-400/10 to-transparent",
  },
  other: {
    bar: "bg-orange-500",
    chip: "bg-orange-500/15 text-orange-950 border-orange-600/20",
    soft: "from-orange-400/15 to-transparent",
  },
};
