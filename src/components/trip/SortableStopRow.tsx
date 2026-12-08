"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { TripStop as Stop, JourneyLeg, TripMember, TravelMode } from "@/types";
import { GripVertical, Trash2, MapPin, Clock } from "lucide-react";

const TRAVEL_MODE_STYLES: Record<
  TravelMode,
  { label: string; color: string; dashArray?: string }
> = {
  flight: { label: "Flight", color: "#4F46E5", dashArray: "10, 8" },
  train: { label: "Train", color: "#C24130", dashArray: "14, 4, 2, 4" },
  car: { label: "Car / Cab", color: "#0F766E" },
  bus: { label: "Bus", color: "#A85D00", dashArray: "6, 6" },
  bike: { label: "Bike / 2W", color: "#059669", dashArray: "2, 6" },
  walking: { label: "Walking", color: "#64748B", dashArray: "1, 4" },
};

interface SortableStopRowProps {
  stop: Stop;
  index: number;
  nextStop?: Stop;
  leg?: JourneyLeg;
  activeLegMembers: TripMember[];
  prevLegMemberIds: string[];
  isClosed: boolean;
  onChangeMode: (fromId: string, toId: string, mode: TravelMode) => void;
  onDelete: (stopId: string) => void;
}

export function SortableStopRow({
  stop,
  index,
  nextStop,
  leg,
  activeLegMembers,
  prevLegMemberIds,
  isClosed,
  onChangeMode,
  onDelete,
}: SortableStopRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({
      id: stop.id,
      disabled: isClosed,
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const newlyJoined = activeLegMembers.filter(
    (m) => index > 0 && !prevLegMemberIds.includes(m.id),
  );
  const modeStyle = TRAVEL_MODE_STYLES[leg?.travel_mode || "car"];

  return (
    <div ref={setNodeRef} style={style}>
      <div className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 shadow-sm">
        <div className="flex items-start gap-3">
          {!isClosed && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              title="Drag to reorder"
              aria-label={`Reorder ${stop.name}`}
              className="mt-1 cursor-grab text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:cursor-grabbing"
            >
              <GripVertical className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#C24130] text-xs font-bold text-white">
            {index + 1}
          </div>
          <div>
            <h3 className="font-serif-display text-lg leading-snug">
              {stop.name}
            </h3>
            <div className="mt-1 flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
              {stop.arrival_at && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                  {stop.arrival_at.slice(0, 10)}
                </span>
              )}
              {stop.lat && stop.lng && (
                <span className="inline-flex items-center gap-1">
                  <MapPin
                    className="h-3.5 w-3.5 text-[#0F766E]"
                    aria-hidden="true"
                  />{" "}
                  Mapped
                </span>
              )}
            </div>
            {stop.notes && (
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                {stop.notes}
              </p>
            )}
          </div>
        </div>

        {!isClosed && (
          <button
            type="button"
            onClick={() => onDelete(stop.id)}
            title="Remove stop"
            aria-label={`Remove ${stop.name}`}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {nextStop && (
        <div className="ml-6 border-l-2 border-dashed border-[var(--border-color)] py-3 pl-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: modeStyle.color }}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold">
                {stop.name} → {nextStop.name}
              </span>

              <select
                disabled={isClosed}
                aria-label={`Travel mode from ${stop.name} to ${nextStop.name}`}
                value={leg?.travel_mode || "car"}
                onChange={(e) =>
                  onChangeMode(
                    stop.id,
                    nextStop.id,
                    e.target.value as TravelMode,
                  )
                }
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2 py-1 text-xs font-medium outline-none"
              >
                {(Object.keys(TRAVEL_MODE_STYLES) as TravelMode[]).map((m) => (
                  <option key={m} value={m}>
                    {TRAVEL_MODE_STYLES[m].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex -space-x-1.5">
                {activeLegMembers.map((m) => (
                  <div
                    key={m.id}
                    title={`${m.display_name} (active on this leg)`}
                    className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--bg-card)] bg-[#0F766E] text-[10px] font-bold text-white"
                  >
                    {m.display_name.charAt(0).toUpperCase()}
                  </div>
                ))}
              </div>
              <span className="text-[11px] text-[var(--text-secondary)]">
                {newlyJoined.length > 0
                  ? `${newlyJoined.map((m) => m.display_name).join(", ")} joins here`
                  : activeLegMembers.map((m) => m.display_name).join(", ")}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}