"use client";

import { useState } from "react";
import QRCode from "react-qr-code";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Trip, TripMember, Expense, Settlement } from "@/types";
import { supabase } from "@/lib/supabase";
import {
  calculateMemberBalances,
  simplifyDebts,
  formatMoney,
} from "@/lib/math";
import { DayWiseTrendChart } from "./DayWiseTrendChart";
import {
  ArrowRight,
  CheckCircle2,
  QrCode,
  Share2,
  Copy,
  Check,
  Lock,
  X,
} from "lucide-react";

const CHART_COLORS = [
  "#C24130",
  "#0F766E",
  "#A85D00",
  "#4F46E5",
  "#059669",
  "#64748B",
];

interface SettlementTabProps {
  trip: Trip;
  actorName: string;
  isAdmin: boolean;
  members: TripMember[];
  expenses: Expense[];
  settlements: Settlement[];
  onRefresh: () => Promise<void>;
}

export function SettlementTab({
  trip,
  actorName,
  isAdmin,
  members,
  expenses,
  settlements,
  onRefresh,
}: SettlementTabProps) {
  const [qrTransfer, setQrTransfer] = useState<{
    fromName: string;
    toName: string;
    toUpi: string;
    amountPaise: number;
  } | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [closingTrip, setClosingTrip] = useState(false);

  const balances = calculateMemberBalances(members, expenses);
  const transfers = simplifyDebts(balances);
  const memberById = Object.fromEntries(members.map((m) => [m.id, m]));

  // Match or persist settlement status rows
  const findSavedSettlement = (fromId: string, toId: string) =>
    settlements.find(
      (s) => s.from_member_id === fromId && s.to_member_id === toId,
    );

  const handleMarkPaid = async (
    fromId: string,
    toId: string,
    amountPaise: number,
  ) => {
    const existing = findSavedSettlement(fromId, toId);
    if (existing) {
      await supabase
        .from("settlements")
        .update({ status: "marked_paid", paid_at: new Date().toISOString() })
        .eq("id", existing.id);
    } else {
      await supabase.from("settlements").insert({
        trip_id: trip.id,
        from_member_id: fromId,
        to_member_id: toId,
        amount_paise: amountPaise,
        status: "marked_paid",
        paid_at: new Date().toISOString(),
      });
    }
    await supabase.from("trip_activity").insert({
      trip_id: trip.id,
      actor_name: actorName,
      action_text: `marked ${formatMoney(amountPaise, trip.currency)} paid to ${
        memberById[toId]?.display_name || "member"
      }`,
    });
    await onRefresh();
  };

  const handleConfirmReceived = async (
    fromId: string,
    toId: string,
    amountPaise: number,
  ) => {
    const existing = findSavedSettlement(fromId, toId);
    if (existing) {
      await supabase
        .from("settlements")
        .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
        .eq("id", existing.id);
    } else {
      await supabase.from("settlements").insert({
        trip_id: trip.id,
        from_member_id: fromId,
        to_member_id: toId,
        amount_paise: amountPaise,
        status: "confirmed",
        paid_at: new Date().toISOString(),
        confirmed_at: new Date().toISOString(),
      });
    }
    await supabase.from("trip_activity").insert({
      trip_id: trip.id,
      actor_name: actorName,
      action_text: `confirmed receipt of ${formatMoney(amountPaise, trip.currency)} from ${
        memberById[fromId]?.display_name || "member"
      }`,
    });
    await onRefresh();
  };

  const handleCloseTrip = async () => {
    setClosingTrip(true);
    try {
      await supabase
        .from("trips")
        .update({ status: "closed" })
        .eq("id", trip.id);
      await supabase.from("trip_activity").insert({
        trip_id: trip.id,
        actor_name: actorName,
        action_text: "closed the trip and finalized settlement",
      });
      await onRefresh();
    } finally {
      setClosingTrip(false);
    }
  };

  const buildWhatsAppText = () => {
    const totalPaise = expenses.reduce((s, e) => s + e.amount_paise, 0);
    const lines = [
      `*${trip.name}* (${trip.origin} → ${trip.destination})`,
      `Total Spend: *${formatMoney(totalPaise, trip.currency)}*`,
      "",
      "*Simplified Settlements:*",
      ...(transfers.length > 0
        ? transfers.map(
            (t) =>
              `• ${memberById[t.fromMemberId]?.display_name} → ${
                memberById[t.toMemberId]?.display_name
              }: *${formatMoney(t.amountPaise, trip.currency)}*`,
          )
        : ["• All balances settled!"]),
    ];
    return lines.join("\n");
  };

  const handleCopyWhatsApp = () => {
    navigator.clipboard.writeText(buildWhatsAppText());
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 1800);
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(buildWhatsAppText())}`;

  // Analytics datasets
  const spendByMember = members.map((m) => ({
    name: m.display_name,
    paid: Math.round((balances[m.id]?.paidPaise || 0) / 100),
    share: Math.round((balances[m.id]?.consumedPaise || 0) / 100),
  }));

  const categoryTotals: Record<string, number> = {};
  for (const exp of expenses) {
    categoryTotals[exp.category] =
      (categoryTotals[exp.category] || 0) + exp.amount_paise;
  }
  const spendByCategory = Object.entries(categoryTotals).map(
    ([name, paise]) => ({
      name,
      value: Math.round(paise / 100),
    }),
  );

  return (
    <div className="space-y-6">
      {/* Simplified Transfers + Actions */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif-display text-2xl">
              Minimal Settlement Plan
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Circular debts cancelled into {transfers.length} direct{" "}
              {transfers.length === 1 ? "transfer" : "transfers"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold hover:border-[#0F766E]"
            >
              {copiedSummary ? (
                <Check
                  className="h-3.5 w-3.5 text-[#0F766E]"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copiedSummary ? "Copied Summary" : "Copy WhatsApp Summary"}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0b5c56]"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Share on
              WhatsApp
            </a>

            {isAdmin && trip.status !== "closed" && (
              <button
                type="button"
                disabled={closingTrip}
                onClick={handleCloseTrip}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C24130] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#a93627]"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                {closingTrip ? "Closing..." : "Close Trip"}
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {transfers.length === 0 ? (
            <div className="rounded-xl bg-[#0F766E]/10 p-4 text-sm font-medium text-[#0F766E] dark:text-teal-300">
              Everyone is completely settled up!
            </div>
          ) : (
            transfers.map((t, idx) => {
              const from = memberById[t.fromMemberId];
              const to = memberById[t.toMemberId];
              const saved = findSavedSettlement(t.fromMemberId, t.toMemberId);
              const status = saved?.status || "pending";

              return (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-4"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-bold">
                      {from?.display_name}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 text-[var(--text-secondary)]"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-bold">
                      {to?.display_name}
                    </span>
                    <span className="ml-2 font-mono text-base font-bold text-[#C24130] dark:text-[#E05A47]">
                      {formatMoney(t.amountPaise, trip.currency)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        status === "confirmed"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : status === "marked_paid"
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {status === "confirmed"
                        ? "Confirmed"
                        : status === "marked_paid"
                          ? "Marked Paid"
                          : "Pending"}
                    </span>

                    <button
                      type="button"
                      aria-label={`Show UPI QR code for ${from?.display_name} to pay ${to?.display_name}`}
                      onClick={() =>
                        setQrTransfer({
                          fromName: from?.display_name || "Traveler",
                          toName: to?.display_name || "Recipient",
                          toUpi: to?.upi_id || "wayza@upi",
                          amountPaise: t.amountPaise,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-semibold hover:border-[#0F766E]"
                    >
                      <QrCode
                        className="h-3.5 w-3.5 text-[#0F766E]"
                        aria-hidden="true"
                      />{" "}
                      UPI QR
                    </button>

                    {status === "pending" && (
                      <button
                        type="button"
                        onClick={() =>
                          handleMarkPaid(
                            t.fromMemberId,
                            t.toMemberId,
                            t.amountPaise,
                          )
                        }
                        className="rounded-lg bg-[#A85D00] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                      >
                        Mark Paid
                      </button>
                    )}

                    {status === "marked_paid" && (
                      <button
                        type="button"
                        onClick={() =>
                          handleConfirmReceived(
                            t.fromMemberId,
                            t.toMemberId,
                            t.amountPaise,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0b5c56]"
                      >
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />{" "}
                        Confirm Receipt
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <h3 className="font-serif-display text-xl">Paid vs. Fair Share</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Comparison per traveler ({trip.currency})
          </p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={spendByMember}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar
                  dataKey="paid"
                  name="Paid"
                  fill="#0F766E"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="share"
                  name="Share"
                  fill="#C24130"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <h3 className="font-serif-display text-xl">Spend by Category</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Where the group budget went ({trip.currency})
          </p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={spendByCategory}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {spendByCategory.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Day-wise Spending Trend */}
      <DayWiseTrendChart expenses={expenses} />

      {/* UPI QR Payment Modal */}
      {qrTransfer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upi-qr-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 text-center shadow-xl">
            <div className="flex justify-end">
              <button
                type="button"
                aria-label="Close UPI QR modal"
                onClick={() => setQrTransfer(null)}
                className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <h3
              id="upi-qr-modal-title"
              className="font-serif-display text-2xl"
            >
              UPI Settlement QR
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {qrTransfer.fromName} paying {qrTransfer.toName}
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#C24130] dark:text-[#E05A47]">
              {formatMoney(qrTransfer.amountPaise, trip.currency)}
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
              UPI ID: {qrTransfer.toUpi}
            </p>

            <div className="mx-auto mt-4 inline-block rounded-2xl bg-white p-4">
              <QRCode
                value={`upi://pay?pa=${encodeURIComponent(
                  qrTransfer.toUpi,
                )}&pn=${encodeURIComponent(qrTransfer.toName)}&am=${(
                  qrTransfer.amountPaise / 100
                ).toFixed(2)}&cu=INR&tn=${encodeURIComponent(trip.name)}`}
                size={176}
              />
            </div>

            <p className="mt-3 text-[11px] text-[var(--text-secondary)]">
              Scan with any UPI app (GPay, PhonePe, Paytm, BHIM)
            </p>
          </div>
        </div>
      )}
    </div>
  );
}