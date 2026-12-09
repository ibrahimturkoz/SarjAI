import type { OperationalStatus, Station } from "./schemas";

export interface StationCluster {
  id: string;
  lat: number;
  lon: number;
  stations: Station[];
  dominantStatus: OperationalStatus;
  availableCount: number;
  occupiedCount: number;
  faultedCount: number;
}

function resolveGridSize(zoom: number): number {
  if (zoom >= 10) {
    return 0;
  }
  if (zoom === 9) {
    return 0.14;
  }
  if (zoom === 8) {
    return 0.28;
  }
  return 0.48;
}

function summarizeCluster(key: string, members: Station[]): StationCluster {
  let latSum = 0;
  let lonSum = 0;
  let availableCount = 0;
  let occupiedCount = 0;
  let faultedCount = 0;

  for (const st of members) {
    latSum += st.lat;
    lonSum += st.lon;
    if (st.status === "available") {
      availableCount += 1;
    } else if (st.status === "occupied") {
      occupiedCount += 1;
    } else {
      faultedCount += 1;
    }
  }

  let dominantStatus: OperationalStatus = "occupied";
  if (faultedCount === members.length) {
    dominantStatus = "faulted";
  } else if (availableCount > 0) {
    dominantStatus = "available";
  }

  return {
    id: members.length === 1 ? members[0].id : `cluster-${key}`,
    lat: latSum / members.length,
    lon: lonSum / members.length,
    stations: members,
    dominantStatus,
    availableCount,
    occupiedCount,
    faultedCount,
  };
}

export function clusterStations(stations: Station[], zoom: number): StationCluster[] {
  const cellSize = resolveGridSize(zoom);
  if (cellSize === 0) {
    return stations.map((st) => summarizeCluster(st.id, [st]));
  }

  const buckets = new Map<string, Station[]>();
  for (const station of stations) {
    const row = Math.floor(station.lat / cellSize);
    const col = Math.floor(station.lon / cellSize);
    const key = `${row}:${col}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.push(station);
    } else {
      buckets.set(key, [station]);
    }
  }

  const clusters: StationCluster[] = [];
  for (const [key, members] of buckets.entries()) {
    clusters.push(summarizeCluster(key, members));
  }
  return clusters;
}
