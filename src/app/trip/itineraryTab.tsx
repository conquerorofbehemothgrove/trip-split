"use client";

import dynamic from "next/dynamic";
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
  arrayMove,
} from "@dnd-kit/sortable";
import { TripStop as Stop, JourneyLeg, TripMember, TravelMode } from "@/types";
import { supabase } from "@/lib/supabase";
import { geocodePlace } from "@/lib/geocode";
import { getActiveMembersForDate } from "@/lib/math";
import { SuggestedStop } from "@/lib/aiHelpers";
import { AiStopCopilot } from "@/components/trip/AiStopCopilot";
import { SortableStopRow } from "@/components/trip/SortableStopRow";
import { AddStopForm, AddStopPayload } from "@/components/trip/AddStopForm";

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

  const handleAddStop = async ({
    name,
    date,
    notes,
    insertPos,
  }: AddStopPayload) => {
    const geo = await geocodePlace(name);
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
        name,
        position: targetIndex,
        lat: geo?.lat ?? null,
        lng: geo?.lng ?? null,
        arrival_at: date ? `${date}T10:00:00Z` : null,
        notes: notes || null,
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
        action_text: `added stop "${name}" to the itinerary`,
      });
    }

    await onRefresh();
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
          <AddStopForm
            tripStartDate={tripStartDate}
            stops={sortedStops}
            isClosed={isClosed}
            onAddStop={handleAddStop}
          />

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