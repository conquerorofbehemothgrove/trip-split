import { TripMember, TripStop } from '@/types';

export interface ParsedExpenseDraft {
  title: string;
  amount: string; // rupees string for form input
  category: 'food' | 'stay' | 'transport' | 'activity' | 'other';
  paidBy: string;
  participants: string[];
}

export interface SuggestedStop {
  name: string;
  lat: number;
  lng: number;
  mode: 'car' | 'train' | 'bus' | 'flight' | 'bike' | 'walk';
  tag: string;
  reason: string;
}

/**
 * Parses natural language like:
 * "Paid ₹2400 for dinner for me, Riya and Aman"
 * Returns a draft for the user to review before saving.
 */
export function parseNaturalExpense(
  input: string,
  members: TripMember[],
  currentMemberId: string
): ParsedExpenseDraft {
  const text = input.trim();
  const lower = text.toLowerCase();

  // 1. Extract amount (supports ₹2400, Rs. 2,400, 2400)
  const amountMatch = text.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i);
  const amount = amountMatch ? amountMatch[1].replace(/,/g, '') : '';

  // 2. Detect category
  let category: ParsedExpenseDraft['category'] = 'other';
  if (/(dinner|lunch|breakfast|food|cafe|coffee|chai|snacks|meal|drinks|pizza|thali)/i.test(lower)) {
    category = 'food';
  } else if (/(hotel|stay|hostel|airbnb|room|resort|camp|homestay)/i.test(lower)) {
    category = 'stay';
  } else if (/(cab|uber|ola|taxi|auto|train|flight|bus|fuel|petrol|toll|metro|ticket)/i.test(lower)) {
    category = 'transport';
  } else if (/(fort|museum|safari|boating|rafting|entry|show|zipline|trek|activity)/i.test(lower)) {
    category = 'activity';
  }

  // 3. Detect payer (defaults to current user unless "<Name> paid" is found)
  let paidBy = currentMemberId;
  for (const m of members) {
    const first = m.display_name.split(' ')[0].toLowerCase();
    const payerRegex = new RegExp(`\\b${first}\\b\\s+(paid|spent|booked|covered)`, 'i');
    if (payerRegex.test(lower)) {
      paidBy = m.id;
      break;
    }
  }

  // 4. Detect participants
  const matchedIds = new Set<string>();
  if (/\b(me|i|myself)\b/i.test(lower) && currentMemberId) {
    matchedIds.add(currentMemberId);
  }
  for (const m of members) {
    const first = m.display_name.split(' ')[0].toLowerCase();
    if (new RegExp(`\\b${first}\\b`, 'i').test(lower)) {
      matchedIds.add(m.id);
    }
  }
  // If "everyone" / "all" or no specific names found, default to all members
  const participants =
    /\b(everyone|all|group|us)\b/i.test(lower) || matchedIds.size === 0
      ? members.map((m) => m.id)
      : Array.from(matchedIds);

  // 5. Extract a clean title
  let title = text
    .replace(/(?:i\s+)?(?:paid|spent|booked|covered)\s*/gi, '')
    .replace(/(?:₹|rs\.?|inr)?\s*\d[\d,]*(?:\.\d{1,2})?/gi, '')
    .replace(/\b(for|with|split|between|among|and|me|myself|everyone|all)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const m of members) {
    const first = m.display_name.split(' ')[0];
    title = title.replace(new RegExp(`\\b${first}\\b`, 'gi'), '').trim();
  }
  title = title.replace(/^[,.\-\s]+|[,.\-\s]+$/g, '');
  if (!title) {
    title = category.charAt(0).toUpperCase() + category.slice(1) + ' expense';
  } else {
    title = title.charAt(0).toUpperCase() + title.slice(1);
  }

  return { title, amount, category, paidBy, participants };
}

const CURATED_DETOURS: SuggestedStop[] = [
  {
    name: 'Jodhpur',
    lat: 26.2389,
    lng: 73.0243,
    mode: 'car',
    tag: 'Blue City Detour',
    reason: 'Fits naturally between Pushkar and Udaipur—Mehrangarh Fort & stepwells.',
  },
  {
    name: 'Chittorgarh',
    lat: 24.8887,
    lng: 74.6269,
    mode: 'car',
    tag: 'Heritage Pitstop',
    reason: '2 hours from Udaipur; India’s largest hill fort along the highway.',
  },
  {
    name: 'Kumbhalgarh',
    lat: 25.1476,
    lng: 73.5872,
    mode: 'car',
    tag: 'Scenic Fort',
    reason: 'Great half-day stop before Udaipur with the 36 km Great Wall of India.',
  },
  {
    name: 'Ranthambore',
    lat: 26.0173,
    lng: 76.5026,
    mode: 'train',
    tag: 'Wildlife Safari',
    reason: 'Easy 2.5-hour train hop from Jaipur for a morning tiger safari.',
  },
  {
    name: 'Mount Abu',
    lat: 24.5926,
    lng: 72.7156,
    mode: 'car',
    tag: 'Hill Station',
    reason: 'Cooler climate & Dilwara Temples, 3 hours southwest of Udaipur.',
  },
];

export function suggestStopsForRoute(existingStops: TripStop[]): SuggestedStop[] {
  const existingNames = new Set(existingStops.map((s) => s.name.toLowerCase()));
  return CURATED_DETOURS.filter((d) => !existingNames.has(d.name.toLowerCase())).slice(0, 3);
}