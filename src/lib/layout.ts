"use client";

import type { ServiceLayer } from "@/lib/types";

const LAYER_ORDER: ServiceLayer[] = ["edge", "app", "data", "platform"];
const LAYER_Y: Record<ServiceLayer, number> = {
  edge: 0,
  app: 180,
  data: 360,
  platform: 540,
};

export function layoutByLayer(
  serviceIds: string[],
  layers: Record<string, ServiceLayer>,
): Record<string, { x: number; y: number }> {
  const grouped = new Map<ServiceLayer, string[]>();

  for (const id of serviceIds) {
    const layer = layers[id] ?? "app";
    if (!grouped.has(layer)) grouped.set(layer, []);
    grouped.get(layer)!.push(id);
  }

  const positions: Record<string, { x: number; y: number }> = {};

  for (const layer of LAYER_ORDER) {
    const ids = (grouped.get(layer) ?? []).sort();
    const spacing = 220;
    const totalWidth = (ids.length - 1) * spacing;
    const startX = -totalWidth / 2;

    ids.forEach((id, index) => {
      positions[id] = {
        x: startX + index * spacing,
        y: LAYER_Y[layer],
      };
    });
  }

  return positions;
}

export const LAYER_LABELS: Record<ServiceLayer, string> = {
  edge: "Edge",
  app: "Application",
  data: "Data",
  platform: "Platform",
};
