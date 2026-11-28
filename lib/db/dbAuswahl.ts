import { ersteDb, zweiteDb } from "./client";
import { HttpError } from "@/lib/http/errors";

export type DbBereich = "internal" | "external";

export function dbAuswahl(bereich: DbBereich) {
  switch (bereich) {
    case "internal":
      return ersteDb;

    case "external":
      return zweiteDb;

    default:
      throw new HttpError(
        400,
        "INVALID_DB_BEREICH",
        "Ungültiger Datenbankbereich",
      );
  }
}

export function hostBereich(host: string): DbBereich {
  const internalHost = process.env.APP_INTERNAL_HOST;
  const externalHost = process.env.APP_EXTERNAL_HOST;

  if (
    !internalHost ||
    !externalHost ||
    internalHost === externalHost
  ) {
    throw new HttpError(
      500,
      "HOST_CONFIG_INVALID",
      "Host-Konfiguration ist ungültig",
    );
  }

  if (host === internalHost) {
    return "internal";
  }

  if (host === externalHost) {
    return "external";
  }

  throw new HttpError(
    400,
    "UNKNOWN_HOST",
    "Unbekannter Host",
  );
}

export function hostDbAuswahl(host: string) {
  const bereich = hostBereich(host);
  return dbAuswahl(bereich);
}

export function bereichBasisUrl(bereich: DbBereich): string {
  const basisUrl =
    bereich === "internal"
      ? process.env.APP_INTERNAL_URL
      : process.env.APP_EXTERNAL_URL;

  const erlaubterHost =
    bereich === "internal"
      ? process.env.APP_INTERNAL_HOST
      : process.env.APP_EXTERNAL_HOST;

  if (!basisUrl || !erlaubterHost) {
    throw new HttpError(
      500,
      "APP_URL_MISSING",
      "Anwendungsadresse fehlt",
    );
  }

  let adresse: URL;

  try {
    adresse = new URL(basisUrl);
  } catch {
    throw new HttpError(
      500,
      "APP_URL_INVALID",
      "Anwendungsadresse ist ungültig",
    );
  }

  if (
    !["http:", "https:"].includes(adresse.protocol) ||
    adresse.host !== erlaubterHost ||
    adresse.username ||
    adresse.password ||
    adresse.pathname !== "/" ||
    adresse.search ||
    adresse.hash
  ) {
    throw new HttpError(
      500,
      "APP_URL_INVALID",
      "Anwendungsadresse passt nicht zum Vertriebsbereich",
    );
  }

  return adresse.origin;
}