"use client";

import { useState } from "react";
import { Expense, ExpenseCategory, SplitType, TripMember } from "@/types";
import { supabase } from "@/lib/supabase";
import {
  toPaise,
  formatMoney,
  getActiveMembersForDate,
  calculateSplits,
} from "@/lib/math";
import { AiExpenseParser } from "./AIExpenseParser";
import { Plus, Pencil, Trash2, Lock, X } from "lucide-react";

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  stay: "Stay & Hotels",
  food: "Food & Dining",
  transport: "Transport & Fuel",
  activities: "Activities & Sightseeing",
  shopping: "Shopping",
  other: "Other",
};

interface ExpensesTabProps {
  tripId: string;
  currency: string;
  defaultDate: string;
  actorName: string;
  members: TripMember[];
  expenses: Expense[];
  isClosed: boolean;
  onRefresh: () => Promise<void>;
}

export function ExpensesTab({
  tripId,
  currency,
  defaultDate,
  actorName,
  members,
  expenses,
  isClosed,
  onRefresh,
}: ExpensesTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("food");
  const [expenseDate, setExpenseDate] = useState(defaultDate);
  const [paidById, setPaidById] = useState(members[0]?.id || "");
  const [splitType, setSplitType] = useState<SplitType>("equal");
  const [isFixed, setIsFixed] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    members.map((m) => m.id),
  );
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [weightInputs, setWeightInputs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const currentMemberId =
    members.find((m) => m.display_name === actorName)?.id ||
    members[0]?.id ||
    "";

  const activeByDate = getActiveMembersForDate(
    members,
    expenseDate || defaultDate,
  );
  const eligibleMembers = activeByDate.length > 0 ? activeByDate : members;

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setAmountRupees("");
    setCategory("food");
    setExpenseDate(defaultDate);
    setPaidById(members[0]?.id || "");
    setSplitType("equal");
    setIsFixed(false);
    setSelectedIds(members.map((m) => m.id));
    setExactInputs({});
    setWeightInputs({});
    setError("");
  };

  const startEdit = (exp: Expense) => {
    setEditingId(exp.id);
    setTitle(exp.title);
    setAmountRupees((exp.amount_paise / 100).toString());
    setCategory(exp.category);
    setExpenseDate(exp.expense_date.slice(0, 10));
    setPaidById(exp.paid_by_member_id);
    setSplitType(exp.split_type);
    setIsFixed(exp.is_fixed);

    const shares = exp.expense_shares || [];
    setSelectedIds(shares.map((s) => s.member_id));

    const exactMap: Record<string, string> = {};
    const weightMap: Record<string, string> = {};
    for (const s of shares) {
      exactMap[s.member_id] = (s.share_paise / 100).toString();
      weightMap[s.member_id] = s.weight.toString();
    }
    setExactInputs(exactMap);
    setWeightInputs(weightMap);
    setError("");
  };

  const toggleParticipant = (memberId: string) => {
    setSelectedIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const numericAmount = parseFloat(amountRupees);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setError("Enter a valid positive amount.");
      return;
    }

    const totalPaise = toPaise(numericAmount);
    const participants = eligibleMembers
      .filter((m) => selectedIds.includes(m.id))
      .map((m) => ({
        memberId: m.id,
        exactPaise: toPaise(parseFloat(exactInputs[m.id] || "0") || 0),
        weight: parseFloat(weightInputs[m.id] || "1") || 1,
      }));

    if (participants.length === 0) {
      setError("Select at least one active participant for this expense.");
      return;
    }

    let computedShares: {
      member_id: string;
      share_paise: number;
      weight: number;
    }[];
    try {
      computedShares = calculateSplits(totalPaise, splitType, participants);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Split calculation failed");
      return;
    }

    setSaving(true);
    try {
      const isoDate = expenseDate.includes("T")
        ? expenseDate
        : `${expenseDate}T12:00:00Z`;
      const payer = paidById || members[0]?.id;

      if (editingId) {
        const { error: updErr } = await supabase
          .from("expenses")
          .update({
            title: title.trim(),
            amount_paise: totalPaise,
            category,
            expense_date: isoDate,
            paid_by_member_id: payer,
            split_type: splitType,
            is_fixed: isFixed,
          })
          .eq("id", editingId);

        if (updErr) throw new Error(updErr.message);

        await supabase
          .from("expense_shares")
          .delete()
          .eq("expense_id", editingId);
        await supabase
          .from("expense_shares")
          .insert(computedShares.map((s) => ({ expense_id: editingId, ...s })));

        await supabase.from("trip_activity").insert({
          trip_id: tripId,
          actor_name: actorName,
          action_text: `updated expense "${title.trim()}" (${formatMoney(totalPaise, currency)})`,
        });
      } else {
        const { data: created, error: insErr } = await supabase
          .from("expenses")
          .insert({
            trip_id: tripId,
            title: title.trim(),
            amount_paise: totalPaise,
            category,
            expense_date: isoDate,
            paid_by_member_id: payer,
            split_type: splitType,
            is_fixed: isFixed,
          })
          .select()
          .single();

        if (insErr || !created)
          throw new Error(insErr?.message || "Failed to save expense");

        await supabase
          .from("expense_shares")
          .insert(
            computedShares.map((s) => ({ expense_id: created.id, ...s })),
          );

        await supabase.from("trip_activity").insert({
          trip_id: tripId,
          actor_name: actorName,
          action_text: `added expense "${title.trim()}" (${formatMoney(totalPaise, currency)})`,
        });
      }

      resetForm();
      await onRefresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error saving expense");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exp: Expense) => {
    await supabase.from("expense_shares").delete().eq("expense_id", exp.id);
    await supabase.from("expenses").delete().eq("id", exp.id);
    await supabase.from("trip_activity").insert({
      trip_id: tripId,
      actor_name: actorName,
      action_text: `deleted expense "${exp.title}"`,
    });
    if (editingId === exp.id) resetForm();
    await onRefresh();
  };

  const memberById = Object.fromEntries(members.map((m) => [m.id, m]));

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Expense Form */}
      <div className="space-y-4 lg:col-span-5">
        {!isClosed && (
          <AiExpenseParser
            members={members}
            currentMemberId={currentMemberId}
            onApplyDraft={(draft) => {
              setEditingId(null);
              setTitle(draft.title);
              setAmountRupees(draft.amount);
              setCategory(
                draft.category === "activity" ? "activities" : draft.category,
              );
              if (draft.paidBy) setPaidById(draft.paidBy);
              setSelectedIds(draft.participants);
            }}
          />
        )}

        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display text-xl">
              {editingId ? "Edit Expense" : "Add Expense"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
              </button>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mt-3 rounded-xl bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSave} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="expense-title"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Description
              </label>
              <input
                id="expense-title"
                required
                disabled={isClosed}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Chokhi Dhani Dinner"
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm outline-none focus:border-[#C24130]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="expense-amount"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Amount ({currency})
                </label>
                <input
                  id="expense-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  disabled={isClosed}
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value)}
                  placeholder="1200"
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm outline-none focus:border-[#C24130]"
                />
              </div>
              <div>
                <label
                  htmlFor="expense-date"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Date
                </label>
                <input
                  id="expense-date"
                  type="date"
                  required
                  disabled={isClosed}
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2 text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="expense-paid-by"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Paid By
                </label>
                <select
                  id="expense-paid-by"
                  disabled={isClosed}
                  value={paidById}
                  onChange={(e) => setPaidById(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium outline-none"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="expense-category"
                  className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Category
                </label>
                <select
                  id="expense-category"
                  disabled={isClosed}
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ExpenseCategory)
                  }
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium outline-none"
                >
                  {(Object.keys(CATEGORY_LABELS) as ExpenseCategory[]).map(
                    (cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </div>

            <div>
              <span className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                Split Method
              </span>
              <div
                role="group"
                aria-label="Split Method"
                className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-1"
              >
                {(
                  [
                    { id: "equal", label: "Equal" },
                    { id: "exact", label: "Exact" },
                    { id: "shares", label: "Shares" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={splitType === mode.id}
                    disabled={isClosed}
                    onClick={() => setSplitType(mode.id)}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      splitType === mode.id
                        ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Eligible Active Members */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  Active on {expenseDate || defaultDate} (
                  {eligibleMembers.length})
                </span>
                {eligibleMembers.length < members.length && (
                  <span className="text-[11px] font-medium text-[#0F766E] dark:text-teal-300">
                    Late/early members filtered
                  </span>
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-3">
                {eligibleMembers.map((m) => {
                  const checked = selectedIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          disabled={isClosed}
                          checked={checked}
                          onChange={() => toggleParticipant(m.id)}
                          className="h-4 w-4 accent-[#C24130]"
                        />
                        <span className="font-medium">{m.display_name}</span>
                      </label>

                      {checked && splitType === "exact" && (
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          aria-label={`Exact amount for ${m.display_name}`}
                          value={exactInputs[m.id] || ""}
                          onChange={(e) =>
                            setExactInputs((prev) => ({
                              ...prev,
                              [m.id]: e.target.value,
                            }))
                          }
                          className="w-24 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2 py-1 text-right font-mono text-xs"
                        />
                      )}

                      {checked && splitType === "shares" && (
                        <input
                          type="number"
                          step="0.5"
                          min="0.5"
                          placeholder="1"
                          aria-label={`Share weight for ${m.display_name}`}
                          value={weightInputs[m.id] || "1"}
                          onChange={(e) =>
                            setWeightInputs((prev) => ({
                              ...prev,
                              [m.id]: e.target.value,
                            }))
                          }
                          className="w-20 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2 py-1 text-right font-mono text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
              <input
                type="checkbox"
                disabled={isClosed}
                checked={isFixed}
                onChange={(e) => setIsFixed(e.target.checked)}
                className="h-4 w-4 accent-[#0F766E]"
              />
              Mark as fixed pre-booked cost (e.g., advance hotel)
            </label>

            <button
              type="submit"
              disabled={saving || isClosed}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#C24130] py-2.5 text-sm font-semibold text-white transition hover:bg-[#a93627] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Expense"
                  : "Add Expense"}
            </button>
          </form>
        </div>
      </div>

      {/* Expense Ledger */}
      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <h2 className="font-serif-display text-xl">
            Expense Ledger ({expenses.length})
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Every split is stored and computed in integer paise
          </p>

          <div className="mt-4 divide-y divide-[var(--border-color)]">
            {expenses.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
                No expenses added yet. Add your first trip expense on the left.
              </p>
            ) : (
              expenses.map((exp) => {
                const payer = memberById[exp.paid_by_member_id];
                const shares = exp.expense_shares || [];
                return (
                  <div key={exp.id} className="py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold">{exp.title}</span>
                          <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                            {CATEGORY_LABELS[exp.category]}
                          </span>
                          {exp.is_fixed && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#A85D00]/15 px-2 py-0.5 text-[10px] font-semibold text-[#A85D00] dark:text-amber-300">
                              <Lock
                                className="h-2.5 w-2.5"
                                aria-hidden="true"
                              />{" "}
                              Fixed
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          Paid by{" "}
                          <strong className="text-[var(--text-primary)]">
                            {payer?.display_name || "Member"}
                          </strong>{" "}
                          · {exp.expense_date.slice(0, 10)} · {exp.split_type}{" "}
                          split ({shares.length}{" "}
                          {shares.length === 1 ? "person" : "people"})
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-bold">
                          {formatMoney(exp.amount_paise, currency)}
                        </span>
                        {!isClosed && (
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => startEdit(exp)}
                              title="Edit expense"
                              aria-label={`Edit ${exp.title}`}
                              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(exp)}
                              title="Delete expense"
                              aria-label={`Delete ${exp.title}`}
                              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-red-600"
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {shares.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {shares.map((s) => (
                          <span
                            key={s.id}
                            className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                          >
                            {memberById[s.member_id]?.display_name}:{" "}
                            <strong className="text-[var(--text-primary)]">
                              {formatMoney(s.share_paise, currency)}
                            </strong>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}