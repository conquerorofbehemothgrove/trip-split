import { describe, it, expect, vi, afterEach } from "vitest";
import {
  toPaise,
  calculateSplits,
  calculateMemberBalances,
  simplifyDebts,
  getActiveMembersForDate,
} from "@/lib/math";
import { parseNaturalExpense, suggestStopsForRoute } from "@/lib/aiHelpers";
import { calculateRouteMatch } from "@/lib/routeMatch";
import { geocodePlace } from "@/lib/geocode";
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

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Wayza Financial Math (Integer Paise)", () => {
  it("converts rupees to exact integer paise without floating-point drift", () => {
    expect(toPaise(19.99)).toBe(1999);
    expect(toPaise(2400)).toBe(240000);
    expect(toPaise(0)).toBe(0);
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

  it("handles single-member splits cleanly", () => {
    const shares = calculateSplits(5500, "equal", [
      { memberId: "solo", exactPaise: 0, weight: 1 },
    ]);
    expect(shares).toEqual([{ member_id: "solo", share_paise: 5500, weight: 1 }]);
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

  it("excludes Day-4 joiner from Days 1-3 and includes them from Day 4 onward", () => {
    const members = [
      mockMember("aman", "Aman", "2026-12-10T08:00:00Z"),
      mockMember("neha", "Neha", "2026-12-13T09:00:00Z"),
    ];

    expect(getActiveMembersForDate(members, "2026-12-10").map((m) => m.id)).toEqual(["aman"]);
    expect(getActiveMembersForDate(members, "2026-12-12").map((m) => m.id)).toEqual(["aman"]);
    expect(getActiveMembersForDate(members, "2026-12-13").map((m) => m.id)).toEqual([
      "aman",
      "neha",
    ]);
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

  it("returns zero transfers when all balances are already settled", () => {
    const members = [mockMember("a", "Aman"), mockMember("b", "Riya")];
    const balances = calculateMemberBalances(members, []);
    expect(simplifyDebts(balances)).toEqual([]);
  });
});

describe("Wayza Route Matching (Find Your Group)", () => {
  it("qualifies identical multi-stop routes with a 100% score", () => {
    const result = calculateRouteMatch(
      ["Delhi", "Jaipur", "Ajmer", "Udaipur"],
      ["Delhi", "Jaipur", "Ajmer", "Udaipur"],
    );

    expect(result.score).toBe(100);
    expect(result.qualifies).toBe(true);
    expect(result.sharedStops).toEqual(["Delhi", "Jaipur", "Ajmer", "Udaipur"]);
  });

  it("qualifies partial overlapping routes at or above 75% in order", () => {
    const result = calculateRouteMatch(
      ["Delhi", "Jaipur", "Pushkar", "Udaipur"],
      ["Delhi", "Jaipur", "Ajmer", "Pushkar", "Udaipur"],
    );

    expect(result.score).toBe(100);
    expect(result.qualifies).toBe(true);
    expect(result.sharedStops).toEqual(["Delhi", "Jaipur", "Pushkar", "Udaipur"]);
  });

  it("normalizes casing, whitespace, and punctuation when matching stops", () => {
    const result = calculateRouteMatch(
      ["  delhi ", "JAIPUR!", "udaipur"],
      ["Delhi", "Jaipur", "Udaipur"],
    );

    expect(result.score).toBe(100);
    expect(result.qualifies).toBe(true);
  });

  it("rejects reversed routes and routes with fewer than 2 stops", () => {
    const reversed = calculateRouteMatch(
      ["Udaipur", "Pushkar", "Jaipur", "Delhi"],
      ["Delhi", "Jaipur", "Pushkar", "Udaipur"],
    );
    expect(reversed.qualifies).toBe(false);
    expect(reversed.score).toBe(25);

    const tooShort = calculateRouteMatch(["Delhi"], ["Delhi", "Jaipur"]);
    expect(tooShort).toEqual({
      score: 0,
      sharedStops: [],
      qualifies: false,
      datesOverlap: null,
    });
  });

  it("computes date overlap accurately when dates are provided", () => {
    const overlapping = calculateRouteMatch(
      ["Delhi", "Jaipur"],
      ["Delhi", "Jaipur"],
      { start: "2026-12-12", end: "2026-12-18" },
      { start: "2026-12-10", end: "2026-12-15" },
    );
    expect(overlapping.datesOverlap).toBe(true);

    const nonOverlapping = calculateRouteMatch(
      ["Delhi", "Jaipur"],
      ["Delhi", "Jaipur"],
      { start: "2026-12-20", end: "2026-12-25" },
      { start: "2026-12-10", end: "2026-12-15" },
    );
    expect(nonOverlapping.datesOverlap).toBe(false);
  });
});

describe("Wayza Geocoding Utility", () => {
  it("resolves built-in Indian cities instantly without network calls", async () => {
    const coords = await geocodePlace("  Jaipur ");
    expect(coords).toEqual({ lat: 26.9124, lng: 75.7873 });
  });

  it("returns null gracefully when remote geocoding fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network offline")),
    );

    const coords = await geocodePlace("Unknown Imaginary Village 999");
    expect(coords).toBeNull();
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