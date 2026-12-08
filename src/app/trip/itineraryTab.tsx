"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { TripStop as Stop, JourneyLeg, TripMember, TravelMode } from "@/types";
import { supabase } from "@/lib/supabase";
import { geocodePlace } from "@/lib/geocode";
import { getActiveMembersForDate } from "@/lib/math";
import { SuggestedStop } from "@/lib/aiHelpers";
import { AiStopCopilot } from "@/components/trip/AiStopCopilot";
import { GripVertical, Plus, Trash2, MapPin, Clock } from "lucide-react";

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

const TripMap = dynamic(() => import("./tripMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[340px] items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)] text-sm text-[var(--text-secondary)]">
      Loading interactive map...
    </div>
  ),
});

interface ItineraryTabProps {
  tripId: string;
  tripStartDate: string;
  actorName: string;
  stops: Stop[];
  legs: JourneyLeg[];
  members: TripMember[];
  isClosed: boolean;
  onRefresh: () => Promise<void>;
}

function SortableStopRow({
  stop,
  index,
  nextStop,
  leg,
  activeLegMembers,
  prevLegMemberIds,
  isClosed,
  onChangeMode,
  onDelete,
}: {
  stop: Stop;
  index: number;
  nextStop?: Stop;
  leg?: JourneyLeg;
  activeLegMembers: TripMember[];
  prevLegMemberIds: string[];
  isClosed: boolean;
  onChangeMode: (fromId: string, toId: string, mode: TravelMode) => void;
  onDelete: (stopId: string) => void;
}) {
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

export function ItineraryTab({
  tripId,
  tripStartDate,
  actorName,
  stops,
  legs,
  members,
  isClosed,
  onRefresh,
}: ItineraryTabProps) {
  const [newStopName, setNewStopName] = useState("");
  const [newStopDate, setNewStopDate] = useState(tripStartDate);
  const [newStopNotes, setNewStopNotes] = useState("");
  const [insertPos, setInsertPos] = useState<string>("end");
  const [adding, setAdding] = useState(false);

  const sortedStops = [...stops].sort((a, b) => a.position - b.position);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const rebuildLegs = async (
    orderedStops: Stop[],
    existingLegs: JourneyLeg[],
  ) => {
    await supabase.from("journey_legs").delete().eq("trip_id", tripId);
    if (orderedStops.length < 2) return;

    const newLegs = [];
    for (let i = 0; i < orderedStops.length - 1; i++) {
      const from = orderedStops[i];
      const to = orderedStops[i + 1];
      const prev = existingLegs.find(
        (l) => l.from_stop_id === from.id && l.to_stop_id === to.id,
      );
      newLegs.push({
        trip_id: tripId,
        from_stop_id: from.id,
        to_stop_id: to.id,
        travel_mode: prev?.travel_mode || "car",
      });
    }
    await supabase.from("journey_legs").insert(newLegs);
  };

  const handleAddStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStopName.trim()) return;
    setAdding(true);

    try {
      const geo = await geocodePlace(newStopName);
      const targetIndex =
        insertPos === "end"
          ? sortedStops.length
          : Math.min(Number(insertPos), sortedStops.length);

      for (let i = sortedStops.length - 1; i >= targetIndex; i--) {
        await supabase
          .from("stops")
          .update({ position: i + 1 })
          .eq("id", sortedStops[i].id);
      }

      const { data: inserted } = await supabase
        .from("stops")
        .insert({
          trip_id: tripId,
          name: newStopName.trim(),
          position: targetIndex,
          lat: geo?.lat ?? null,
          lng: geo?.lng ?? null,
          arrival_at: newStopDate ? `${newStopDate}T10:00:00Z` : null,
          notes: newStopNotes.trim() || null,
        })
        .select()
        .single();

      if (inserted) {
        const updatedList = [...sortedStops];
        updatedList.splice(targetIndex, 0, inserted);
        await rebuildLegs(updatedList, legs);
        await supabase.from("trip_activity").insert({
          trip_id: tripId,
          actor_name: actorName,
          action_text: `added stop "${newStopName.trim()}" to the itinerary`,
        });
      }

      setNewStopName("");
      setNewStopNotes("");
      setInsertPos("end");
      await onRefresh();
    } finally {
      setAdding(false);
    }
  };

  const handleAddSuggestedStop = async (s: SuggestedStop) => {
    const { data: inserted } = await supabase
      .from("stops")
      .insert({
        trip_id: tripId,
        name: s.name,
        position: sortedStops.length,
        lat: s.lat,
        lng: s.lng,
        arrival_at: tripStartDate ? `${tripStartDate}T10:00:00Z` : null,
        notes: s.reason,
      })
      .select()
      .single();

    if (inserted) {
      const updatedList = [...sortedStops, inserted];
      await rebuildLegs(updatedList, legs);
      await supabase.from("trip_activity").insert({
        trip_id: tripId,
        actor_name: actorName,
        action_text: `added AI-suggested stop "${s.name}" to the itinerary`,
      });
    }
    await onRefresh();
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = sortedStops.findIndex((s) => s.id === active.id);
    const newIndex = sortedStops.findIndex((s) => s.id === over.id);
    const reordered = arrayMove(sortedStops, oldIndex, newIndex);

    await Promise.all(
      reordered.map((s, idx) =>
        supabase.from("stops").update({ position: idx }).eq("id", s.id),
      ),
    );
    await rebuildLegs(reordered, legs);
    await onRefresh();
  };

  const handleChangeMode = async (
    fromId: string,
    toId: string,
    mode: TravelMode,
  ) => {
    const existing = legs.find(
      (l) => l.from_stop_id === fromId && l.to_stop_id === toId,
    );
    if (existing) {
      await supabase
        .from("journey_legs")
        .update({ travel_mode: mode })
        .eq("id", existing.id);
    } else {
      await supabase.from("journey_legs").insert({
        trip_id: tripId,
        from_stop_id: fromId,
        to_stop_id: toId,
        travel_mode: mode,
      });
    }
    await onRefresh();
  };

  const handleDeleteStop = async (stopId: string) => {
    if (sortedStops.length <= 2) {
      alert("A trip needs at least 2 stops (origin and destination).");
      return;
    }
    await supabase.from("stops").delete().eq("id", stopId);
    const remaining = sortedStops.filter((s) => s.id !== stopId);
    await Promise.all(
      remaining.map((s, idx) =>
        supabase.from("stops").update({ position: idx }).eq("id", s.id),
      ),
    );
    await rebuildLegs(remaining, legs);
    await onRefresh();
  };

  const legMembersList = sortedStops.map((stop) => {
    const refDate =
      stop.departure_at || stop.arrival_at || `${tripStartDate}T00:00:00Z`;
    const active = getActiveMembersForDate(members, refDate);
    return active.length > 0 ? active : members;
  });

  return (
    <div className="space-y-6">
      <TripMap stops={sortedStops} legs={legs} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif-display text-xl">
              Multi-Stop Journey Timeline
            </h2>
            <span className="text-xs text-[var(--text-secondary)]">
              Drag stops to reorder · Avatars show who’s on each leg
            </span>
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={sortedStops.map((s) => s.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-1">
                {sortedStops.map((stop, idx) => {
                  const nextStop = sortedStops[idx + 1];
                  const leg = nextStop
                    ? legs.find(
                        (l) =>
                          l.from_stop_id === stop.id &&
                          l.to_stop_id === nextStop.id,
                      )
                    : undefined;
                  const activeForLeg = nextStop
                    ? legMembersList[idx + 1]
                    : legMembersList[idx];
                  const prevIds =
                    idx > 0 ? legMembersList[idx].map((m) => m.id) : [];

                  return (
                    <SortableStopRow
                      key={stop.id}
                      stop={stop}
                      index={idx}
                      nextStop={nextStop}
                      leg={leg}
                      activeLegMembers={activeForLeg}
                      prevLegMemberIds={prevIds}
                      isClosed={isClosed}
                      onChangeMode={handleChangeMode}
                      onDelete={handleDeleteStop}
                    />
                  );
                })}
              </div>
            </SortableContext>
          </DndContext>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
            <h3 className="font-serif-display text-xl">Add or Insert a Stop</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Add a detour mid-trip—it auto-pins on the map and updates travel
              legs.
            </p>

            <form onSubmit={handleAddStop} className="mt-4 space-y-3">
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
                  value={newStopName}
                  onChange={(e) => setNewStopName(e.target.value)}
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
                    value={newStopDate}
                    onChange={(e) => setNewStopDate(e.target.value)}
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
                    {sortedStops.map((s, idx) => (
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
                  value={newStopNotes}
                  onChange={(e) => setNewStopNotes(e.target.value)}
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

          {!isClosed && (
            <AiStopCopilot
              stops={sortedStops}
              onAddSuggestedStop={handleAddSuggestedStop}
            />
          )}
        </div>
      </div>
    </div>
  );
}