import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockErsteQuery = vi.fn();
const mockZweiteQuery = vi.fn();
const mockProductionConfigIssues = vi.fn();

vi.mock("@/lib/db/client", () => ({
  erstePool: {
    query: (...args: unknown[]) => mockErsteQuery(...args),
  },
  zweitePool: {
    query: (...args: unknown[]) => mockZweiteQuery(...args),
  },
}));

vi.mock("@/lib/env/production", () => ({
  productionConfigIssues: (...args: unknown[]) =>
    mockProductionConfigIssues(...args),
}));

import { GET } from "@/app/api/ready/route";
import { APP_VERSION } from "@/lib/release";

describe("GET /api/ready — Dual-Database Readiness Check", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockProductionConfigIssues.mockReturnValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 200 ok when both internal and external databases respond to SELECT 1", async () => {
    mockErsteQuery.mockResolvedValue({ rows: [{ "?column?": 1 }] });
    mockZweiteQuery.mockResolvedValue({ rows: [{ "?column?": 1 }] });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ status: "ok", version: APP_VERSION });
    expect(mockErsteQuery).toHaveBeenCalledTimes(1);
    expect(mockErsteQuery).toHaveBeenCalledWith("SELECT 1");
    expect(mockZweiteQuery).toHaveBeenCalledTimes(1);
    expect(mockZweiteQuery).toHaveBeenCalledWith("SELECT 1");
  });

  it("returns 503 unavailable when the internal database (erstePool) is unreachable", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockErsteQuery.mockRejectedValue(new Error("Internal DB connection failed"));
    mockZweiteQuery.mockResolvedValue({ rows: [{ "?column?": 1 }] });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({ status: "unavailable", version: APP_VERSION });
    expect(mockErsteQuery).toHaveBeenCalledWith("SELECT 1");
    expect(errorSpy).toHaveBeenCalledWith(
      "Readiness check failed: database unavailable",
    );
  });

  it("returns 503 unavailable when the external database (zweitePool) is unreachable", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockErsteQuery.mockResolvedValue({ rows: [{ "?column?": 1 }] });
    mockZweiteQuery.mockRejectedValue(new Error("External DB connection failed"));

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({ status: "unavailable", version: APP_VERSION });
    expect(mockErsteQuery).toHaveBeenCalledWith("SELECT 1");
    expect(mockZweiteQuery).toHaveBeenCalledWith("SELECT 1");
    expect(errorSpy).toHaveBeenCalledWith(
      "Readiness check failed: database unavailable",
    );
  });

  it("returns 503 unavailable when production configuration has issues without querying databases", async () => {
    mockProductionConfigIssues.mockReturnValue(["AUTH_SECRET"]);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({ status: "unavailable", version: APP_VERSION });
    expect(mockErsteQuery).not.toHaveBeenCalled();
    expect(mockZweiteQuery).not.toHaveBeenCalled();
  });
});
