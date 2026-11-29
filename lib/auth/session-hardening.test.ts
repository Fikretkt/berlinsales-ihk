import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const mockAuth = vi.fn();
const mockHeaders = vi.fn();
const mockSelect = vi.fn();
const mockExternalSelect = vi.fn();

vi.mock("@/auth", () => ({
  auth: () => mockAuth(),
}));

vi.mock("next/headers", () => ({
  headers: () => mockHeaders(),
}));

vi.mock("@/lib/db/client", () => ({
  ersteDb: {
    select: () => mockSelect(),
  },
  zweiteDb: {
    select: () => mockExternalSelect(),
  },
}));

// Import after mocks
import { getSessionUser, requireUser, requireAdmin } from "./session";
import { HttpError } from "@/lib/http/errors";
import { ersteDb, zweiteDb } from "@/lib/db/client";

describe("getSessionUser & Session Hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("APP_INTERNAL_HOST", "internal.localhost");
    vi.stubEnv("APP_EXTERNAL_HOST", "external.localhost");

    mockHeaders.mockResolvedValue(
      new Headers({
        host: "internal.localhost",
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const validUserId = "11111111-1111-4111-8111-111111111111";
  const validCompanyId = "22222222-2222-4222-8222-222222222222";

  it("returns null when auth() returns null (unauthenticated)", async () => {
    mockAuth.mockResolvedValue(null);

    const user = await getSessionUser();

    expect(user).toBeNull();
  });

  it("returns null when session.user is missing or has no id", async () => {
    mockAuth.mockResolvedValue({ user: null });
    expect(await getSessionUser()).toBeNull();

    mockAuth.mockResolvedValue({ user: { id: "" } });
    expect(await getSessionUser()).toBeNull();
  });

  it("returns null and rejects malformed user IDs without querying DB with invalid UUID", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    mockAuth.mockResolvedValue({
      user: {
        id: "not-a-valid-uuid",
        bereich: "internal",
      },
    });

    const user = await getSessionUser();

    expect(user).toBeNull();
    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockExternalSelect).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("SESSION_INVALID_USER_ID"),
    );

    warnSpy.mockRestore();
  });

  it("returns null when user is not found in database (deleted user / stale JWT)", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    mockAuth.mockResolvedValue({
      user: {
        id: validUserId,
        bereich: "internal",
      },
    });

    // Mock Drizzle query returning empty rows
    const mockLimit = vi.fn().mockResolvedValue([]);
    const mockWhere = vi.fn().mockReturnValue({ limit: mockLimit });
    const mockLeftJoin = vi.fn().mockReturnValue({ where: mockWhere });
    const mockFrom = vi.fn().mockReturnValue({ leftJoin: mockLeftJoin });

    mockSelect.mockReturnValue({
      from: mockFrom,
    });

    const user = await getSessionUser();

    expect(user).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("SESSION_USER_NOT_FOUND"),
    );

    warnSpy.mockRestore();
  });

  it("returns null when user in database is inactive (deactivated user / stale JWT)", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    mockAuth.mockResolvedValue({
      user: {
        id: validUserId,
        bereich: "internal",
      },
    });

    const mockLimit = vi.fn().mockResolvedValue([
      {
        id: validUserId,
        email: "deactivated@example.com",
        name: "Inactive User",
        role: "field_user",
        companyId: validCompanyId,
        active: false,
        companyIdRef: validCompanyId,
      },
    ]);

    const mockWhere = vi.fn().mockReturnValue({ limit: mockLimit });
    const mockLeftJoin = vi.fn().mockReturnValue({ where: mockWhere });
    const mockFrom = vi.fn().mockReturnValue({ leftJoin: mockLeftJoin });

    mockSelect.mockReturnValue({
      from: mockFrom,
    });

    const user = await getSessionUser();

    expect(user).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("SESSION_USER_INACTIVE"),
    );

    warnSpy.mockRestore();
  });

  it("returns null when user's tenant/company is missing or invalid in database", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    mockAuth.mockResolvedValue({
      user: {
        id: validUserId,
        bereich: "internal",
      },
    });

    const mockLimit = vi.fn().mockResolvedValue([
      {
        id: validUserId,
        email: "orphan@example.com",
        name: "No Company User",
        role: "field_user",
        companyId: validCompanyId,
        active: true,
        companyIdRef: null,
      },
    ]);

    const mockWhere = vi.fn().mockReturnValue({ limit: mockLimit });
    const mockLeftJoin = vi.fn().mockReturnValue({ where: mockWhere });
    const mockFrom = vi.fn().mockReturnValue({ leftJoin: mockLeftJoin });

    mockSelect.mockReturnValue({
      from: mockFrom,
    });

    const user = await getSessionUser();

    expect(user).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("SESSION_TENANT_INVALID"),
    );

    warnSpy.mockRestore();
  });

  it("returns SessionUser when user is active and belongs to an existing company", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: validUserId,
        bereich: "internal",
      },
    });

    const mockLimit = vi.fn().mockResolvedValue([
      {
        id: validUserId,
        email: "alice@example.com",
        name: "Alice",
        role: "admin",
        companyId: validCompanyId,
        active: true,
        companyIdRef: validCompanyId,
      },
    ]);

    const mockWhere = vi.fn().mockReturnValue({ limit: mockLimit });
    const mockLeftJoin = vi.fn().mockReturnValue({ where: mockWhere });
    const mockFrom = vi.fn().mockReturnValue({ leftJoin: mockLeftJoin });

    mockSelect.mockReturnValue({
      from: mockFrom,
    });

    const user = await getSessionUser();

    expect(user).toEqual({
      id: validUserId,
      email: "alice@example.com",
      name: "Alice",
      role: "admin",
      companyId: validCompanyId,
      bereich: "internal",
    });
    expect(mockSelect).toHaveBeenCalledTimes(1);
    expect(mockExternalSelect).not.toHaveBeenCalled();
    expect(await getSessionUser(ersteDb)).toEqual(user);
  });

  it("wählt ohne DB-Parameter die externe Datenbank aus", async () => {
    mockHeaders.mockResolvedValue(new Headers({ host: "external.localhost" }));
    mockAuth.mockResolvedValue({
      user: { id: validUserId, bereich: "external" },
    });

    const mockLimit = vi.fn().mockResolvedValue([
      {
        id: validUserId,
        email: "external@example.com",
        name: "Externer Benutzer",
        role: "field_user",
        companyId: validCompanyId,
        active: true,
        companyIdRef: validCompanyId,
      },
    ]);
    const mockWhere = vi.fn().mockReturnValue({ limit: mockLimit });
    const mockLeftJoin = vi.fn().mockReturnValue({ where: mockWhere });
    const mockFrom = vi.fn().mockReturnValue({ leftJoin: mockLeftJoin });
    mockExternalSelect.mockReturnValue({ from: mockFrom });

    expect(await getSessionUser()).toMatchObject({
      id: validUserId,
      email: "external@example.com",
      bereich: "external",
    });
    expect(mockExternalSelect).toHaveBeenCalledTimes(1);
    expect(mockSelect).not.toHaveBeenCalled();
  });

  it("lehnt die externe Datenbank am internen Host ab", async () => {
    mockAuth.mockResolvedValue({
      user: { id: validUserId, bereich: "internal" },
    });

    expect(await getSessionUser(zweiteDb)).toBeNull();
    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockExternalSelect).not.toHaveBeenCalled();
  });

  it("lehnt die interne Datenbank am externen Host ab", async () => {
    mockHeaders.mockResolvedValue(new Headers({ host: "external.localhost" }));
    mockAuth.mockResolvedValue({
      user: { id: validUserId, bereich: "external" },
    });

    expect(await getSessionUser(ersteDb)).toBeNull();
    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockExternalSelect).not.toHaveBeenCalled();
  });

  it("lehnt einen unbekannten Host vor dem Datenbankzugriff ab", async () => {
    mockHeaders.mockResolvedValue(new Headers({ host: "unknown.localhost" }));

    await expect(getSessionUser()).rejects.toMatchObject({
      status: 400,
      code: "UNKNOWN_HOST",
    });
    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockExternalSelect).not.toHaveBeenCalled();
  });

  it("interne Session darf nicht externe Host benutzen", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    mockHeaders.mockResolvedValue(
      new Headers({
        host: "external.localhost",
      }),
    );

    mockAuth.mockResolvedValue({
      user: {
        id: validUserId,
        bereich: "internal",
      },
    });

    const user = await getSessionUser();

    expect(user).toBeNull();

    // Bei falsche Bereich soll keine DB Anfrage gemacht werden
    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockExternalSelect).not.toHaveBeenCalled();

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("SESSION_BEREICH_MISMATCH"),
    );

    warnSpy.mockRestore();
  });

  it("externe Session darf nicht interne Host benutzen", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    mockAuth.mockResolvedValue({
      user: {
        id: validUserId,
        bereich: "external",
      },
    });

    const user = await getSessionUser();

    expect(user).toBeNull();

    // Bei falsche Bereich soll keine DB Anfrage gemacht werden
    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockExternalSelect).not.toHaveBeenCalled();

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("SESSION_BEREICH_MISMATCH"),
    );

    warnSpy.mockRestore();
  });

  it("CRITICAL (Amendment 1): propagates infrastructure/database errors without converting to null", async () => {
    mockAuth.mockResolvedValue({
      user: {
        id: validUserId,
        bereich: "internal",
      },
    });

    const dbError = new Error(
      "Connection terminated unexpectedly (PostgreSQL outage)",
    );

    const mockLimit = vi.fn().mockRejectedValue(dbError);
    const mockWhere = vi.fn().mockReturnValue({ limit: mockLimit });
    const mockLeftJoin = vi.fn().mockReturnValue({ where: mockWhere });
    const mockFrom = vi.fn().mockReturnValue({ leftJoin: mockLeftJoin });

    mockSelect.mockReturnValue({
      from: mockFrom,
    });

    // Must NOT return null; must throw the original infrastructure error
    await expect(getSessionUser()).rejects.toThrow(
      "Connection terminated unexpectedly",
    );
  });

  describe("requireUser and requireAdmin guards", () => {
    it("requireUser throws 401 NOT_AUTHENTICATED when getSessionUser returns null", async () => {
      mockAuth.mockResolvedValue(null);

      await expect(requireUser()).rejects.toThrowError(HttpError);

      try {
        await requireUser();
      } catch (err) {
        expect(err).toMatchObject({
          status: 401,
          code: "NOT_AUTHENTICATED",
        });
      }
    });

    it("requireAdmin throws 403 when user role is not admin", async () => {
      mockAuth.mockResolvedValue({
        user: {
          id: validUserId,
          bereich: "internal",
        },
      });

      const mockLimit = vi.fn().mockResolvedValue([
        {
          id: validUserId,
          email: "bob@example.com",
          name: "Bob",
          role: "field_user",
          companyId: validCompanyId,
          active: true,
          companyIdRef: validCompanyId,
        },
      ]);

      const mockWhere = vi.fn().mockReturnValue({ limit: mockLimit });
      const mockLeftJoin = vi.fn().mockReturnValue({ where: mockWhere });
      const mockFrom = vi.fn().mockReturnValue({ leftJoin: mockLeftJoin });

      mockSelect.mockReturnValue({
        from: mockFrom,
      });

      await expect(requireAdmin()).rejects.toThrowError(HttpError);

      try {
        await requireAdmin();
      } catch (err) {
        expect(err).toMatchObject({
          status: 403,
          code: "FIELD_USER_NOT_ALLOWED",
        });
      }
    });
  });
});
