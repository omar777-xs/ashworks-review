"use client";

import AppError from "./(app)/error";

/** Catches what the app layout itself throws (its own error page only covers the pages inside it). */
export default function LocaleError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="p-6">
      <AppError {...props} />
    </main>
  );
}
