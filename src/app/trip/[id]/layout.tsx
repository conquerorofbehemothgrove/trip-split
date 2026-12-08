import { Suspense } from "react";

export default function TripLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-[var(--text-secondary)]">
          Loading your Wayza workspace...
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
