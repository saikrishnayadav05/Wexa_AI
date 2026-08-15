"use client";

import { DbDown } from "@/components/DbDown";
import { ImpactDrawer } from "@/components/ImpactDrawer";
import { ServiceRail } from "@/components/ServiceRail";
import { TopologyCanvas } from "@/components/TopologyCanvas";
import type { BlastResult, HealthStatus, ServiceSummary, TopologyData } from "@/lib/types";
import { useCallback, useEffect, useState } from "react";

export function PulseApp() {
  const [services, setServices] = useState<ServiceSummary[]>([]);
  const [topology, setTopology] = useState<TopologyData | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [blast, setBlast] = useState<BlastResult | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingBlast, setLoadingBlast] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/health");
      const data = (await res.json()) as HealthStatus;
      setHealth(data);
      return data.ok;
    } catch {
      setHealth({ ok: false, message: "Unable to reach API" });
      return false;
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setDbError(null);
    try {
      const res = await fetch("/api/services");
      if (res.status === 503) {
        const body = await res.json();
        setDbError(body.error ?? "Database unreachable");
        return;
      }
      if (!res.ok) throw new Error("Failed to load services");
      const data = await res.json();
      setServices(data.services);
      setTopology(data.topology);
    } catch {
      setDbError("Failed to load services from the API.");
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadBlast = useCallback(async (serviceId: string) => {
    setLoadingBlast(true);
    try {
      const res = await fetch(`/api/blast?serviceId=${encodeURIComponent(serviceId)}`);
      if (res.status === 503) {
        const body = await res.json();
        setDbError(body.error ?? "Database unreachable");
        setBlast(null);
        return;
      }
      if (!res.ok) {
        setBlast(null);
        return;
      }
      const data = (await res.json()) as BlastResult;
      setBlast(data);
    } catch {
      setBlast(null);
    } finally {
      setLoadingBlast(false);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    const ok = await loadHealth();
    if (ok) await loadCatalog();
    else setDbError("Database unreachable. Check CognoDB credentials.");
  }, [loadHealth, loadCatalog]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fail = params.get("fail");
    if (fail) {
      setSelectedId(fail);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      const url = new URL(window.location.href);
      url.searchParams.set("fail", selectedId);
      window.history.replaceState({}, "", url.toString());
      loadBlast(selectedId);
    } else {
      setBlast(null);
      const url = new URL(window.location.href);
      url.searchParams.delete("fail");
      window.history.replaceState({}, "", url.toString());
    }
  }, [selectedId, loadBlast]);

  const handleSelect = (id: string) => {
    setSelectedId(id);
  };

  if (dbError && !loadingCatalog && services.length === 0) {
    return <DbDown message={dbError} onRetry={bootstrap} />;
  }

  return (
    <div className="flex h-screen flex-col bg-[var(--bg)]">
      <header className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            Pulse
            <span className="ml-2 text-sm font-normal text-[var(--muted)]">
              Shoply production
            </span>
          </h1>
          <p className="text-xs text-[var(--muted)]">
            See how far an outage really goes
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${
              health?.ok
                ? "border-[#1a3d2a] bg-[#0f2418] text-[var(--healthy)]"
                : "border-[#3a1515] bg-[#241010] text-[var(--danger)]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                health?.ok ? "bg-[var(--healthy)]" : "bg-[var(--danger)]"
              }`}
            />
            {health?.ok ? "CognoDB connected" : "CognoDB offline"}
          </span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <ServiceRail
          services={services}
          selectedId={selectedId}
          query={query}
          onQueryChange={setQuery}
          onSelect={handleSelect}
          loading={loadingCatalog}
        />

        <main className="min-w-0 flex-1">
          <TopologyCanvas
            topology={topology}
            failedId={selectedId}
            blast={blast}
            onSelect={handleSelect}
          />
        </main>

        <ImpactDrawer
          blast={blast}
          loading={loadingBlast}
          failedId={selectedId}
        />
      </div>
    </div>
  );
}
