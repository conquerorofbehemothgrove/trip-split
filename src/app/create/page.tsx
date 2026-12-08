"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  supabase,
  ensureAnonymousAuth,
  generateJoinCode,
} from "@/lib/supabase";
import { geocodePlace } from "@/lib/geocode";
import { ArrowLeft, Globe, Lock } from "lucide-react";

const emptySubscribe = () => () => {};
let cachedStartDate: string | null = null;
let cachedEndDate: string | null = null;

function getClientStartDate() {
  if (!cachedStartDate) {
    cachedStartDate = new Date().toISOString().slice(0, 10);
  }
  return cachedStartDate;
}

function getClientEndDate() {
  if (!cachedEndDate) {
    cachedEndDate = new Date(Date.now() + 5 * 86400000)
      .toISOString()
      .slice(0, 10);
  }
  return cachedEndDate;
}

export default function CreateTripPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");

  const defaultStartDate = useSyncExternalStore(
    emptySubscribe,
    getClientStartDate,
    () => ""
  );
  const defaultEndDate = useSyncExternalStore(
    emptySubscribe,
    getClientEndDate,
    () => ""
  );
  const [customStartDate, setCustomStartDate] = useState<string | null>(null);
  const [customEndDate, setCustomEndDate] = useState<string | null>(null);

  const startDate = customStartDate ?? defaultStartDate;
  const endDate = customEndDate ?? defaultEndDate;

  const [currency, setCurrency] = useState("INR");
  const [adminName, setAdminName] = useState("");
  const [upiId, setUpiId] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const userId = await ensureAnonymousAuth();
      const joinCode = generateJoinCode(destination || name);

      const { data: trip, error: tripErr } = await supabase
        .from("trips")
        .insert({
          name: name.trim(),
          join_code: joinCode,
          origin: origin.trim(),
          destination: destination.trim(),
          start_date: startDate,
          end_date: endDate,
          currency,
          is_public: isPublic,
          created_by: userId,
        })
        .select()
        .single();

      if (tripErr || !trip)
        throw new Error(tripErr?.message || "Failed to create trip");

      await supabase.from("trip_members").insert({
        trip_id: trip.id,
        user_id: userId,
        display_name: adminName.trim(),
        upi_id: upiId.trim() || null,
        role: "admin",
        joined_at: `${startDate}T00:00:00Z`,
      });

      const [originGeo, destGeo] = await Promise.all([
        geocodePlace(origin),
        geocodePlace(destination),
      ]);

      const { data: stops } = await supabase
        .from("stops")
        .insert([
          {
            trip_id: trip.id,
            name: origin.trim(),
            position: 0,
            lat: originGeo?.lat ?? null,
            lng: originGeo?.lng ?? null,
            arrival_at: `${startDate}T08:00:00Z`,
          },
          {
            trip_id: trip.id,
            name: destination.trim(),
            position: 1,
            lat: destGeo?.lat ?? null,
            lng: destGeo?.lng ?? null,
            arrival_at: `${endDate}T18:00:00Z`,
          },
        ])
        .select();

      if (stops && stops.length === 2) {
        const sorted = stops.sort((a, b) => a.position - b.position);
        await supabase.from("journey_legs").insert({
          trip_id: trip.id,
          from_stop_id: sorted[0].id,
          to_stop_id: sorted[1].id,
          travel_mode: "train",
        });
      }

      await supabase.from("trip_activity").insert({
        trip_id: trip.id,
        actor_name: adminName.trim(),
        action_text: `created the trip "${name.trim()}"`,
      });

      router.push(`/trip/${trip.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to home
      </Link>

      <div className="rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm sm:p-8">
        <h1 className="font-serif-display text-3xl">Create a New Trip</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          You’ll be the Trip Admin. You can add intermediate stops and invite
          friends right after.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Trip Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Rajasthan Winter Roadtrip"
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#C24130]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Origin City
              </label>
              <input
                required
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="e.g., Delhi"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#C24130]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Final Destination
              </label>
              <input
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="e.g., Udaipur"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#C24130]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2.5 text-sm outline-none focus:border-[#C24130]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                End Date
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2.5 text-sm outline-none focus:border-[#C24130]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2.5 text-sm outline-none focus:border-[#C24130]"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 border-t border-[var(--border-color)] pt-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Your Display Name (Admin)
              </label>
              <input
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="e.g., Aman"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#C24130]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Your UPI ID (Optional)
              </label>
              <input
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="username@upi"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm outline-none focus:border-[#C24130]"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-4">
            <div className="flex items-center gap-3">
              {isPublic ? (
                <Globe className="h-5 w-5 text-[#0F766E]" />
              ) : (
                <Lock className="h-5 w-5 text-[var(--text-secondary)]" />
              )}
              <div>
                <p className="text-sm font-semibold">
                  Open to Co-Travelers (Find Your Group)
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Allow solo travelers with a 75%+ matching route to discover
                  &amp; request to join.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-5 w-5 accent-[#0F766E]"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#C24130] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#a93627] disabled:opacity-60"
          >
            {loading ? "Creating Trip..." : "Create Trip & Open Workspace"}
          </button>
        </form>
      </div>
    </div>
  );
}