import { TrialSession } from "@/components/auth/TrialSession";
import { TrialStatus } from "./TrialStatus";

export const metadata = { title: "Try Qroom free" };

/** Try-first entry point: no account needed until "Save & get PDF". Upload + analysis UI lands in the next PR. */
export default function TryPage() {
  return (
    <TrialSession>
      <main className="mx-auto flex max-w-xl flex-col gap-6 px-6 py-10">
        <h1 className="text-2xl font-semibold">Label your first appliance — free, no sign-up</h1>
        <TrialStatus />
      </main>
    </TrialSession>
  );
}
