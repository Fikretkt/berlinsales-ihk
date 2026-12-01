import { describe, expect, it, vi } from "vitest";
import type { DbClient } from "@/lib/db/client";
import { listMarkets, listMarketMapMarkers } from "./repo";

describe("lib/markets/repo — explicit DbClient requirement", () => {
  const companyId = "11111111-1111-4111-8111-111111111111";
  const userId = "22222222-2222-4222-8222-222222222222";

  it("listMarketMapMarkers executes query against the explicitly passed requestDb", async () => {
    const internalExecute = vi.fn().mockResolvedValue({
      rows: [
        {
          id: "33333333-3333-4333-8333-333333333333",
          name: "Interner Markt",
          street_full: "Teststr. 1",
          district: "Mitte",
          lat: "52.52",
          lng: "13.405",
          computed_status: "gruen",
          reserved_by_user_id: null,
          assigned_user_id: null,
        },
      ],
    });
    const externalExecute = vi.fn().mockResolvedValue({ rows: [] });

    const internalDb = { execute: internalExecute } as unknown as DbClient;
    const externalDb = { execute: externalExecute } as unknown as DbClient;

    const internalResult = await listMarketMapMarkers(
      companyId,
      userId,
      {},
      internalDb,
    );
    expect(internalExecute).toHaveBeenCalledTimes(1);
    expect(externalExecute).not.toHaveBeenCalled();
    expect(internalResult).toEqual([
      {
        id: "33333333-3333-4333-8333-333333333333",
        name: "Interner Markt",
        streetFull: "Teststr. 1",
        district: "Mitte",
        lat: 52.52,
        lng: 13.405,
        computedStatus: "gruen",
        reservedByUserId: null,
        assignedUserId: null,
      },
    ]);

    const externalResult = await listMarketMapMarkers(
      companyId,
      userId,
      {},
      externalDb,
    );
    expect(externalExecute).toHaveBeenCalledTimes(1);
    expect(internalExecute).toHaveBeenCalledTimes(1);
    expect(externalResult).toEqual([]);
  });

  it("listMarkets executes query against the explicitly passed requestDb", async () => {
    const now = new Date("2026-11-30T12:00:00.000Z");
    const internalExecute = vi.fn().mockResolvedValue({ rows: [] });
    const externalExecute = vi.fn().mockResolvedValue({
      rows: [
        {
          id: "44444444-4444-4444-8444-444444444444",
          name: "Externer Markt",
          gln: null,
          chain_id: null,
          chain_name: null,
          street_full: "Außenweg 5",
          postal_code: "10115",
          city: "Berlin",
          district: "Mitte",
          lat: "52.5",
          lng: "13.4",
          computed_status: "blau",
          reserved_by_user_id: null,
          reservation_valid_until: null,
          cooldown_until: null,
          last_action_at: null,
          assigned_user_id: null,
          assigned_user_name: null,
          current_solution: "unbekannt",
          satisfaction: "unbekannt",
          created_at: now,
        },
      ],
    });

    const internalDb = { execute: internalExecute } as unknown as DbClient;
    const externalDb = { execute: externalExecute } as unknown as DbClient;

    const externalResult = await listMarkets(
      companyId,
      userId,
      {},
      externalDb,
    );
    expect(externalExecute).toHaveBeenCalledTimes(1);
    expect(internalExecute).not.toHaveBeenCalled();
    expect(externalResult.items).toHaveLength(1);
    expect(externalResult.items[0]?.name).toBe("Externer Markt");

    const internalResult = await listMarkets(
      companyId,
      userId,
      {},
      internalDb,
    );
    expect(internalExecute).toHaveBeenCalledTimes(1);
    expect(externalExecute).toHaveBeenCalledTimes(1);
    expect(internalResult.items).toHaveLength(0);
  });
});
