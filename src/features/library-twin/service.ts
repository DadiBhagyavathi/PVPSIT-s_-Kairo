import layoutJson from './layout.json';
import { FloorLayout, RackNode, RouteResult, RouteStep, WaypointNode } from './types';

export const floorLayout: FloorLayout = layoutJson as FloorLayout;

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function directionPhrase(from: WaypointNode, to: WaypointNode): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dy) >= Math.abs(dx)) {
    return dy < 0 ? 'Head north toward' : 'Head south toward';
  }
  return dx > 0 ? 'Turn east toward' : 'Turn west toward';
}

export function getRackById(rackId: string): RackNode | undefined {
  return floorLayout.racks.find((r) => r.id === rackId);
}

export function computeRouteToRack(
  rackId: string,
  startWaypointId = 'WP-ENTRANCE',
  targetShelf?: string
): RouteResult | null {
  const rack = getRackById(rackId);
  if (!rack) return null;

  const wpMap = new Map<string, WaypointNode>();
  floorLayout.waypoints.forEach((wp) => wpMap.set(wp.id, wp));

  const startWp = wpMap.get(startWaypointId);
  const endWp = wpMap.get(rack.waypointId);
  if (!startWp || !endWp) return null;

  // Dijkstra over corridor waypoints
  const distances = new Map<string, number>();
  const previous = new Map<string, string | null>();
  const unvisited = new Set<string>(wpMap.keys());

  wpMap.forEach((_, id) => {
    distances.set(id, id === startWaypointId ? 0 : Infinity);
    previous.set(id, null);
  });

  while (unvisited.size > 0) {
    let currentId: string | null = null;
    let bestDist = Infinity;

    for (const id of unvisited) {
      const d = distances.get(id) ?? Infinity;
      if (d < bestDist) {
        bestDist = d;
        currentId = id;
      }
    }

    if (!currentId || bestDist === Infinity) break;
    if (currentId === endWp.id) break;
    unvisited.delete(currentId);

    const currentNode = wpMap.get(currentId)!;
    for (const neighborId of currentNode.neighbors) {
      if (!unvisited.has(neighborId)) continue;
      const neighbor = wpMap.get(neighborId);
      if (!neighbor) continue;
      const alt = bestDist + dist(currentNode, neighbor);
      if (alt < (distances.get(neighborId) ?? Infinity)) {
        distances.set(neighborId, alt);
        previous.set(neighborId, currentId);
      }
    }
  }

  const pathIds: string[] = [];
  let cursor: string | null = endWp.id;
  while (cursor) {
    pathIds.unshift(cursor);
    cursor = previous.get(cursor) ?? null;
  }

  if (pathIds[0] !== startWaypointId) return null;

  const pathNodes = pathIds.map((id) => wpMap.get(id)!);
  const points = pathNodes.map((n) => ({ x: n.x, y: n.y }));
  const rackCenter = { x: rack.x + rack.width / 2, y: rack.y + rack.height / 2 };
  points.push(rackCenter);

  const steps: RouteStep[] = [];
  let totalUnits = 0;

  for (let i = 1; i < pathNodes.length; i++) {
    const prev = pathNodes[i - 1];
    const curr = pathNodes[i];
    const segUnits = dist(prev, curr);
    totalUnits += segUnits;
    const meters = Math.max(1, Math.round(segUnits * floorLayout.metersPerUnit));
    steps.push({
      instruction: `${directionPhrase(prev, curr)} ${curr.label}.`,
      distanceMeters: meters,
      waypointId: curr.id,
    });
  }

  const finalUnits = dist(pathNodes[pathNodes.length - 1], rackCenter);
  totalUnits += finalUnits;
  steps.push({
    instruction: `Arrive at ${rack.label} (${rack.zone})${targetShelf ? `, Shelf ${targetShelf}` : ''}.`,
    distanceMeters: Math.max(1, Math.round(finalUnits * floorLayout.metersPerUnit)),
    waypointId: rack.id,
  });

  const totalDistanceMeters = Math.max(2, Math.round(totalUnits * floorLayout.metersPerUnit));
  const estimatedSeconds = Math.max(5, Math.round(totalDistanceMeters / 1.2));

  return {
    startLabel: startWp.label,
    targetRack: rack,
    points,
    steps,
    totalDistanceMeters,
    estimatedSeconds,
  };
}
