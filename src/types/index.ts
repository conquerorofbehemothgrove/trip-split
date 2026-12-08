export type TravelMode =
  "car" | "bus" | "train" | "flight" | "bike" | "walking";
export type ExpenseCategory =
  "stay" | "food" | "transport" | "activities" | "shopping" | "other";
export type SplitType = "equal" | "exact" | "shares";

export interface Trip {
  id: string;
  name: string;
  join_code: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  currency: string;
  status: "active" | "closed";
  is_public: boolean;
  is_demo: boolean;
  created_by: string | null;
  created_at: string;
}

export interface TripMember {
  id: string;
  trip_id: string;
  user_id: string | null;
  display_name: string;
  upi_id: string | null;
  role: "admin" | "member";
  joined_at: string;
  left_at: string | null;
}

export interface TripStop {
  id: string;
  trip_id: string;
  name: string;
  position: number;
  lat: number | null;
  lng: number | null;
  arrival_at: string | null;
  departure_at: string | null;
  duration_hours: number | null;
  notes: string | null;
}
export type Stop = TripStop;

export interface JourneyLeg {
  id: string;
  trip_id: string;
  from_stop_id: string;
  to_stop_id: string;
  travel_mode: TravelMode;
  notes: string | null;
}

export interface Expense {
  id: string;
  trip_id: string;
  title: string;
  amount_paise: number;
  category: ExpenseCategory;
  expense_date: string;
  paid_by_member_id: string;
  split_type: SplitType;
  is_fixed: boolean;
  receipt_url: string | null;
  created_at: string;
  expense_shares?: ExpenseShare[];
}

export interface ExpenseShare {
  id: string;
  expense_id: string;
  member_id: string;
  share_paise: number;
  weight: number;
}

export interface Settlement {
  id: string;
  trip_id: string;
  from_member_id: string;
  to_member_id: string;
  amount_paise: number;
  status: "pending" | "marked_paid" | "confirmed";
  paid_at: string | null;
  confirmed_at: string | null;
}

export interface TripActivity {
  id: string;
  trip_id: string;
  actor_name: string;
  action_text: string;
  created_at: string;
}

export interface JoinRequest {
  id: string;
  trip_id: string;
  user_id: string | null;
  display_name: string;
  upi_id: string | null;
  message: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}
