import { describe, expect, it } from "vitest";
import { productionConfigIssues } from "./production";

describe("production configuration readiness", () => {
  it("requires the core runtime configuration in production", () => {
    expect(productionConfigIssues({ NODE_ENV: "production" })).toEqual([
      "DATABASE_URL_ERSTE",
      "DATABASE_URL_ZWEITE",
      "AUTH_SECRET",
      "AUTH_URL",
      "APP_INTERNAL_HOST",
      "APP_EXTERNAL_HOST",
      "APP_INTERNAL_URL",
      "APP_EXTERNAL_URL",
    ]);
  });

  it("reports missing second database or domain configuration individually", () => {
    expect(
      productionConfigIssues({
        NODE_ENV: "production",
        DATABASE_URL_ERSTE: "postgresql://example/erste",
        AUTH_SECRET: "secret",
        AUTH_URL: "https://internal.example.com",
        APP_INTERNAL_HOST: "internal.example.com",
        APP_INTERNAL_URL: "https://internal.example.com",
      }),
    ).toEqual([
      "DATABASE_URL_ZWEITE",
      "APP_EXTERNAL_HOST",
      "APP_EXTERNAL_URL",
    ]);
  });

  it("accepts either supported auth secret name and an explicit trusted host", () => {
    expect(
      productionConfigIssues({
        NODE_ENV: "production",
        DATABASE_URL_ERSTE: "postgresql://example/erste",
        DATABASE_URL_ZWEITE: "postgresql://example/zweite",
        NEXTAUTH_SECRET: "secret",
        AUTH_TRUST_HOST: "true",
        APP_INTERNAL_HOST: "internal.example.com",
        APP_EXTERNAL_HOST: "external.example.com",
        APP_INTERNAL_URL: "https://internal.example.com",
        APP_EXTERNAL_URL: "https://external.example.com",
      }),
    ).toEqual([]);
  });
});
