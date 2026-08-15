"use client";

import type { ServiceSummary } from "@/lib/types";
import { LAYER_LABELS } from "@/lib/layout";

interface ServiceRailProps {
  services: ServiceSummary[];
  selectedId: string | null;
  query: string;
  onQueryChange: (value: string) => void;
  onSelect: (id: string) => void;
  loading?: boolean;
}

const LAYER_ORDER = ["edge", "app", "data", "platform"] as const;

export function ServiceRail({
  services,
  selectedId,
  query,
  onQueryChange,
  onSelect,
  loading,
}: ServiceRailProps) {
  const normalized = query.trim().toLowerCase();
  const filtered = normalized
    ? services.filter(
        (s) =>
          s.name.toLowerCase().includes(normalized) ||
          s.id.toLowerCase().includes(normalized),
      )
    : services;

  const grouped = LAYER_ORDER.map((layer) => ({
    layer,
    items: filtered.filter((s) => s.layer === layer),
  })).filter((g) => g.items.length > 0);

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      <div className="border-b border-[var(--border)] p-4">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
          Services
        </p>
        <input
          type="search"
          placeholder="Search services…"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          className="mt-3 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] outline-none ring-[var(--accent)] focus:ring-2"
        />
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-12 animate-pulse rounded-lg bg-[var(--bg)]"
              />
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <p className="px-2 py-6 text-sm text-[var(--muted)]">
            No services match your search.
          </p>
        ) : (
          grouped.map(({ layer, items }) => (
            <div key={layer} className="mb-4">
              <p className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-[var(--muted)]">
                {LAYER_LABELS[layer]}
              </p>
              <ul className="space-y-1">
                {items.map((service) => {
                  const selected = service.id === selectedId;
                  return (
                    <li key={service.id}>
                      <button
                        type="button"
                        onClick={() => onSelect(service.id)}
                        className={`w-full rounded-lg border px-3 py-2 text-left transition ${
                          selected
                            ? "border-[var(--accent)] bg-[#2a2210] text-[var(--text)]"
                            : "border-transparent bg-transparent text-[var(--text)] hover:border-[var(--border)] hover:bg-[var(--bg)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium">{service.name}</span>
                          {service.tier === "critical" && (
                            <span className="rounded bg-[#3a1515] px-1.5 py-0.5 text-[10px] uppercase text-[var(--danger)]">
                              crit
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--muted)]">
                          {service.id}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
