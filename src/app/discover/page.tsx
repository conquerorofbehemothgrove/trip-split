"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, ensureAnonymousAuth } from "@/lib/supabase";
import { ensurePublicDiscoveryTripsSeeded } from "@/lib/demoSeeder";
import { calculateRouteMatch, RouteMatchResult } from "@/lib/routeMatch";
import { Trip, Stop } from "@/types";
import {
  ArrowLeft,
  Compass,
  Calendar,
  Users,
  CheckCircle2,
  Send,
} from "lucide-react";

interface PublicTripCard {
  trip: Trip;
  stops: Stop[];
  memberCount: number;
  match?: RouteMatchResult;
}

export default function DiscoverPage() {
  const [routeInput, setRouteInput] = useState(
    "Delhi, Jaipur, Pushkar, Udaipur",
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [allTrips, setAllTrips] = useState<PublicTripCard[]>([]);
  const [results, setResults] = useState<PublicTripCard[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(true);

  // Join Request modal state
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [reqName, setReqName] = useState("");
  const [reqUpi, setReqUpi] = useState("");
  const [reqMsg, setReqMsg] = useState("");
  const [sentTripIds, setSentTripIds] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      await ensurePublicDiscoveryTripsSeeded();
      const { data: trips } = await supabase
        .from("trips")
        .select("*")
        .eq("is_public", true)
        .eq("status", "active")
        .order("created_at", { ascending: false });

      if (!trips) {
        setLoading(false);
        return;
      }

      const cards: PublicTripCard[] = await Promise.all(
        trips.map(async (trip) => {
          const [{ data: stops }, { count }] = await Promise.all([
            supabase
              .from("stops")
              .select("*")
              .eq("trip_id", trip.id)
              .order("position"),
            supabase
              .from("trip_members")
              .select("*", { count: "exact", head: true })
              .eq("trip_id", trip.id),
          ]);
          return { trip, stops: stops || [], memberCount: count || 0 };
        }),
      );

      setAllTrips(cards);
      setResults(cards);
      setLoading(false);
    })();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const userStops = routeInput
      .split(/,|->|→/)
      .map((s) => s.trim())
      .filter(Boolean);

    const scored = allTrips
      .map((card) => {
        const match = calculateRouteMatch(
          userStops,
          card.stops.map((s) => s.name),
          startDate && endDate ? { start: startDate, end: endDate } : undefined,
          { start: card.trip.start_date, end: card.trip.end_date },
        );
        return { ...card, match };
      })
      .filter((c) => c.match?.qualifies)
      .sort((a, b) => (b.match?.score || 0) - (a.match?.score || 0));

    setResults(scored);
    setSearched(true);
  };

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrip) return;
    const userId = await ensureAnonymousAuth();
    await supabase.from("join_requests").insert({
      trip_id: selectedTrip.id,
      user_id: userId,
      display_name: reqName.trim(),
      upi_id: reqUpi.trim() || null,
      message: reqMsg.trim() || null,
    });
    setSentTripIds((prev) => [...prev, selectedTrip.id]);
    setSelectedTrip(null);
    setReqMsg("");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to home
      </Link>

      <div className="rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-teal-300">
          <Compass className="h-4 w-4" /> Find Your Group · 75%+ LCS Route
          Matching
        </div>
        <h1 className="mt-1 font-serif-display text-3xl">
          Match with Compatible Travel Groups
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Enter your planned stops in order (separated by commas or arrows). We
          match you with open trips sharing ≥75% of your route in the same
          direction.
        </p>

        <form
          onSubmit={handleSearch}
          className="mt-6 grid gap-3 sm:grid-cols-12"
        >
          <div className="sm:col-span-6">
            <input
              required
              value={routeInput}
              onChange={(e) => setRouteInput(e.target.value)}
              placeholder="e.g., Delhi, Jaipur, Pushkar, Udaipur"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#0F766E]"
            />
          </div>
          <div className="sm:col-span-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs outline-none focus:border-[#0F766E]"
            />
          </div>
          <div className="sm:col-span-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs outline-none focus:border-[#0F766E]"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b5c56] sm:col-span-2"
          >
            Find Matches
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="text-[var(--text-secondary)]">Try presets:</span>
          {[
            "Delhi, Jaipur, Pushkar, Udaipur",
            "Chandigarh, Shimla, Manali",
            "Mumbai, Goa, Gokarna",
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setRouteInput(preset)}
              className="rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-0.5 hover:border-[#0F766E]"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif-display text-2xl">
            {searched
              ? `Matching Groups (${results.length})`
              : `Open Public Trips (${results.length})`}
          </h2>
          {searched && (
            <button
              onClick={() => {
                setResults(allTrips);
                setSearched(false);
              }}
              className="text-xs font-semibold text-[#0F766E] hover:underline"
            >
              Show all public trips
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-[var(--text-secondary)]">
            Loading discoverable trips...
          </p>
        ) : results.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-8 text-center">
            <p className="font-semibold">
              No trips matched ≥75% of that route yet.
            </p>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Try one of the presets above, or create your own public trip so
              others can find you!
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {results.map(({ trip, stops, memberCount, match }) => (
              <div
                key={trip.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif-display text-xl">{trip.name}</h3>
                    {match && (
                      <span className="shrink-0 rounded-full bg-[#0F766E]/15 px-2.5 py-1 text-xs font-bold text-[#0F766E] dark:text-teal-300">
                        {match.score}% Route Match
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                    {stops.map((s) => s.name).join(" → ")}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> {memberCount} members
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" /> {trip.start_date} to{" "}
                      {trip.end_date}
                    </span>
                  </div>

                  {match && (
                    <div className="mt-3 rounded-xl bg-[var(--bg-subtle)] p-3 text-xs">
                      <p className="font-semibold text-[#0F766E] dark:text-teal-300">
                        Why you match:
                      </p>
                      <p className="mt-0.5 text-[var(--text-secondary)]">
                        Shared stops in order: {match.sharedStops.join(" → ")}
                      </p>
                      {match.datesOverlap !== null && (
                        <span
                          className={`mt-1.5 inline-block rounded-full px-2 py-0.5 font-medium ${
                            match.datesOverlap
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {match.datesOverlap
                            ? "Dates overlap"
                            : "Different travel dates"}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-color)] pt-3">
                  <span className="font-mono text-xs text-[var(--text-secondary)]">
                    Code: {trip.join_code}
                  </span>
                  {sentTripIds.includes(trip.id) ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E]">
                      <CheckCircle2 className="h-4 w-4" /> Request Sent
                    </span>
                  ) : (
                    <button
                      onClick={() => setSelectedTrip(trip)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#C24130] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#a93627]"
                    >
                      <Send className="h-3.5 w-3.5" /> Request to Join
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Request to Join Modal */}
      {selectedTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-xl">
            <h3 className="font-serif-display text-2xl">Request to Join</h3>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {selectedTrip.name}
            </p>
            <form onSubmit={handleSendRequest} className="mt-4 space-y-3">
              <input
                required
                value={reqName}
                onChange={(e) => setReqName(e.target.value)}
                placeholder="Your display name"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm"
              />
              <input
                value={reqUpi}
                onChange={(e) => setReqUpi(e.target.value)}
                placeholder="UPI ID (optional)"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm"
              />
              <textarea
                rows={2}
                value={reqMsg}
                onChange={(e) => setReqMsg(e.target.value)}
                placeholder="Quick note to the group (e.g., joining from Jaipur!)"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTrip(null)}
                  className="rounded-lg px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white"
                >
                  Send Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
