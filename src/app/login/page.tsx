import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safeNext";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in · Qroom" };

export default async function LoginPage(props: PageProps<"/login">) {
  const query = await props.searchParams;
  const next = safeNext(typeof query.next === "string" ? query.next : null);
  const authError = query.error === "auth";

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(next);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
      <div>
        <h1 className="text-2xl font-semibold">Sign in to Qroom</h1>
        <p className="mt-1 text-sm text-neutral-600">Free for 1 property · 2 appliance QR stickers included · No card</p>
      </div>
      {authError && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          That sign-in link didn&apos;t work. Please try again.
        </p>
      )}
      <LoginForm next={next} />
    </main>
  );
}
