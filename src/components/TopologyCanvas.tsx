"use client";

import type { BlastResult, TopologyData } from "@/lib/types";
import { layoutByLayer } from "@/lib/layout";
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo } from "react";

interface TopologyCanvasProps {
  topology: TopologyData | null;
  failedId: string | null;
  blast: BlastResult | null;
  onSelect: (id: string) => void;
}

function nodeStyle(state: "default" | "failed" | "impacted" | "degraded") {
  const base = {
    borderRadius: 12,
    borderWidth: 2,
    padding: "10px 14px",
    fontSize: 12,
    fontWeight: 600,
    minWidth: 120,
    textAlign: "center" as const,
  };

  switch (state) {
    case "failed":
      return {
        ...base,
        background: "#2a2210",
        borderColor: "var(--accent)",
        color: "var(--accent)",
      };
    case "impacted":
      return {
        ...base,
        background: "#2a1418",
        borderColor: "var(--danger)",
        color: "#ffb4b4",
      };
    case "degraded":
      return {
        ...base,
        background: "#1a2430",
        borderColor: "#5a7a9a",
        color: "#b8d4f0",
      };
    default:
      return {
        ...base,
        background: "var(--surface)",
        borderColor: "var(--border)",
        color: "var(--text)",
      };
  }
}

export function TopologyCanvas({
  topology,
  failedId,
  blast,
  onSelect,
}: TopologyCanvasProps) {
  const impactedIds = useMemo(
    () => new Set(blast?.impacted.map((s) => s.id) ?? []),
    [blast],
  );

  const degradedIds = useMemo(
    () =>
      new Set(
        blast?.impacted.filter((s) => s.kind === "async").map((s) => s.id) ?? [],
      ),
    [blast],
  );

  const pathEdgeKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const path of blast?.paths ?? []) {
      for (let i = 0; i < path.nodes.length - 1; i++) {
        keys.add(`${path.nodes[i].id}->${path.nodes[i + 1].id}`);
      }
    }
    return keys;
  }, [blast]);

  const { nodes, edges } = useMemo(() => {
    if (!topology) return { nodes: [] as Node[], edges: [] as Edge[] };

    const layers = Object.fromEntries(
      topology.services.map((s) => [s.id, s.layer]),
    );
    const positions = layoutByLayer(
      topology.services.map((s) => s.id),
      layers,
    );

    const nodes: Node[] = topology.services.map((service) => {
      let state: "default" | "failed" | "impacted" | "degraded" = "default";
      if (service.id === failedId) state = "failed";
      else if (degradedIds.has(service.id)) state = "degraded";
      else if (impactedIds.has(service.id)) state = "impacted";

      return {
        id: service.id,
        position: positions[service.id] ?? { x: 0, y: 0 },
        data: { label: service.name },
        style: nodeStyle(state),
        className: service.id === failedId ? "pulse-failed" : undefined,
      };
    });

    const edges: Edge[] = topology.edges.map((edge) => {
      const onPath = pathEdgeKeys.has(`${edge.source}->${edge.target}`);
      const isAsync = edge.kind === "async";
      const dim =
        failedId &&
        !onPath &&
        edge.source !== failedId &&
        edge.target !== failedId;

      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        animated: onPath,
        style: {
          stroke: onPath
            ? "var(--accent)"
            : dim
              ? "#243040"
              : isAsync
                ? "#5a7a9a"
                : "#3d5166",
          strokeWidth: onPath ? 3 : 1.5,
          strokeDasharray: isAsync ? "6 4" : undefined,
          opacity: dim ? 0.35 : 1,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: onPath ? "var(--accent)" : "#3d5166",
        },
      };
    });

    return { nodes, edges };
  }, [topology, failedId, impactedIds, degradedIds, pathEdgeKeys]);

  if (!topology) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-[var(--muted)]">
        Loading topology…
      </div>
    );
  }

  if (!failedId) {
    return (
      <div className="relative h-full">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          onNodeClick={(_, node) => onSelect(node.id)}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={24} color="#1e2a36" />
          <Controls showInteractive={false} />
        </ReactFlow>
        <div className="pointer-events-none absolute inset-x-0 top-6 flex justify-center">
          <div className="rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-4 py-2 text-sm text-[var(--muted)] backdrop-blur">
            Select a service to simulate failure
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        onNodeClick={(_, node) => onSelect(node.id)}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={24} color="#1e2a36" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
