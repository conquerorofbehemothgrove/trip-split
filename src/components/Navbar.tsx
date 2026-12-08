'use client';

import Link from 'next/link';
import { useTheme } from 'next-themes';
import { Compass, Moon, Sun, Monitor } from 'lucide-react';
import { useEffect, useState } from 'react';

export function Navbar() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-color)] bg-[var(--bg-card)]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C24130] text-white shadow-sm">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <span className="font-serif-display text-xl tracking-tight">TripSplit</span>
            <span className="ml-2 hidden rounded-full bg-[#0F766E]/10 px-2 py-0.5 text-[11px] font-medium text-[#0F766E] dark:text-teal-300 sm:inline-block">
              Plan · Connect · Settle
            </span>
          </div>
        </Link>

        {mounted && (
          <div className="flex items-center gap-1 rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] p-1">
            {[
              { id: 'light', icon: Sun, label: 'Light' },
              { id: 'dark', icon: Moon, label: 'Dark' },
              { id: 'system', icon: Monitor, label: 'System' },
            ].map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                onClick={() => setTheme(id)}
                title={`${label} theme`}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  theme === id
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}