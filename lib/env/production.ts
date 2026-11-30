export interface ProductionEnvironment {
  NODE_ENV?: string;
  DATABASE_URL_ERSTE?: string;
  DATABASE_URL_ZWEITE?: string;
  AUTH_SECRET?: string;
  NEXTAUTH_SECRET?: string;
  AUTH_URL?: string;
  NEXTAUTH_URL?: string;
  AUTH_TRUST_HOST?: string;
  APP_INTERNAL_HOST?: string;
  APP_EXTERNAL_HOST?: string;
  APP_INTERNAL_URL?: string;
  APP_EXTERNAL_URL?: string;
}

export function productionConfigIssues(
  environment: ProductionEnvironment = process.env,
): string[] {
  if (environment.NODE_ENV !== "production") return [];

  const issues: string[] = [];
  if (!environment.DATABASE_URL_ERSTE?.trim()) issues.push("DATABASE_URL_ERSTE");
  if (!environment.DATABASE_URL_ZWEITE?.trim()) issues.push("DATABASE_URL_ZWEITE");
  if (!environment.AUTH_SECRET?.trim() && !environment.NEXTAUTH_SECRET?.trim()) {
    issues.push("AUTH_SECRET");
  }
  const hasAppUrl = Boolean(environment.AUTH_URL?.trim() || environment.NEXTAUTH_URL?.trim());
  if (!hasAppUrl && environment.AUTH_TRUST_HOST !== "true") issues.push("AUTH_URL");
  if (!environment.APP_INTERNAL_HOST?.trim()) issues.push("APP_INTERNAL_HOST");
  if (!environment.APP_EXTERNAL_HOST?.trim()) issues.push("APP_EXTERNAL_HOST");
  if (!environment.APP_INTERNAL_URL?.trim()) issues.push("APP_INTERNAL_URL");
  if (!environment.APP_EXTERNAL_URL?.trim()) issues.push("APP_EXTERNAL_URL");
  return issues;
}
