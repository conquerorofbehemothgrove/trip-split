"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  PlusCircle,
  Ticket,
  Compass,
  Route,
  Play,
  ArrowRight,
  MapPin,
  Users,
  Wallet,
} from "lucide-react";
import { createOrOpenRajasthanDemo } from "@/lib/demoSeeder";

export default function HomePage() {
  const router = useRouter();
  const [loadingDemo, setLoadingDemo] = useState(false);

  const handleDemo = async () => {
    setLoadingDemo(true);
    try {
      const tripId = await createOrOpenRajasthanDemo();
      router.push(`/trip/${tripId}`);
    } catch (err) {
      console.error(err);
      alert("Could not launch demo trip. Check your Supabase connection.");
      setLoadingDemo(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-16">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-sm">
        <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#0F766E]/25 bg-[#0F766E]/10 px-3 py-1 text-xs font-semibold text-[#0F766E] dark:text-teal-300">
              <Route className="h-3.5 w-3.5" />
              Collaborative Multi-Stop Trip Planner
            </div>
            <h1 className="font-serif-display text-4xl leading-tight sm:text-5xl">
              Your journey. Your people.{" "}
              <span className="text-[#C24130] dark:text-[#E05A47]">
                Zero split headaches.
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-base text-[var(--text-secondary)]">
              Plan multi-stop routes with live travel modes, track who joins
              late or leaves early, discover co-travelers on the same route, and
              settle up in minimal UPI transfers.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                onClick={handleDemo}
                disabled={loadingDemo}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C24130] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#a93627] disabled:opacity-60"
              >
                <Play className="h-4 w-4 fill-current" />
                {loadingDemo
                  ? "Launching Rajasthan Demo..."
                  : "Try Live Demo (Rajasthan Trip)"}
              </button>
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-5 py-3 text-sm font-semibold transition hover:border-[#0F766E]"
              >
                Find a Travel Group
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative h-60 overflow-hidden rounded-2xl sm:h-72">
              <Image
                src="https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1000&q=80"
                alt="Travel destination in India"
                fill
                unoptimized
                priority
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <p className="text-xs font-medium uppercase tracking-wider text-amber-300">
                  Featured Demo Route
                </p>
                <p className="font-serif-display text-xl">
                  Delhi → Jaipur → Ajmer → Pushkar → Udaipur
                </p>
                <p className="mt-1 text-xs text-white/80">
                  4 travelers · Late joiner on Day 4 · Instant UPI settlement
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Three Primary Entry Cards */}
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        <Link
          href="/create"
          className="group flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#C24130]"
        >
          <div>
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#C24130]/10 text-[#C24130] dark:text-[#E05A47]">
              <PlusCircle className="h-6 w-6" />
            </div>
            <h2 className="font-serif-display text-2xl">Create a Trip</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Start planning as the Trip Admin, map out multi-stop routes, and
              invite friends with a shareable code.
            </p>
          </div>
          <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#C24130] dark:text-[#E05A47]">
            Start planning{" "}
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
          </div>
        </Link>

        <Link
          href="/join"
          className="group flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#A85D00]"
        >
          <div>
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#A85D00]/10 text-[#A85D00] dark:text-amber-400">
              <Ticket className="h-6 w-6" />
            </div>
            <h2 className="font-serif-display text-2xl">Join a Trip</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Have a 6-character invite code or link? Hop in instantly—your join
              date is tracked automatically.
            </p>
          </div>
          <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#A85D00] dark:text-amber-400">
            Enter invite code{" "}
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
          </div>
        </Link>

        <Link
          href="/discover"
          className="group flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#0F766E]"
        >
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E] dark:text-teal-300">
                <Compass className="h-6 w-6" />
              </div>
              <span className="rounded-full bg-[#0F766E]/15 px-2.5 py-0.5 text-xs font-semibold text-[#0F766E] dark:text-teal-300">
                75%+ Route Match
              </span>
            </div>
            <h2 className="font-serif-display text-2xl">Find Your Group</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Type your planned route and connect with open travel groups
              heading in the exact same direction.
            </p>
          </div>
          <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] dark:text-teal-300">
            Match your route{" "}
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
          </div>
        </Link>
      </div>

      {/* Three Pillars Strip */}
      <div className="mt-10 grid gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-5 sm:grid-cols-3">
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C24130]" />
          <div>
            <h3 className="text-sm font-semibold">Visual Multi-Stop Routes</h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Interactive Leaflet map with travel-mode legends and member
              avatars per leg.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" />
          <div>
            <h3 className="text-sm font-semibold">
              Late Joiners &amp; Early Exits
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Never charge Day-4 joiners for Day-1 hotels—handled automatically
              in integer paise.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-[#A85D00]" />
          <div>
            <h3 className="text-sm font-semibold">Minimal UPI Settlements</h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Cancels circular debts and generates personalized UPI QR codes +
              WhatsApp summaries.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}