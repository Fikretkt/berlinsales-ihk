import { describe, expect, it } from "vitest";
import { calculateFollowUpDueAt } from "./follow-up-utils";

describe("Kalenderberechnung für Wiedervorlagen", () => {
  it("berücksichtigt das Monatsende bei drei Monaten", () => {
    const basisDatum = new Date(2026, 10, 29, 12);

    const ergebnis = calculateFollowUpDueAt(
      "3m",
      null,
      basisDatum,
    );

    expect(ergebnis).toEqual(new Date(2027, 1, 28, 12));
  });

  it("berücksichtigt das Monatsende bei einem Monat", () => {
    const basisDatum = new Date(2027, 0, 31, 12);

    const ergebnis = calculateFollowUpDueAt(
      "1m",
      null,
      basisDatum,
    );

    expect(ergebnis).toEqual(new Date(2027, 1, 28, 12));
  });

  it("berücksichtigt ein Schaltjahr", () => {
    const basisDatum = new Date(2028, 0, 31, 12);

    const ergebnis = calculateFollowUpDueAt(
      "1m",
      null,
      basisDatum,
    );

    expect(ergebnis).toEqual(new Date(2028, 1, 29, 12));
  });

  it("berücksichtigt Monate mit 30 Tagen", () => {
    const basisDatum = new Date(2027, 2, 31, 12);

    const ergebnis = calculateFollowUpDueAt(
      "1m",
      null,
      basisDatum,
    );

    expect(ergebnis).toEqual(new Date(2027, 3, 30, 12));
  });

  it("berechnet einen Jahreswechsel korrekt", () => {
    const basisDatum = new Date(2026, 11, 15, 12);

    const ergebnis = calculateFollowUpDueAt(
      "1m",
      null,
      basisDatum,
    );

    expect(ergebnis).toEqual(new Date(2027, 0, 15, 12));
  });

  it("behält den ursprünglichen Tag bei regulären Daten", () => {
    const basisDatum = new Date(2026, 10, 15, 12);

    const ergebnis = calculateFollowUpDueAt(
      "3m",
      null,
      basisDatum,
    );

    expect(ergebnis).toEqual(new Date(2027, 1, 15, 12));
  });

  it("verändert das ursprüngliche Datum nicht", () => {
    const basisDatum = new Date(2027, 0, 31, 12);

    calculateFollowUpDueAt("1m", null, basisDatum);

    expect(basisDatum).toEqual(new Date(2027, 0, 31, 12));
  });

  it("berechnet eine Wiedervorlage nach einer Woche korrekt", () => {
    const basisDatum = new Date(2026, 11, 28, 12);

    const ergebnis = calculateFollowUpDueAt(
      "1w",
      null,
      basisDatum,
    );

    expect(ergebnis).toEqual(new Date(2027, 0, 4, 12));
  });

  it("liefert null, wenn keine Wiedervorlage gewählt wurde", () => {
    expect(calculateFollowUpDueAt("none")).toBeNull();
    expect(calculateFollowUpDueAt("never_contact")).toBeNull();
  });
});
