"use client";

import { use, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase, ensureAnonymousAuth } from "@/lib/supabase";
import {
  Trip,
  TripMember,
  Stop,
  JourneyLeg,
  Expense,
  Settlement,
  TripActivity,
  JoinRequest,
} from "@/types";
import { OverviewTab } from "@/app/trip/overviewTab";
import { ItineraryTab } from "@/app/trip/itineraryTab";
import { ExpensesTab } from "@/components/trip/ExpensesTab";
import { MembersTab } from "@/components/trip/MembersTab";
import { SettlementTab } from "@/components/trip/SettlementTab";
import {
  LayoutDashboard,
  Map,
  Receipt,
  Users,
  CheckCircle2,
  Calendar,
  ArrowLeft,
  UserCheck,
} from "lucide-react";

type TabId = "overview" | "itinerary" | "expenses" | "members" | "settlement";

export default function TripWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: tripId } = use(params);

  const [tab, setTab] = useState<TabId>("overview");
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<TripMember[]>([]);
  const [stops, setStops] = useState<Stop[]>([]);
  const [legs, setLegs] = useState<JourneyLeg[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [activities, setActivities] = useState<TripActivity[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [demoActiveMemberId, setDemoActiveMemberId] = useState<string | null>(
    null,
  );
  const [loading, setLoading] = useState(true);

  const fetchTripData = useCallback(async () => {
    const [
      { data: tripData },
      { data: memberData },
      { data: stopData },
      { data: legData },
      { data: expenseData },
      { data: settlementData },
      { data: activityData },
      { data: reqData },
    ] = await Promise.all([
      supabase.from("trips").select("*").eq("id", tripId).single(),
      supabase
        .from("trip_members")
        .select("*")
        .eq("trip_id", tripId)
        .order("joined_at"),
      supabase
        .from("stops")
        .select("*")
        .eq("trip_id", tripId)
        .order("position"),
      supabase.from("journey_legs").select("*").eq("trip_id", tripId),
      supabase
        .from("expenses")
        .select("*, expense_shares(*)")
        .eq("trip_id", tripId)
        .order("expense_date", { ascending: false }),
      supabase.from("settlements").select("*").eq("trip_id", tripId),
      supabase
        .from("trip_activity")
        .select("*")
        .eq("trip_id", tripId)
        .order("created_at", { ascending: false }),
      supabase
        .from("join_requests")
        .select("*")
        .eq("trip_id", tripId)
        .order("created_at", { ascending: false }),
    ]);

    setTrip(tripData || null);
    setMembers(memberData || []);
    setStops(stopData || []);
    setLegs(legData || []);
    setExpenses(expenseData || []);
    setSettlements(settlementData || []);
    setActivities(activityData || []);
    setJoinRequests(reqData || []);
    setLoading(false);
  }, [tripId]);

  useEffect(() => {
    (async () => {
      try {
        const uid = await ensureAnonymousAuth();
        setCurrentUserId(uid);
      } catch {
        // Continue in read-only mode if auth fails
      }
      await fetchTripData();
    })();
  }, [fetchTripData]);

  useEffect(() => {
    const channel = supabase
      .channel(`trip-workspace-${tripId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trips",
          filter: `id=eq.${tripId}`,
        },
        fetchTripData,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trip_members",
          filter: `trip_id=eq.${tripId}`,
        },
        fetchTripData,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "stops",
          filter: `trip_id=eq.${tripId}`,
        },
        fetchTripData,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "journey_legs",
          filter: `trip_id=eq.${tripId}`,
        },
        fetchTripData,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "expenses",
          filter: `trip_id=eq.${tripId}`,
        },
        fetchTripData,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "settlements",
          filter: `trip_id=eq.${tripId}`,
        },
        fetchTripData,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trip_activity",
          filter: `trip_id=eq.${tripId}`,
        },
        fetchTripData,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "join_requests",
          filter: `trip_id=eq.${tripId}`,
        },
        fetchTripData,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tripId, fetchTripData]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-[var(--text-secondary)]">
        Loading your Wayza workspace...
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-serif-display text-3xl">Trip not found</h1>
        <Link
          href="/"
          className="mt-4 inline-block text-sm font-semibold text-[#C24130] hover:underline"
        >
          ← Return home
        </Link>
      </div>
    );
  }

  const activeMember =
    (trip.is_demo && demoActiveMemberId
      ? members.find((m) => m.id === demoActiveMemberId)
      : members.find((m) => m.user_id === currentUserId)) || members[0];

  const isAdmin =
    Boolean(trip.is_demo) ||
    activeMember?.role === "admin"

  const isClosed = trip.status === "closed";
  const actorName = activeMember?.display_name || "Traveler";

  const pendingReqCount = joinRequests.filter(
    (r) => r.status === "pending",
  ).length;

  const tabs: {
    id: TabId;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "itinerary", label: "Itinerary & Map", icon: Map },
    {
      id: "expenses",
      label: "Expenses",
      icon: Receipt,
      badge: expenses.length,
    },
    {
      id: "members",
      label: "Members",
      icon: Users,
      badge: pendingReqCount || undefined,
    },
    { id: "settlement", label: "Settlement", icon: CheckCircle2 },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      {/* Workspace Header */}
      <div className="rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              href="/"
              className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> All trips
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-serif-display text-2xl sm:text-3xl">
                {trip.name}
              </h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isClosed
                    ? "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                    : "bg-[#0F766E]/15 text-[#0F766E] dark:text-teal-300"
                }`}
              >
                {isClosed ? "Trip Closed" : "Active Trip"}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">
                {stops.length > 0
                  ? stops
                      .slice()
                      .sort((a, b) => a.position - b.position)
                      .map((s) => s.name)
                      .join(" → ")
                  : `${trip.origin} → ${trip.destination}`}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> {trip.start_date} to{" "}
                {trip.end_date}
              </span>
            </div>
          </div>

          {trip.is_demo && members.length > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-[#A85D00]/30 bg-[#A85D00]/10 px-3 py-2 text-xs">
              <UserCheck className="h-4 w-4 text-[#A85D00] dark:text-amber-400" />
              <span className="font-semibold text-[#A85D00] dark:text-amber-300">
                Viewing as:
              </span>
              <select
                value={activeMember?.id || ""}
                onChange={(e) => setDemoActiveMemberId(e.target.value)}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2 py-1 font-semibold outline-none"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* 5-Section Workspace Tabs */}
        <div className="mt-5 flex gap-1.5 overflow-x-auto border-t border-[var(--border-color)] pt-4">
          {tabs.map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === id
                  ? "bg-[#C24130] text-white shadow-sm"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              {badge !== undefined && badge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    tab === id
                      ? "bg-white/20 text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Active Tab Content */}
      <div className="mt-6">
        {tab === "overview" && (
          <OverviewTab
            trip={trip}
            members={members}
            expenses={expenses}
            activities={activities}
            onSwitchTab={(t) => setTab(t)}
          />
        )}

        {tab === "itinerary" && (
          <ItineraryTab
            tripId={trip.id}
            tripStartDate={trip.start_date}
            actorName={actorName}
            stops={stops}
            legs={legs}
            members={members}
            isClosed={isClosed}
            onRefresh={fetchTripData}
          />
        )}

        {tab === "expenses" && (
          <ExpensesTab
            tripId={trip.id}
            currency={trip.currency || "INR"}
            defaultDate={trip.start_date}
            actorName={actorName}
            members={members}
            expenses={expenses}
            isClosed={isClosed}
            onRefresh={fetchTripData}
          />
        )}

        {tab === "members" && (
          <MembersTab
            tripId={trip.id}
            inviteCode={trip.join_code}
            isPublic={trip.is_public}
            tripStartDate={trip.start_date}
            tripEndDate={trip.end_date}
            actorName={actorName}
            isAdmin={isAdmin}
            members={members}
            joinRequests={joinRequests}
            isClosed={isClosed}
            onRefresh={fetchTripData}
          />
        )}

        {tab === "settlement" && (
          <SettlementTab
            trip={trip}
            actorName={actorName}
            isAdmin={isAdmin}
            members={members}
            expenses={expenses}
            settlements={settlements}
            onRefresh={fetchTripData}
          />
        )}
      </div>
    </div>
  );
}