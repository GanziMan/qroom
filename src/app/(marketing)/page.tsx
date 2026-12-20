import Link from "next/link";
import { SITE } from "@/lib/site";

export const metadata = {
  title: "Qroom: appliance labels and a QR house guide for your rental",
  description:
    "Snap a photo. AI labels every button in your guest's language and prints a QR sticker for the machine, plus a multilingual guidebook behind one QR code.",
};

const STEPS = [
  ["Snap the control panel", "Take a clear photo of the boiler, AC remote or washing machine. Add a close-up if the buttons are small."],
  ["Check the labels", "Qroom reads each button and explains it in plain words. You review every label and confirm anything risky before it goes live."],
  ["Print and stick", "Print the QR sticker at 100% on A4 sticker paper and put it on the machine. Guests scan it and read it in their language."],
] as const;

const APPLIANCES = ["Boilers & floor heating", "Air conditioners", "Washing machines & dryers", "Induction & gas hobs", "Microwaves & ovens", "Bidets", "Dishwashers", "Door locks (how to use, never the code)"];

const FAQ = [
  ["Do I need an account to try it?", "No. Label your first appliance without signing up. You sign in with Google only when you save it and download the sticker PDF."],
  ["Which languages do guests see?", "English, Korean, Japanese, Simplified Chinese, Spanish, German, French and Portuguese. The page opens in the guest's phone language."],
  ["Is the AI always right?", "No, which is why nothing reaches guests until you approve it. Low-confidence labels are flagged, and buttons like hot water or gas are marked as danger for you to confirm."],
  ["Does it import my listing?", "No. Qroom never logs in to or copies from any booking platform. You paste your own house notes if you want an AI first draft of the guide."],
] as const;

export default function Landing() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-14 px-4 py-10">
      <section className="flex flex-col gap-4">
        <p className="text-sm text-neutral-600">{SITE.tagline}</p>
        <h1 className="text-4xl font-semibold leading-tight">Your guests can&apos;t read your boiler.</h1>
        <p className="max-w-2xl text-lg text-neutral-700">
          Snap a photo. AI labels every button in your guest&apos;s language and prints a QR sticker for the machine, plus a full multilingual guidebook
          behind one QR code.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/try" className="rounded-md bg-neutral-900 px-5 py-3 font-medium text-white">
            Create my free guidebook
          </Link>
          <span className="text-sm text-neutral-600">Free for 1 property · 2 appliance QR stickers included · No card</span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-md border border-neutral-200 p-4">
          <h2 className="font-semibold">Before</h2>
          <p className="break-keep text-neutral-700">
            A guest stands in front of a panel that says 난방, 온수, 예약 at 2am and messages you: &ldquo;How do I turn on the heating?&rdquo;
          </p>
        </div>
        <div className="rounded-md border border-neutral-200 p-4">
          <h2 className="font-semibold">After</h2>
          <p className="text-neutral-700">
            They scan the sticker and see numbered buttons: 1 Heating on/off, 2 Hot water (careful: very hot), 3 Timer, with simple steps in their own
            language.
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-2xl font-semibold">Three steps</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="rounded-md border border-neutral-200 p-4">
              <p className="text-sm text-neutral-500">Step {i + 1}</p>
              <p className="font-medium">{t}</p>
              <p className="text-sm text-neutral-700">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">Works with the machines guests get stuck on</h2>
        <ul className="flex flex-wrap gap-2 text-sm">
          {APPLIANCES.map((a) => (
            <li key={a} className="rounded-full bg-neutral-100 px-3 py-1">
              {a}
            </li>
          ))}
        </ul>
        <p className="text-sm text-neutral-600">
          Plus a house guide (Wi-Fi with a copy button, check-in, rules, trash, checkout, nearby) behind one QR code for the door or fridge.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">Pricing</h2>
        <p className="text-neutral-700">
          Free for 1 property and 2 appliance labels. Pro is $9/month (1 property) or $19/month (3 properties). Founding hosts can pay $29 once.{" "}
          <Link href="/pricing" className="underline">
            See all plans
          </Link>
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">Questions</h2>
        <dl className="flex flex-col gap-3">
          {FAQ.map(([q, a]) => (
            <div key={q}>
              <dt className="font-medium">{q}</dt>
              <dd className="text-neutral-700">{a}</dd>
            </div>
          ))}
        </dl>
        <Link href="/faq" className="text-sm underline">
          More answers
        </Link>
      </section>
    </main>
  );
}
