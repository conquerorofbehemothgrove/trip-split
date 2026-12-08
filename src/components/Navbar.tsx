'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { Compass, Sun, Moon, Monitor } from 'lucide-react';

const emptySubscribe = () => () => {};

export function Navbar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-color)] bg-[var(--bg-card)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C24130] text-white shadow-sm">
            <Compass className="h-6 w-6" />
          </div>
          <span className="font-serif-display text-2xl font-extrabold leading-none tracking-tight sm:text-[28px]">
            Wayza
          </span>
          <span className="hidden translate-y-0.5 rounded-full bg-[#0F766E]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E] dark:text-teal-300 sm:inline-block">
            Plan · Connect · Settle
          </span>
        </Link>

        {/* Nav Links + Theme Toggle */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/trips"
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              pathname === '/trips'
                ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            My Trips
          </Link>

          <Link
            href="/discover"
            className={`hidden rounded-lg px-3 py-1.5 text-sm font-medium transition sm:inline-block ${
              pathname === '/discover'
                ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            Discover
          </Link>

          {mounted && (
            <div
              role="group"
              aria-label="Theme switcher"
              className="flex items-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-1 text-xs"
            >
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-label="Light mode"
                aria-pressed={theme === 'light'}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition ${
                  theme === 'light'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Light mode"
              >
                <Sun className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-label="Dark mode"
                aria-pressed={theme === 'dark'}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition ${
                  theme === 'dark'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Dark mode"
              >
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Dark</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('system')}
                aria-label="System theme"
                aria-pressed={theme === 'system'}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition ${
                  theme === 'system'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="System theme"
              >
                <Monitor className="h-3.5 w-3.5" />
                <span className="hidden md:inline">System</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}