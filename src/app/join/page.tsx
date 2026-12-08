"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase, ensureAnonymousAuth } from "@/lib/supabase";
import { Trip } from "@/types";
import { ArrowLeft, MapPin, Users, CheckCircle2 } from "lucide-react";

export function JoinTripView({ initialCode = "" }: { initialCode?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [preview, setPreview] = useState<{
    trip: Trip;
    memberCount: number;
  } | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [upiId, setUpiId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCodeChange = (value: string) => {
    const upper = value.toUpperCase();
    setCode(upper);
    if (upper.trim().length < 5) {
      setPreview(null);
    }
  };

  useEffect(() => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 5) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data: trip } = await supabase
        .from("trips")
        .select("*")
        .eq("join_code", clean)
        .single();

      if (cancelled) return;

      if (trip) {
        const { count } = await supabase
          .from("trip_members")
          .select("*", { count: "exact", head: true })
          .eq("trip_id", trip.id);

        if (cancelled) return;
        setPreview({ trip, memberCount: count || 0 });
        setError("");
      } else {
        setPreview(null);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview) {
      setError("No trip found with that invite code.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const userId = await ensureAnonymousAuth();

      // Check if user is already in this trip
      const { data: existing } = await supabase
        .from("trip_members")
        .select("id")
        .eq("trip_id", preview.trip.id)
        .eq("user_id", userId)
        .maybeSingle();

      if (!existing) {
        // Server records actual joined_at timestamp automatically
        const { error: joinErr } = await supabase.from("trip_members").insert({
          trip_id: preview.trip.id,
          user_id: userId,
          display_name: displayName.trim(),
          upi_id: upiId.trim() || null,
          role: "member",
        });
        if (joinErr) throw new Error(joinErr.message);

        await supabase.from("trip_activity").insert({
          trip_id: preview.trip.id,
          actor_name: displayName.trim(),
          action_text: "joined the trip via invite code",
        });
      }

      router.push(`/trip/${preview.trip.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to join trip");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to home
      </Link>

      <div className="rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm sm:p-8">
        <h1 className="font-serif-display text-3xl">Join a Trip</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Enter your 6-character invitation code. Your join date is recorded
          automatically so you won’t be charged for earlier expenses.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleJoin} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Invitation Code
            </label>
            <input
              required
              value={code}
              onChange={(e) => handleCodeChange(e.target.value)}
              placeholder="RAJ-42X"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-3 text-center font-mono text-2xl font-bold tracking-widest uppercase outline-none focus:border-[#A85D00]"
            />
          </div>

          {preview && (
            <div className="rounded-2xl border border-[#0F766E]/30 bg-[#0F766E]/5 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E] dark:text-teal-300">
                <CheckCircle2 className="h-4 w-4" /> Trip Found
              </div>
              <p className="mt-1 font-serif-display text-xl">
                {preview.trip.name}
              </p>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {preview.trip.origin} →{" "}
                  {preview.trip.destination}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> {preview.memberCount}{" "}
                  members
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Your Display Name
            </label>
            <input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g., Neha"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#C24130]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              UPI ID (Optional, for receiving refunds)
            </label>
            <input
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="username@upi"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#C24130]"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !preview}
            className="w-full rounded-xl bg-[#C24130] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#a93627] disabled:opacity-50"
          >
            {loading ? "Joining..." : "Join Trip"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function JoinPage() {
  return <JoinTripView />;
}