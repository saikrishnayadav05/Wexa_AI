"use client";

interface DbDownProps {
  message: string;
  onRetry: () => void;
}

export function DbDown({ message, onRetry }: DbDownProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-6 text-center">
      <div className="max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#3a1515] text-[var(--danger)]">
          !
        </div>
        <h1 className="text-xl font-semibold">Pulse can&apos;t reach CognoDB</h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
          {message}
        </p>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Check that your instance is running and{" "}
          <code className="rounded bg-[var(--bg)] px-1 py-0.5 font-mono text-xs">
            .env.local
          </code>{" "}
          has the correct URI and password. Run{" "}
          <code className="rounded bg-[var(--bg)] px-1 py-0.5 font-mono text-xs">
            npm run seed
          </code>{" "}
          if the database is empty.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-black transition hover:brightness-110"
        >
          Retry connection
        </button>
      </div>
    </div>
  );
}
