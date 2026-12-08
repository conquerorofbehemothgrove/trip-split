'use client';

import { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Expense } from '@/types';

export function DayWiseTrendChart({ expenses }: { expenses: Expense[] }) {
  const data = useMemo(() => {
    const byDay = new Map<string, number>();

    for (const e of expenses) {
      const day = (e.expense_date || e.created_at || '').slice(0, 10);
      if (!day) continue;
      byDay.set(day, (byDay.get(day) || 0) + e.amount_paise / 100);
    }

    return Array.from(byDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({
        date: date.slice(5), // MM-DD
        amount: Math.round(amount),
      }));
  }, [expenses]);

  if (data.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
      <h3 className="font-serif-display text-lg">Day-wise Spending Trend</h3>
      <p className="text-xs text-[var(--text-secondary)]">
        Daily group spend across the trip timeline
      </p>

      <div className="mt-4 h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="wayzaSpend" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#C24130" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#C24130" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11 }}
              stroke="var(--text-secondary)"
            />
            <YAxis
              tick={{ fontSize: 11 }}
              stroke="var(--text-secondary)"
              tickFormatter={(v) => `₹${v}`}
            />
            <Tooltip
              formatter={(value) => [
                `₹${Number(value ?? 0).toLocaleString('en-IN')}`,
                'Spent',
              ]}
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-card)',
                fontSize: '12px',
              }}
            />
            <Area
              type="monotone"
              dataKey="amount"
              stroke="#C24130"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#wayzaSpend)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}