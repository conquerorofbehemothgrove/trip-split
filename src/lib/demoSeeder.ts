import { supabase, ensureAnonymousAuth, generateJoinCode } from "./supabase";
import { calculateSplits } from "./math";

export async function createOrOpenRajasthanDemo(): Promise<string> {
  const userId = await ensureAnonymousAuth();

  // Create a fresh clone of the Rajasthan Trip so each evaluator can test freely
  const joinCode = generateJoinCode("RAJ");
  const { data: trip, error: tripErr } = await supabase
    .from("trips")
    .insert({
      name: "Rajasthan Royal Circuit (Demo)",
      join_code: joinCode,
      origin: "Delhi",
      destination: "Udaipur",
      start_date: "2026-12-10",
      end_date: "2026-12-15",
      currency: "INR",
      status: "active",
      is_public: true,
      is_demo: true,
      created_by: userId,
    })
    .select()
    .single();

  if (tripErr || !trip)
    throw new Error(tripErr?.message || "Failed to create demo trip");

  // 4 Members: Aman (Admin), Riya, Karan from Day 1; Neha joins Day 4
  const { data: members } = await supabase
    .from("trip_members")
    .insert([
      {
        trip_id: trip.id,
        user_id: userId,
        display_name: "Aman",
        upi_id: "aman@okaxis",
        role: "admin",
        joined_at: "2026-12-10T08:00:00Z",
      },
      {
        trip_id: trip.id,
        display_name: "Riya",
        upi_id: "riya@okhdfcbank",
        role: "member",
        joined_at: "2026-12-10T08:00:00Z",
      },
      {
        trip_id: trip.id,
        display_name: "Karan",
        upi_id: "karan@ybl",
        role: "member",
        joined_at: "2026-12-10T08:00:00Z",
      },
      {
        trip_id: trip.id,
        display_name: "Neha",
        upi_id: "neha@okicici",
        role: "member",
        joined_at: "2026-12-13T09:00:00Z",
      },
    ])
    .select();

  const byName = Object.fromEntries(
    (members || []).map((m) => [m.display_name, m]),
  );

  // 5 Stops: Delhi -> Jaipur -> Ajmer -> Pushkar -> Udaipur
  const { data: stops } = await supabase
    .from("stops")
    .insert([
      {
        trip_id: trip.id,
        name: "Delhi",
        position: 0,
        lat: 28.6139,
        lng: 77.209,
        arrival_at: "2026-12-10T06:00:00Z",
        departure_at: "2026-12-10T08:00:00Z",
        duration_hours: 2,
        notes: "Meet at New Delhi Railway Station",
      },
      {
        trip_id: trip.id,
        name: "Jaipur",
        position: 1,
        lat: 26.9124,
        lng: 75.7873,
        arrival_at: "2026-12-10T13:00:00Z",
        departure_at: "2026-12-12T09:00:00Z",
        duration_hours: 44,
        notes: "Hawa Mahal, Amer Fort & Chokhi Dhani",
      },
      {
        trip_id: trip.id,
        name: "Ajmer",
        position: 2,
        lat: 26.4499,
        lng: 74.6399,
        arrival_at: "2026-12-12T12:00:00Z",
        departure_at: "2026-12-13T10:00:00Z",
        duration_hours: 22,
        notes: "Added mid-trip! Neha joins here on Day 4",
      },
      {
        trip_id: trip.id,
        name: "Pushkar",
        position: 3,
        lat: 26.4897,
        lng: 74.5511,
        arrival_at: "2026-12-13T11:00:00Z",
        departure_at: "2026-12-14T10:00:00Z",
        duration_hours: 23,
        notes: "Pushkar Lake sunset & scooter ride",
      },
      {
        trip_id: trip.id,
        name: "Udaipur",
        position: 4,
        lat: 24.5854,
        lng: 73.7125,
        arrival_at: "2026-12-14T16:00:00Z",
        departure_at: "2026-12-15T20:00:00Z",
        duration_hours: 28,
        notes: "City Palace & Lake Pichola boat ride",
      },
    ])
    .select();

  const sortedStops = (stops || []).sort((a, b) => a.position - b.position);
  if (sortedStops.length === 5) {
    await supabase.from("journey_legs").insert([
      {
        trip_id: trip.id,
        from_stop_id: sortedStops[0].id,
        to_stop_id: sortedStops[1].id,
        travel_mode: "train",
        notes: "Shatabdi Express",
      },
      {
        trip_id: trip.id,
        from_stop_id: sortedStops[1].id,
        to_stop_id: sortedStops[2].id,
        travel_mode: "car",
        notes: "Shared Innova cab",
      },
      {
        trip_id: trip.id,
        from_stop_id: sortedStops[2].id,
        to_stop_id: sortedStops[3].id,
        travel_mode: "bike",
        notes: "Rented scooters",
      },
      {
        trip_id: trip.id,
        from_stop_id: sortedStops[3].id,
        to_stop_id: sortedStops[4].id,
        travel_mode: "bus",
        notes: "RSRTC Volvo",
      },
    ]);
  }

  // Expenses matching the PDF scenario
  const addDemoExpense = async (
    title: string,
    amountRupees: number,
    category: string,
    date: string,
    payerName: string,
    participantNames: string[],
    isFixed = false,
  ) => {
    const amountPaise = Math.round(amountRupees * 100);
    const { data: exp } = await supabase
      .from("expenses")
      .insert({
        trip_id: trip.id,
        title,
        amount_paise: amountPaise,
        category,
        expense_date: date,
        paid_by_member_id: byName[payerName].id,
        split_type: "equal",
        is_fixed: isFixed,
      })
      .select()
      .single();

    if (exp) {
      const shares = calculateSplits(
        amountPaise,
        "equal",
        participantNames.map((n) => ({ memberId: byName[n].id })),
      );
      await supabase
        .from("expense_shares")
        .insert(shares.map((s) => ({ expense_id: exp.id, ...s })));
    }
  };

  await addDemoExpense(
    "Jaipur Heritage Hotel (Fixed)",
    9000,
    "stay",
    "2026-12-10T14:00:00Z",
    "Aman",
    ["Aman", "Riya", "Karan"],
    true,
  );
  await addDemoExpense(
    "Jaipur Traditional Dinner",
    2400,
    "food",
    "2026-12-11T20:00:00Z",
    "Riya",
    ["Aman", "Riya", "Karan"],
  );
  await addDemoExpense(
    "Pushkar Scooter Rental",
    1200,
    "transport",
    "2026-12-13T11:30:00Z",
    "Karan",
    ["Aman", "Riya", "Karan", "Neha"],
  );
  await addDemoExpense(
    "Lake Pichola Sunset Cruise",
    1600,
    "activities",
    "2026-12-14T17:00:00Z",
    "Neha",
    ["Aman", "Riya", "Karan", "Neha"],
  );

  await supabase.from("trip_activity").insert([
    {
      trip_id: trip.id,
      actor_name: "Aman",
      action_text: "created the Rajasthan Royal Circuit trip",
    },
    {
      trip_id: trip.id,
      actor_name: "Riya",
      action_text: "added Jaipur Traditional Dinner (₹2,400)",
    },
    {
      trip_id: trip.id,
      actor_name: "Neha",
      action_text: "joined the trip on Day 4 (excluded from Day 1–2 costs)",
    },
  ]);

  return trip.id;
}

export async function ensurePublicDiscoveryTripsSeeded() {
  const { data: existing } = await supabase
    .from("trips")
    .select("id")
    .eq("is_public", true)
    .limit(1);

  if (existing && existing.length > 0) return;

  await ensureAnonymousAuth();

  const seeds = [
    {
      name: "Rajasthan Explorers",
      join_code: "EXP-101",
      origin: "Delhi",
      destination: "Udaipur",
      start_date: "2026-12-20",
      end_date: "2026-12-25",
      stops: ["Delhi", "Jaipur", "Ajmer", "Pushkar", "Udaipur"],
    },
    {
      name: "Himachal Winter Trail",
      join_code: "HIM-202",
      origin: "Chandigarh",
      destination: "Manali",
      start_date: "2026-12-18",
      end_date: "2026-12-24",
      stops: ["Chandigarh", "Shimla", "Kasol", "Manali"],
    },
    {
      name: "Konkan Coast Roadtrip",
      join_code: "GOA-303",
      origin: "Mumbai",
      destination: "Gokarna",
      start_date: "2026-12-22",
      end_date: "2026-12-28",
      stops: ["Mumbai", "Pune", "Goa", "Gokarna"],
    },
  ];

  for (const s of seeds) {
    const { data: t } = await supabase
      .from("trips")
      .insert({
        name: s.name,
        join_code: s.join_code,
        origin: s.origin,
        destination: s.destination,
        start_date: s.start_date,
        end_date: s.end_date,
        currency: "INR",
        status: "active",
        is_public: true,
        is_demo: false,
      })
      .select()
      .single();

    if (t) {
      await supabase
        .from("stops")
        .insert(
          s.stops.map((name, idx) => ({ trip_id: t.id, name, position: idx })),
        );
      await supabase.from("trip_members").insert([
        { trip_id: t.id, display_name: "Trip Lead", role: "admin" },
        { trip_id: t.id, display_name: "Co-Traveler", role: "member" },
      ]);
    }
  }
}
