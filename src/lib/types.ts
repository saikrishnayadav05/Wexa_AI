export type ServiceLayer = "edge" | "app" | "data" | "platform";
export type ServiceTier = "critical" | "standard";
export type DependencyKind = "sync" | "async";

export interface ServiceSummary {
  id: string;
  name: string;
  layer: ServiceLayer;
  tier: ServiceTier;
  description: string;
  teamName: string;
}

export interface PersonInfo {
  id: string;
  name: string;
  role: string;
  handle: string;
}

export interface TeamInfo {
  id: string;
  name: string;
  slack: string;
}

export interface PathNode {
  id: string;
  name: string;
  layer: ServiceLayer;
}

export interface BlastPath {
  nodes: PathNode[];
  hops: number;
  kinds: DependencyKind[];
}

export interface SharedFatePair {
  serviceA: PathNode;
  serviceB: PathNode;
  shared: PathNode;
}

export interface ImpactedService extends PathNode {
  hops: number;
  kind: DependencyKind;
  teamName: string;
}

export interface BlastResult {
  failed: PathNode & { tier: ServiceTier; description: string };
  impacted: ImpactedService[];
  paths: BlastPath[];
  owner: TeamInfo | null;
  pager: PersonInfo | null;
  sharedFate: SharedFatePair[];
  maxHops: number;
}

export interface TopologyEdge {
  id: string;
  source: string;
  target: string;
  kind: DependencyKind;
}

export interface TopologyData {
  services: (ServiceSummary & { teamId: string })[];
  edges: TopologyEdge[];
}

export interface HealthStatus {
  ok: boolean;
  message: string;
}
