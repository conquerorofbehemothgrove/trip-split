"use client";

import { useState } from "react";
import { Sparkles, Plus, MapPin } from "lucide-react";
import { TripStop } from "@/types";
import { suggestStopsForRoute, SuggestedStop } from "@/lib/aiHelpers";

export function AiStopCopilot({
  stops,
  onAddSuggestedStop,
}: {
  stops: TripStop[];
  onAddSuggestedStop: (stop: SuggestedStop) => Promise<void> | void;
}) {
  const [addingName, setAddingName] = useState<string | null>(null);
  const suggestions = suggestStopsForRoute(stops);

  if (suggestions.length === 0) return null;

  const handleClick = async (stop: SuggestedStop) => {
    setAddingName(stop.name);
    try {
      await onAddSuggestedStop(stop);
    } finally {
      setAddingName(null);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#C24130]/10 text-[#C24130]">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <h3 className="font-serif-display text-lg leading-tight">
            AI Stop Copilot
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Smart detours & pitstops along your current route
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {suggestions.map((s) => (
          <div
            key={s.name}
            className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)]/60 p-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-sm font-semibold">
                  <MapPin className="h-3.5 w-3.5 text-[#C24130]" /> {s.name}
                </span>
                <span className="rounded-full bg-[#0F766E]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0F766E] dark:text-teal-300">
                  {s.tag}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {s.reason}
              </p>
            </div>

            <button
              type="button"
              disabled={addingName === s.name}
              onClick={() => handleClick(s)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#C24130] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#a93627] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {addingName === s.name ? "Adding..." : "Add"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}