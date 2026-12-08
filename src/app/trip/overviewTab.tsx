"use client";

import { useState } from "react";
import { Trip, TripMember, Expense, TripActivity } from "@/types";
import {
  calculateMemberBalances,
  simplifyDebts,
  formatMoney,
} from "@/lib/math";
import {
  Copy,
  Check,
  ArrowRight,
  Activity,
  Wallet,
  Users,
  Globe,
  Lock,
} from "lucide-react";

interface OverviewTabProps {
  trip: Trip;
  members: TripMember[];
  expenses: Expense[];
  activities: TripActivity[];
  onSwitchTab: (
    tab: "itinerary" | "expenses" | "members" | "settlement",
  ) => void;
}

export function OverviewTab({
  trip,
  members,
  expenses,
  activities,
  onSwitchTab,
}: OverviewTabProps) {
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);

  const balances = calculateMemberBalances(members, expenses);
  const transfers = simplifyDebts(balances);
  const totalSpendPaise = expenses.reduce((sum, e) => sum + e.amount_paise, 0);
  const memberById = Object.fromEntries(members.map((m) => [m.id, m]));

  const handleCopy = (type: "code" | "link") => {
    const text =
      type === "code"
        ? trip.join_code
        : `${window.location.origin}/join/${trip.join_code}`;
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Total Group Spend
            <Wallet className="h-4 w-4 text-[#C24130]" />
          </div>
          <p className="mt-2 font-serif-display text-3xl">
            {formatMoney(totalSpendPaise, trip.currency)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Across {expenses.length} recorded{" "}
            {expenses.length === 1 ? "expense" : "expenses"}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Travelers
            <Users className="h-4 w-4 text-[#0F766E]" />
          </div>
          <p className="mt-2 font-serif-display text-3xl">{members.length}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
            {trip.is_public ? (
              <>
                <Globe className="h-3.5 w-3.5 text-[#0F766E]" /> Discoverable in
                Find Your Group
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" /> Private invite-only trip
              </>
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Invite Friends
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-[#A85D00] dark:text-amber-400">
            {trip.join_code}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              onClick={() => handleCopy("code")}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold hover:border-[#A85D00]"
            >
              {copiedType === "code" ? (
                <Check className="h-3.5 w-3.5 text-[#0F766E]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Copy Code
            </button>
            <button
              onClick={() => handleCopy("link")}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold hover:border-[#0F766E]"
            >
              {copiedType === "link" ? (
                <Check className="h-3.5 w-3.5 text-[#0F766E]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Copy Link
            </button>
          </div>
        </div>
      </div>

      {/* Balances + Activity Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Balances */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif-display text-xl">Live Balances</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Auto-calculated in integer paise with late-joiner accuracy
              </p>
            </div>
            <button
              onClick={() => onSwitchTab("settlement")}
              className="text-xs font-semibold text-[#C24130] hover:underline"
            >
              Open Settlement →
            </button>
          </div>

          <div className="mt-4 divide-y divide-[var(--border-color)]">
            {members.map((m) => {
              const b = balances[m.id] || {
                paidPaise: 0,
                consumedPaise: 0,
                netPaise: 0,
              };
              const isPositive = b.netPaise > 0;
              const isNegative = b.netPaise < 0;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0F766E]/15 text-sm font-bold text-[#0F766E] dark:text-teal-300">
                      {m.display_name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold">
                        {m.display_name}{" "}
                        {m.role === "admin" && (
                          <span className="ml-1 rounded-full bg-[#C24130]/10 px-2 py-0.5 text-[10px] font-semibold text-[#C24130] dark:text-[#E05A47]">
                            Admin
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Paid {formatMoney(b.paidPaise, trip.currency)} · Share{" "}
                        {formatMoney(b.consumedPaise, trip.currency)}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p
                      className={`text-sm font-bold ${
                        isPositive
                          ? "text-[#0F766E] dark:text-teal-300"
                          : isNegative
                            ? "text-[#C24130] dark:text-[#E05A47]"
                            : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {isPositive ? "+" : ""}
                      {formatMoney(b.netPaise, trip.currency)}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {isPositive
                        ? "gets back"
                        : isNegative
                          ? "owes"
                          : "settled"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {transfers.length > 0 && (
            <div className="mt-4 rounded-xl bg-[var(--bg-subtle)] p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Simplified Settlement Preview ({transfers.length}{" "}
                {transfers.length === 1 ? "transfer" : "transfers"})
              </p>
              <div className="mt-2 space-y-2">
                {transfers.map((t, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {memberById[t.fromMemberId]?.display_name}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                      <span className="font-semibold">
                        {memberById[t.toMemberId]?.display_name}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#C24130] dark:text-[#E05A47]">
                      {formatMoney(t.amountPaise, trip.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent Activity Feed */}
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#0F766E]" />
            <h2 className="font-serif-display text-xl">Activity Feed</h2>
          </div>
          <div className="mt-4 space-y-3">
            {activities.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">
                No activity yet.
              </p>
            ) : (
              activities.slice(0, 10).map((act) => (
                <div
                  key={act.id}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm"
                >
                  <span className="font-semibold">{act.actor_name}</span>{" "}
                  <span className="text-[var(--text-secondary)]">
                    {act.action_text}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
