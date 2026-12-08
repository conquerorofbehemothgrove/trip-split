'use client';

import { useState } from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { TripMember } from '@/types';
import { parseNaturalExpense, ParsedExpenseDraft } from '@/lib/aiHelpers';

export function AiExpenseParser({
  members,
  currentMemberId,
  onApplyDraft,
}: {
  members: TripMember[];
  currentMemberId: string;
  onApplyDraft: (draft: ParsedExpenseDraft) => void;
}) {
  const [text, setText] = useState('');
  const [applied, setApplied] = useState(false);

  const handleParse = () => {
    if (!text.trim()) return;
    const draft = parseNaturalExpense(text, members, currentMemberId);
    onApplyDraft(draft);
    setApplied(true);
    setTimeout(() => setApplied(false), 2500);
  };

  return (
    <div className="rounded-2xl border border-[#0F766E]/30 bg-[#0F766E]/5 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] dark:text-teal-300">
          <Sparkles className="h-4 w-4" />
          AI Quick-Fill Expense
        </div>
        <span className="text-[11px] text-[var(--text-secondary)]">
          Reviews in form · Math stays 100% deterministic
        </span>
      </div>

      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleParse())}
          placeholder='e.g. "Paid ₹2400 for dinner for me, Riya and Aman"'
          className="flex-1 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2 text-sm outline-none focus:border-[#0F766E]"
        />
        <button
          type="button"
          onClick={handleParse}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0c615a]"
        >
          {applied ? 'Filled Form!' : 'Parse'} <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}