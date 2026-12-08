"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, ensureAnonymousAuth } from "@/lib/supabase";
import { Trip } from "@/types";
import {
  Calendar,
  ArrowRight,
  PlusCircle,
  Ticket,
  Compass,
  Shield,
} from "lucide-react";

interface MyTripEntry {
  trip: Trip;
  role: "admin" | "member";
}

export default function MyTripsPage() {
  const [entries, setEntries] = useState<MyTripEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const userId = await ensureAnonymousAuth();
        const { data } = await supabase
          .from("trip_members")
          .select("role, trips(*)")
          .eq("user_id", userId)
          .order("joined_at", { ascending: false });

        if (data) {
          const mapped: MyTripEntry[] = [];
          const seen = new Set<string>();
          for (const row of data as unknown as {
            role: "admin" | "member";
            trips: Trip | null;
          }[]) {
            if (row.trips && !seen.has(row.trips.id)) {
              seen.add(row.trips.id);
              mapped.push({ trip: row.trips, role: row.role });
            }
          }
          setEntries(mapped);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl">My Trips</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Every trip you’ve created or joined on this device
          </p>
        </div>

        <div className="flex gap-2">
          <Link
            href="/join"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold hover:border-[#A85D00]"
          >
            <Ticket className="h-4 w-4 text-[#A85D00]" /> Join with Code
          </Link>
          <Link
            href="/create"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C24130] px-4 py-2 text-xs font-semibold text-white hover:bg-[#a93627]"
          >
            <PlusCircle className="h-4 w-4" /> New Trip
          </Link>
        </div>
      </div>

      {loading ? (
        <p className="mt-12 text-center text-sm text-[var(--text-secondary)]">
          Loading your trips...
        </p>
      ) : entries.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] p-10 text-center">
          <Compass className="mx-auto h-10 w-10 text-[#0F766E]" />
          <h2 className="mt-3 font-serif-display text-2xl">No trips yet</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Create a new trip, join with an invite code, or match with an open
            group.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              href="/create"
              className="rounded-xl bg-[#C24130] px-4 py-2 text-xs font-semibold text-white hover:bg-[#a93627]"
            >
              Create a Trip
            </Link>
            <Link
              href="/discover"
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold hover:border-[#0F766E]"
            >
              Find Your Group
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {entries.map(({ trip, role }) => (
            <Link
              key={trip.id}
              href={`/trip/${trip.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#C24130]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      trip.status === "closed"
                        ? "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                        : "bg-[#0F766E]/15 text-[#0F766E] dark:text-teal-300"
                    }`}
                  >
                    {trip.status === "closed" ? "Closed" : "Active"}
                  </span>
                  {role === "admin" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#C24130]/10 px-2 py-0.5 text-[10px] font-semibold text-[#C24130] dark:text-[#E05A47]">
                      <Shield className="h-2.5 w-2.5" /> Admin
                    </span>
                  )}
                </div>

                <h2 className="mt-3 font-serif-display text-xl">{trip.name}</h2>
                <p className="mt-1 text-xs font-medium text-[var(--text-secondary)]">
                  {trip.origin} → {trip.destination}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[var(--border-color)] pt-3 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> {trip.start_date} –{" "}
                  {trip.end_date}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#C24130] dark:text-[#E05A47]">
                  Open{" "}
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
