import { describe, expect, it } from "vitest";
import { clusterStations } from "../lib/clustering";
import { CORRIDOR_LINE, toRoutePath, type LatLon } from "../lib/corridor-path";
import type { RouteWaypoint, Station } from "../schemas/common";

const GEREDE: LatLon = [40.778, 32.2097];
const ISTANBUL = CORRIDOR_LINE[0];
const ANKARA = CORRIDOR_LINE[CORRIDOR_LINE.length - 1];

function wp([lat, lon]: LatLon, kind: RouteWaypoint["kind"]): RouteWaypoint {
  return { lat, lon, label: kind, kind };
}

describe("koridor yol çizgisi", () => {
  it("yedek rotayı iki yönde de yol üzerinden geçirir", () => {
    const forward = toRoutePath([wp(ISTANBUL, "origin"), wp(ANKARA, "destination")]);
    expect(forward).toEqual(CORRIDOR_LINE);
    expect(forward).toContainEqual(GEREDE);

    const backward = toRoutePath([wp(ANKARA, "origin"), wp(ISTANBUL, "destination")]);
    expect(backward).toEqual([...CORRIDOR_LINE].reverse());
  });

  it("hazır koridor rotasını ve koridor dışı noktaları değiştirmez", () => {
    const ready = [wp(ISTANBUL, "origin"), wp(GEREDE, "corridor")];
    expect(toRoutePath(ready)).toEqual([ISTANBUL, GEREDE]);

    const off: LatLon = [39.0, 28.0];
    expect(toRoutePath([wp(off, "origin"), wp(ANKARA, "destination")])).toEqual([
      off,
      ANKARA,
    ]);
  });

  it("küme işaretini gerçek bir istasyonun konumuna koyar", () => {
    const make = (id: string, lat: number, lon: number): Station => ({
      id,
      name: id,
      lat,
      lon,
      status: "available",
      connectors: [],
      queue_count: 0,
      price_per_kwh: 8,
    });
    const clusters = clusterStations(
      [make("a", 40.65, 31.1), make("b", 40.7, 31.15), make("c", 40.75, 31.2)],
      8.5,
    );
    expect(clusters).toHaveLength(1);
    expect([clusters[0].lat, clusters[0].lon]).toEqual([40.7, 31.15]);
  });
});
