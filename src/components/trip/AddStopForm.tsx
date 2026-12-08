"use client";

import { useState } from "react";
import { TripStop as Stop } from "@/types";
import { Plus } from "lucide-react";

export interface AddStopPayload {
  name: string;
  date: string;
  notes: string;
  insertPos: string;
}

interface AddStopFormProps {
  tripStartDate: string;
  stops: Stop[];
  isClosed: boolean;
  onAddStop: (payload: AddStopPayload) => Promise<void>;
}

export function AddStopForm({
  tripStartDate,
  stops,
  isClosed,
  onAddStop,
}: AddStopFormProps) {
  const [name, setName] = useState("");
  const [date, setDate] = useState(tripStartDate);
  const [notes, setNotes] = useState("");
  const [insertPos, setInsertPos] = useState("end");
  const [adding, setAdding] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);

    try {
      await onAddStop({
        name: name.trim(),
        date,
        notes: notes.trim(),
        insertPos,
      });
      setName("");
      setNotes("");
      setInsertPos("end");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
      <h3 className="font-serif-display text-xl">Add or Insert a Stop</h3>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">
        Add a detour mid-trip—it auto-pins on the map and updates travel legs.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label
            htmlFor="stop-name"
            className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
          >
            City / Location Name
          </label>
          <input
            id="stop-name"
            required
            disabled={isClosed}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Jodhpur"
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm outline-none focus:border-[#C24130]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="stop-date"
              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Date
            </label>
            <input
              id="stop-date"
              type="date"
              disabled={isClosed}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2 text-xs outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="stop-position"
              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Insert Position
            </label>
            <select
              id="stop-position"
              disabled={isClosed}
              value={insertPos}
              onChange={(e) => setInsertPos(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs outline-none"
            >
              <option value="end">At the end</option>
              {stops.map((s, idx) => (
                <option key={s.id} value={idx}>
                  Before {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="stop-notes"
            className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
          >
            Notes (Optional)
          </label>
          <input
            id="stop-notes"
            disabled={isClosed}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Mehrangarh Fort & Blue City walk"
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={adding || isClosed}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#C24130] py-2.5 text-sm font-semibold text-white transition hover:bg-[#a93627] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {adding ? "Pinning Stop..." : "Add Stop to Route"}
        </button>
      </form>
    </div>
  );
}