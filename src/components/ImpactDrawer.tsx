"use client";

import type { BlastResult } from "@/lib/types";

interface ImpactDrawerProps {
  blast: BlastResult | null;
  loading?: boolean;
  failedId: string | null;
}

export function ImpactDrawer({ blast, loading, failedId }: ImpactDrawerProps) {
  if (!failedId) {
    return (
      <aside className="flex h-full w-96 shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface)] p-6">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
          Impact
        </p>
        <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">
          Choose a service on the left or click a node in the topology to see
          blast radius, dependency paths, and who to page.
        </p>
      </aside>
    );
  }

  if (loading || !blast) {
    return (
      <aside className="flex h-full w-96 shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="h-6 w-32 animate-pulse rounded bg-[var(--bg)]" />
        <div className="mt-6 h-24 animate-pulse rounded-xl bg-[var(--bg)]" />
        <div className="mt-4 space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-[var(--bg)]" />
          ))}
        </div>
      </aside>
    );
  }

  const syncCount = blast.impacted.filter((s) => s.kind === "sync").length;
  const asyncCount = blast.impacted.filter((s) => s.kind === "async").length;

  return (
    <aside className="flex h-full w-96 shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface)]">
      <div className="border-b border-[var(--border)] p-6">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
          Blast radius
        </p>
        <h2 className="mt-2 text-xl font-semibold text-[var(--accent)]">
          {blast.failed.name} is down
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {blast.impacted.length} impacted · max {blast.maxHops} hop
          {blast.maxHops === 1 ? "" : "s"} · {syncCount} hard / {asyncCount}{" "}
          degraded
        </p>
      </div>

      {blast.pager && (
        <div className="border-b border-[var(--border)] p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
            Page now
          </p>
          <div className="mt-3 rounded-xl border border-[var(--accent)] bg-[#2a2210] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-black">
                {blast.pager.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)}
              </div>
              <div>
                <p className="font-semibold">{blast.pager.name}</p>
                <p className="text-sm text-[var(--muted)]">
                  Primary on-call · {blast.owner?.name}
                </p>
                <p className="font-mono text-xs text-[var(--accent)]">
                  {blast.pager.handle}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        <p className="mb-3 text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
          Impacted services
        </p>
        {blast.impacted.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            No upstream services depend on this node directly.
          </p>
        ) : (
          <ul className="space-y-2">
            {blast.impacted.map((service) => (
              <li
                key={service.id}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{service.name}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] uppercase ${
                      service.kind === "async"
                        ? "bg-[#1a2430] text-[#8bb8e8]"
                        : "bg-[#3a1515] text-[var(--danger)]"
                    }`}
                  >
                    {service.kind === "async" ? "degraded" : "down"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {service.hops} hop{service.hops === 1 ? "" : "s"} ·{" "}
                  {service.teamName}
                </p>
              </li>
            ))}
          </ul>
        )}

        {blast.sharedFate.length > 0 && (
          <div className="mt-6">
            <p className="mb-3 text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
              Shared fate
            </p>
            <ul className="space-y-2">
              {blast.sharedFate.slice(0, 5).map((pair, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-[#3a2a10] bg-[#1a1608] px-3 py-2 text-sm"
                >
                  <span className="text-[var(--accent)]">{pair.serviceA.name}</span>
                  {" and "}
                  <span className="text-[var(--accent)]">{pair.serviceB.name}</span>
                  {" both depend on "}
                  <span className="font-medium">{pair.shared.name}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </aside>
  );
}
