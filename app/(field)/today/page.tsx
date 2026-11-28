import { headers } from "next/headers";
import { requireUser } from "@/lib/auth/session";
import { getEmployeeTodayDashboard } from "@/lib/dashboard/today";
import { TodayDashboardView } from "@/components/dashboard/TodayDashboardView";
import { hostDbAuswahl } from "@/lib/db/dbAuswahl";
import { HttpError } from "@/lib/http/errors";

export default async function TodayPage() {
  const anfrageHeader = await headers();
  const host = anfrageHeader.get("host");

  if (!host) {
    throw new HttpError(400, "HOST_REQUIRED", "Host fehlt");
  }

  const anfrageDb = hostDbAuswahl(host);
  const user = await requireUser(anfrageDb);

  const data = await getEmployeeTodayDashboard(
    user.companyId,
    user.id,
    anfrageDb,
    user.name,
  );

  return <TodayDashboardView data={data} />;
}