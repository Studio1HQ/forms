import type { Metadata } from "next";
import { DashboardFrame } from "@/components/dashboard-frame";
import { PlanPicker } from "@/components/plan-picker";
import { requireUser } from "@/lib/auth";
import { getCurrency } from "@/lib/currency";
import { CURRENCIES, PLANS, type Currency, type Period } from "@/lib/plans";
import { CONTACT } from "@/lib/site";

export const metadata: Metadata = { title: "Plans" };

/** The payment link from PAY_STARTER_MONTHLY_INR and so on. Without one, an email to Studio1. */
const link = (id: string, name: string, period: Period, currency: Currency) =>
  process.env[`PAY_${id}_${period}_${currency}`.toUpperCase()] ||
  `mailto:${CONTACT}?subject=${encodeURIComponent(`One Forms ${name} plan, paid ${period} in ${currency}`)}`;

export default async function Plans() {
  const user = await requireUser();
  return (
    <DashboardFrame user={user} flush>
      <PlanPicker
        current={user.plan}
        initialCurrency={await getCurrency()}
        links={Object.fromEntries(
          PLANS.flatMap(({ id, name }) =>
            (["monthly", "yearly"] as const).flatMap((period) =>
              CURRENCIES.map((currency) => [`${id}_${period}_${currency}`, link(id, name, period, currency)]),
            ),
          ),
        )}
      />
    </DashboardFrame>
  );
}
