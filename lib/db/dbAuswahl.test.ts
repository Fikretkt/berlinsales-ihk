import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  hostBereich,
  hostDbAuswahl,
  bereichBasisUrl,
} from "./dbAuswahl";

import { ersteDb, zweiteDb } from "./client";

beforeEach(() => {
  vi.stubEnv("APP_INTERNAL_HOST", "internal.localhost");
  vi.stubEnv("APP_EXTERNAL_HOST", "external.localhost");
  vi.stubEnv("APP_INTERNAL_URL", "http://internal.localhost");
  vi.stubEnv("APP_EXTERNAL_URL", "http://external.localhost");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("hostBereich", () => {
  it("erkennt den internen Vertriebsbereich", () => {
    expect(hostBereich("internal.localhost")).toBe("internal");
  });

  it("erkennt den externen Vertriebsbereich", () => {
    expect(hostBereich("external.localhost")).toBe("external");
  });

  it("lehnt einen unbekannten Host ab", () => {
    expect(() => hostBereich("unknown.localhost"))
      .toThrow("Unbekannter Host");
  });

  it("lehnt eine fehlende Host-Konfiguration ab", () => {
    vi.stubEnv("APP_INTERNAL_HOST", "");

    expect(() => hostBereich("external.localhost"))
      .toThrow("Host-Konfiguration ist ungültig");
  });

  it("lehnt gleiche Hosts für beide Bereiche ab", () => {
    vi.stubEnv("APP_EXTERNAL_HOST", "internal.localhost");

    expect(() => hostBereich("internal.localhost"))
      .toThrow("Host-Konfiguration ist ungültig");
  });
});

describe("hostDbAuswahl", () => {
  it("wählt die interne Datenbank aus", () => {
    expect(hostDbAuswahl("internal.localhost")).toBe(ersteDb);
  });

  it("wählt die externe Datenbank aus", () => {
    expect(hostDbAuswahl("external.localhost")).toBe(zweiteDb);
  });
});

describe("bereichBasisUrl", () => {
  it("liefert die interne Anwendungsadresse", () => {
    expect(bereichBasisUrl("internal"))
      .toBe("http://internal.localhost");
  });

  it("liefert die externe Anwendungsadresse", () => {
    expect(bereichBasisUrl("external"))
      .toBe("http://external.localhost");
  });

  it("lehnt eine fehlende Anwendungsadresse ab", () => {
    vi.stubEnv("APP_INTERNAL_URL", "");

    expect(() => bereichBasisUrl("internal"))
      .toThrow("Anwendungsadresse fehlt");
  });

  it("lehnt die Adresse des anderen Vertriebsbereichs ab", () => {
    vi.stubEnv(
      "APP_INTERNAL_URL",
      "http://external.localhost",
    );

    expect(() => bereichBasisUrl("internal"))
      .toThrow("Anwendungsadresse passt nicht zum Vertriebsbereich");
  });

  it("lehnt ein ungültiges Protokoll ab", () => {
    vi.stubEnv(
      "APP_INTERNAL_URL",
      "ftp://internal.localhost",
    );

    expect(() => bereichBasisUrl("internal"))
      .toThrow("Anwendungsadresse passt nicht zum Vertriebsbereich");
  });
});
