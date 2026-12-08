import { Expense, TripMember } from "@/types";

export function toPaise(amount: number): number {
  return Math.round(amount * 100);
}

export function formatMoney(paise: number, currency = "INR"): string {
  const value = paise / 100;
  const symbol =
    currency === "INR"
      ? "₹"
      : currency === "USD"
        ? "$"
        : currency === "EUR"
          ? "€"
          : `${currency} `;
  return `${symbol}${value.toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Returns members active on a given expense date (late-joiner & early-leaver rule).
 */
export function getActiveMembersForDate(
  members: TripMember[],
  dateIso: string,
): TripMember[] {
  const targetDay = dateIso.slice(0, 10);
  return members.filter((m) => {
    const joinedDay = m.joined_at.slice(0, 10);
    const leftDay = m.left_at ? m.left_at.slice(0, 10) : null;
    return targetDay >= joinedDay && (!leftDay || targetDay <= leftDay);
  });
}

/**
 * Deterministic zero-drift split calculator in integer paise.
 * Guarantees sum(shares) === totalPaise for Equal, Exact, and Weighted Shares.
 */
export function calculateSplits(
  totalPaise: number,
  splitType: "equal" | "exact" | "shares",
  participants: { memberId: string; exactPaise?: number; weight?: number }[],
): { member_id: string; share_paise: number; weight: number }[] {
  if (participants.length === 0) return [];

  if (splitType === "exact") {
    const sum = participants.reduce((acc, p) => acc + (p.exactPaise ?? 0), 0);
    if (sum !== totalPaise) {
      throw new Error(
        `Exact split sum (${sum}) does not match total (${totalPaise})`,
      );
    }
    return participants.map((p) => ({
      member_id: p.memberId,
      share_paise: p.exactPaise ?? 0,
      weight: 1,
    }));
  }

  // Equal is just weighted shares where every weight = 1
  const weights = participants.map((p) =>
    splitType === "shares" ? Math.max(0.01, p.weight ?? 1) : 1,
  );
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  const rawShares = participants.map((p, idx) => {
    const exact = (totalPaise * weights[idx]) / totalWeight;
    const floored = Math.floor(exact);
    return {
      member_id: p.memberId,
      share_paise: floored,
      remainder: exact - floored,
      weight: weights[idx],
      idx,
    };
  });

  const leftover =
    totalPaise - rawShares.reduce((acc, s) => acc + s.share_paise, 0);
  // Distribute leftover paise deterministically by largest remainder, then index
  const sorted = [...rawShares].sort(
    (a, b) => b.remainder - a.remainder || a.idx - b.idx,
  );
  for (let i = 0; i < leftover; i++) {
    sorted[i % sorted.length].share_paise += 1;
  }

  return rawShares.map(({ member_id, share_paise, weight }) => ({
    member_id,
    share_paise,
    weight,
  }));
}

export interface MemberBalance {
  memberId: string;
  paidPaise: number;
  consumedPaise: number;
  netPaise: number; // positive = is owed money, negative = owes money
}

/**
 * Computes running paid, consumed, and net balance per member.
 * Handles self-inclusion cleanly: if A pays ₹300 and is in the split for ₹100, net is +₹200.
 */
export function calculateMemberBalances(
  members: TripMember[],
  expenses: Expense[],
): Record<string, MemberBalance> {
  const map: Record<string, MemberBalance> = {};
  for (const m of members) {
    map[m.id] = { memberId: m.id, paidPaise: 0, consumedPaise: 0, netPaise: 0 };
  }

  for (const exp of expenses) {
    if (map[exp.paid_by_member_id]) {
      map[exp.paid_by_member_id].paidPaise += exp.amount_paise;
    }
    for (const share of exp.expense_shares || []) {
      if (map[share.member_id]) {
        map[share.member_id].consumedPaise += share.share_paise;
      }
    }
  }

  for (const id of Object.keys(map)) {
    map[id].netPaise = map[id].paidPaise - map[id].consumedPaise;
  }

  return map;
}

export interface SimplifiedTransfer {
  fromMemberId: string;
  toMemberId: string;
  amountPaise: number;
}

/**
 * Deterministic greedy debt-simplification engine.
 * Cancels circular debts (A->B->C->A) into minimized transfers.
 */
export function simplifyDebts(
  balances: Record<string, MemberBalance>,
): SimplifiedTransfer[] {
  const debtors: { id: string; amount: number }[] = [];
  const creditors: { id: string; amount: number }[] = [];

  for (const b of Object.values(balances)) {
    if (b.netPaise < 0) debtors.push({ id: b.memberId, amount: -b.netPaise });
    else if (b.netPaise > 0)
      creditors.push({ id: b.memberId, amount: b.netPaise });
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const transfers: SimplifiedTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const settle = Math.min(debtors[i].amount, creditors[j].amount);
    if (settle > 0) {
      transfers.push({
        fromMemberId: debtors[i].id,
        toMemberId: creditors[j].id,
        amountPaise: settle,
      });
    }
    debtors[i].amount -= settle;
    creditors[j].amount -= settle;
    if (debtors[i].amount === 0) i++;
    if (creditors[j].amount === 0) j++;
  }

  return transfers;
}
