import Link from "next/link";
import { getAccount } from "@/lib/account";

const PLAN_LABEL = {
  free: "Free",
  pro_1: "Pro · 1 property",
  pro_3: "Pro · 3 properties",
  lifetime_1: "Lifetime · 1 property",
  lifetime_3: "Lifetime · 3 properties",
} as const;

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const account = await getAccount();
  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
        <Link href="/dashboard" className="font-semibold">
          Qroom
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <span className="rounded-full bg-neutral-100 px-2.5 py-1" title="Each appliance label uses 1 credit">
            {account.credits} {account.credits === 1 ? "credit" : "credits"}
          </span>
          <Link href="/dashboard/account" className="text-neutral-600 underline">
            {PLAN_LABEL[account.plan]}
          </Link>
          {account.plan === "free" && (
            <Link href="/dashboard/upgrade" className="font-medium underline">
              Upgrade
            </Link>
          )}
          <form action="/auth/signout" method="post">
            <button type="submit" className="text-neutral-600 underline">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
    </div>
  );
}
