import { describe, it, expect } from "vitest";
import {
  toPaise,
  calculateSplits,
  calculateMemberBalances,
  simplifyDebts,
  getActiveMembersForDate,
} from "@/lib/math";
import { parseNaturalExpense, suggestStopsForRoute } from "@/lib/aiHelpers";
import type { TripMember, Expense, TripStop } from "@/types";

const mockMember = (
  id: string,
  display_name: string,
  joined_at = "2026-03-01T00:00:00Z",
  left_at: string | null = null,
): TripMember =>
  ({
    id,
    trip_id: "trip-1",
    display_name,
    role: "member",
    upi_id: `${display_name.toLowerCase()}@upi`,
    joined_at,
    left_at,
  }) as unknown as TripMember;

describe("Wayza Financial Math (Integer Paise)", () => {
  it("converts rupees to exact integer paise without floating-point drift", () => {
    expect(toPaise(19.99)).toBe(1999);
    expect(toPaise(2400)).toBe(240000);
  });

  it("distributes equal splits with zero paise loss on indivisible totals", () => {
    const shares = calculateSplits(1000, "equal", [
      { memberId: "a", exactPaise: 0, weight: 1 },
      { memberId: "b", exactPaise: 0, weight: 1 },
      { memberId: "c", exactPaise: 0, weight: 1 },
    ]);

    const sum = shares.reduce((acc, s) => acc + s.share_paise, 0);
    expect(sum).toBe(1000);
    for (const s of shares) {
      expect([333, 334]).toContain(s.share_paise);
    }
  });

  it("supports exact and weighted share splits", () => {
    const exact = calculateSplits(1000, "exact", [
      { memberId: "a", exactPaise: 700, weight: 1 },
      { memberId: "b", exactPaise: 300, weight: 1 },
    ]);
    expect(exact.map((s) => s.share_paise)).toEqual([700, 300]);

    const weighted = calculateSplits(1000, "shares", [
      { memberId: "a", exactPaise: 0, weight: 3 },
      { memberId: "b", exactPaise: 0, weight: 1 },
    ]);
    expect(weighted.map((s) => s.share_paise)).toEqual([750, 250]);
  });

  it("throws when exact split amounts do not sum to expense total", () => {
    expect(() =>
      calculateSplits(1000, "exact", [
        { memberId: "a", exactPaise: 400, weight: 1 },
        { memberId: "b", exactPaise: 400, weight: 1 },
      ]),
    ).toThrow();
  });

  it("filters out late joiners and early leavers for a given expense date", () => {
    const members = [
      mockMember("full", "Aarna", "2026-03-01T00:00:00Z", null),
      mockMember("late", "Riya", "2026-03-05T00:00:00Z", null),
      mockMember("early", "Aman", "2026-03-01T00:00:00Z", "2026-03-02T00:00:00Z"),
    ];

    const active = getActiveMembersForDate(members, "2026-03-03");
    expect(active.map((m) => m.id)).toEqual(["full"]);
  });

  it("cancels circular debts into the minimum number of transfers", () => {
    const members = [
      mockMember("a", "Aarna"),
      mockMember("b", "Riya"),
      mockMember("c", "Aman"),
    ];

    const expenses = [
      {
        id: "e1",
        trip_id: "trip-1",
        title: "Jaipur Cab",
        amount_paise: 20000,
        category: "transport",
        expense_date: "2026-03-02T12:00:00Z",
        paid_by_member_id: "a",
        split_type: "equal",
        is_fixed: false,
        expense_shares: [
          { id: "s1", expense_id: "e1", member_id: "a", share_paise: 10000, weight: 1 },
          { id: "s2", expense_id: "e1", member_id: "b", share_paise: 10000, weight: 1 },
        ],
      },
      {
        id: "e2",
        trip_id: "trip-1",
        title: "Pushkar Lunch",
        amount_paise: 20000,
        category: "food",
        expense_date: "2026-03-02T14:00:00Z",
        paid_by_member_id: "b",
        split_type: "equal",
        is_fixed: false,
        expense_shares: [
          { id: "s3", expense_id: "e2", member_id: "b", share_paise: 10000, weight: 1 },
          { id: "s4", expense_id: "e2", member_id: "c", share_paise: 10000, weight: 1 },
        ],
      },
    ] as unknown as Expense[];

    const balances = calculateMemberBalances(members, expenses);
    const transfers = simplifyDebts(balances);

    expect(transfers).toHaveLength(1);
    expect(transfers[0]).toEqual({
      fromMemberId: "c",
      toMemberId: "a",
      amountPaise: 10000,
    });
  });
});

describe("Wayza AI Assistant Helpers", () => {
  it("parses natural-language expenses into structured editable drafts", () => {
    const members = [
      mockMember("m1", "Aarna"),
      mockMember("m2", "Riya"),
      mockMember("m3", "Aman"),
      mockMember("m4", "Kabir"),
    ];

    const draft = parseNaturalExpense(
      "Paid ₹2400 for dinner for me, Riya and Aman",
      members,
      "m1",
    );

    expect(draft.amount).toBe("2400");
    expect(draft.category).toBe("food");
    expect(draft.paidBy).toBe("m1");
    expect(draft.participants.sort()).toEqual(["m1", "m2", "m3"]);
  });

  it("suggests route detours excluding stops already on the itinerary", () => {
    const existing = [
      { id: "1", name: "Jaipur", position: 0 },
      { id: "2", name: "Jodhpur", position: 1 },
    ] as unknown as TripStop[];

    const suggestions = suggestStopsForRoute(existing);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.some((s) => s.name === "Jodhpur")).toBe(false);
  });
});
