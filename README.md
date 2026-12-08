# Wayza — Collaborative Multi-Stop Trip Planner & Smart Settlement Assistant

## Chosen Vertical
**Travel & Group Mobility / Smart Collaborative Trip Planning Assistant** — designed for real-world group travel where itineraries evolve mid-trip, travelers join late or leave early, and group expenses need fair, frictionless settlement.

## Approach & Logic
Group travel apps usually fail because they separate itinerary planning from expense splitting and assume every traveler is present for the entire trip. Wayza combines both into a single context-aware workspace built on deterministic financial math plus lightweight AI assistance:

1. **Context-Aware Timeline & Active-Member Filtering (`src/lib/math.ts`):**
   - Each trip member tracks `joined_at` and optional `left_at` timestamps.
   - When logging an expense on a specific date, Wayza automatically filters to active travelers for that date so Day-4 late joiners are never charged for Day-1 bookings.
2. **Integer-Paise Precision & Zero Rounding Drift (`src/lib/math.ts`):**
   - All monetary values are stored and calculated in integer paise (`1 INR = 100 paise`) to prevent floating-point drift.
   - Supports **Equal**, **Exact**, and **Weighted Shares** splits, distributing any remainder paise deterministically so shares always sum to the exact expense total.
3. **Minimal Debt Settlement Graph (`simplifyDebts`):**
   - Computes net balance per member (`paid - consumed`) and runs a greedy two-pointer creditor/debtor matching algorithm (`O(N log N)`) to cancel circular debts into the minimum number of direct transfers.
4. **Smart Assistant Features (`src/lib/aiHelpers.ts`, `src/lib/routeMatch.ts`):**
   - **AI Quick-Fill Expense Parser:** Extracts amount, category, payer, and participants from natural language (e.g., *"Paid ₹2400 for dinner for me, Riya and Aman"*) into an editable form draft—keeping final financial math 100% deterministic.
   - **AI Stop Copilot:** Recommends route-aware pitstops and detours not yet in the itinerary with one-click pinning.
   - **Co-Traveler Route Matching:** Matches open public trips heading along overlapping routes (75%+ match scoring).

## How the Solution Works
1. **Create, Join, or Discover:** Users can create a multi-stop trip (`/create`), join via a 6-character invite code (`/join` or `/join/[code]`), discover open travel groups along a matching route (`/discover`), or launch the pre-seeded **Rajasthan Royal Circuit** demo straight from the homepage.
2. **Interactive Multi-Stop Itinerary (`ItineraryTab` + `TripMap`):** Users reorder stops via drag-and-drop (`@dnd-kit`), switch leg travel modes (car, train, flight, bus, bike, walking), view live pins on a Leaflet map, and accept detour suggestions from the **AI Stop Copilot**.
3. **Smart Expense Ledger (`ExpensesTab` + `AiExpenseParser`):** Users either type a natural-language expense for instant form autofill or enter expenses manually, with automatic active-member filtering by date and fixed-cost flagging.
4. **Minimal Settlement & Analytics (`SettlementTab` + `DayWiseTrendChart`):** Displays minimal direct transfers, generates scannable **UPI Payment QR codes** (`upi://pay?...`), exports a formatted **WhatsApp summary**, tracks two-step settlement confirmation (`Pending → Marked Paid → Confirmed`), and visualizes spend via Recharts (Paid vs. Fair Share, Category Breakdown, and Day-wise Spending Trend).

## Assumptions Made
- **Currency & Sub-units:** Default trip currency is INR (`₹`), with all arithmetic performed in integer sub-units (paise) to avoid floating-point inaccuracies.
- **No Mandatory Auth Friction for Demos:** Collaborative trips use shareable invite codes and member display names/UPI IDs stored in Supabase, with Row Level Security (RLS) policies enabled across all tables.
- **Deterministic AI Guardrails:** Natural-language parsing and stop recommendations operate client-side as structured drafts so users always review before committing data, ensuring zero API-key failure risk and verifiable financial accuracy.
- **Single-Route Ordering:** A trip maintains a minimum of 2 stops (origin and destination); legs automatically rebuild whenever stops are inserted, reordered, or removed.

## Tech Stack
- **Frontend:** Next.js 16 (App Router + Partial Prerendering), React, TypeScript, Tailwind CSS
- **Backend & Database:** Supabase (PostgreSQL + Row Level Security)
- **Maps & Visualization:** Leaflet (`react-leaflet`), Recharts, `react-qr-code`, `@dnd-kit`

## Running Locally
1. Clone the repository and install dependencies:
   ```bash
   npm install

## Extra Features Implemented
- **AI Stop Copilot (`AiStopCopilot`):** Suggests route-aware pitstops and detours not yet on the trip with one-click insertion and automatic leg rebuilding.
- **AI Quick-Fill Expense Parser (`AiExpenseParser`):** Parses natural-language expense descriptions (amount, category, payer, and active participants) into an editable form draft before saving.
- **Co-Traveler Route Discovery (`/discover`):** Matches travelers with open public trips along overlapping routes.
- **UPI QR Codes & WhatsApp Settlement Export:** Generates scannable `upi://pay` QR codes for transfers, formats a shareable WhatsApp summary, and supports a two-step settlement flow (`Pending` → `Marked Paid` → `Confirmed`).
- **Spending Analytics & Day-Wise Trend:** Visualizes paid vs. fair share, category breakdown, and day-by-day spending trends.


## Screenshots

A visual walkthrough of WAYZA's collaborative travel planning, expense management, and settlement experience.

### 1. Homepage & Live Demo Entry
Explore WAYZA's landing page, create-trip flow, join-trip option, and featured Rajasthan demo route.

![WAYZA Homepage and Featured Rajasthan Demo Route](public/screenshots/home-page.png)

### 2. Trip Overview
A comprehensive summary of all the trip details.

![WAYZA Trip Overview](public/screenshots/trip-planning.png)

### 3. Interactive Route Map
Add stops and view various modes of travel.

![WAYZA Map](public/screenshots/map.png)

### 4. Listed Itinerary and AI Features
View journey timeline, edit stops, and us ai to view additional stops along route.

![WAYZA AI Features](public/screenshots/ai-features.png)

### 5. Expense Tracker
Add expenses, view ledgers, and use ai quick-fill for on-the-go management.

![WAYZA Expenses](public/screenshots/expenses.png)

### 6. Trip Members
Manage trip members and review route-match join requests.

![WAYZA Trip Members](public/screenshots/members.png)

### 7. Minimal UPI Settlement
View who owes whom, track payment statuses, and simplify group settlements.

![WAYZA UPI Settlement and Transfers](public/screenshots/settlement.png)

### 8. Charts
View charts for expense breakdown - payment and category wise.

![WAYZA Charts](public/screenshots/charts.png)

### 7. Find Your Group
Discover travel groups with overlapping routes and connect with fellow travelers.

![WAYZA Find Your Group Route Matching](public/screenshots/discover.png)
