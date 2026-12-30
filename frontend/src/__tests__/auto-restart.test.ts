import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyDelta, applySnapshot } from "../lib/live-state";
import { WsSnapshotMessageSchema } from "../schemas/common";
import { useExplainableReplan } from "../hooks/use-explainable-replan";
import {
  REPLAN_TEST_STATIONS as STATIONS,
  REPLAN_TEST_VEHICLES as VEHICLES,
  makeRecommendFixture,
} from "./replan-fixtures";

const SNAPSHOT = WsSnapshotMessageSchema.parse({
  type: "snapshot",
  tick: 0,
  demo_mode: true,
  vehicles: VEHICLES,
  stations: STATIONS,
});

afterEach(() => vi.restoreAllMocks());

describe("Otomatik yeniden başlatma", () => {
  it("yeniden başlatmaları sayar ve sonraki güncellemelerde korur", () => {
    const initial = applySnapshot(SNAPSHOT);
    expect(initial.restarts).toBeUndefined();
    const restarted = applySnapshot({ ...SNAPSHOT, auto_restarted: true }, initial);
    const moved = applyDelta(restarted, {
      type: "delta",
      tick: 1,
      vehicles: [],
      stations: [],
    });
    expect(applySnapshot(SNAPSHOT, moved).restarts).toBe(1);
  });

  it("eski planı atar ve anomali yerine yeni öneri ister", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(
        async () => new Response(JSON.stringify(makeRecommendFixture())),
      );
    const { result, rerender } = renderHook(
      ({ restarts, vehicles }) =>
        useExplainableReplan({
          vehicles,
          stations: STATIONS,
          selectedVehicleId: null,
          autoInitialize: true,
          restarts,
        }),
      { initialProps: { restarts: 0, vehicles: VEHICLES } },
    );
    await waitFor(() => expect(result.current.planState).toBe("ready"));
    rerender({
      restarts: 1,
      vehicles: VEHICLES.map((v) => ({ ...v, battery_soc: 30 })),
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.planState).toBe("ready"));
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/agent/recommend",
      "/api/agent/recommend",
    ]);
  });
});
