import Link from "next/link";
import { after } from "next/server";
import { notFound } from "next/navigation";
import { getGuestAppliance, getGuestProperty } from "@/lib/guest/data";
import { ui } from "@/lib/guest/ui";
import { isGuestLang } from "@/lib/i18n/langs";
import { translateApplianceNow } from "@/lib/jobs/translateApplianceJob";
import { LangSwitcher } from "@/components/guest/LangSwitcher";

export const revalidate = 300;
export function generateStaticParams() {
  return [];
}

export default async function GuestAppliancePage({ params }: PageProps<"/g/[guideCode]/[lang]/a/[code]">) {
  const { guideCode, lang, code } = await params;
  if (!isGuestLang(lang)) notFound();
  const property = await getGuestProperty(guideCode);
  if (!property || !property.languages.includes(lang)) notFound();
  const a = await getGuestAppliance(property.id, code, lang);
  if (!a) notFound();
  const t = ui(lang);

  // First visit in a new language: show English now, translate in the background, revalidate when done.
  if (!a.translated) after(() => translateApplianceNow(a.id, [lang]));

  return (
    <main lang={lang} className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
      <LangSwitcher guideCode={guideCode} current={lang} offered={property.languages} rest={`/a/${code}`} />
      <div>
        <Link href={`/g/${guideCode}/${lang}`} prefetch={false} className="text-sm text-neutral-500 underline">
          {property.name}
        </Link>
        <h1 className="text-2xl font-semibold">{a.name}</h1>
      </div>
      {!a.translated && <p className="rounded-md bg-neutral-100 p-2 text-sm text-neutral-700">{t.translating}</p>}
      {a.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- immutable pre-rendered WebP; next/image would add JS and a resize hop
        <img src={a.imageUrl} alt={a.name} fetchPriority="high" className="w-full rounded-md" />
      )}

      <ol className="flex flex-col gap-3">
        {a.labels.map((l) => (
          <li key={l.idx} className={`rounded-md border p-3 ${l.risk === "danger" ? "border-red-300 bg-red-50" : "border-neutral-200"}`}>
            <div className="flex items-baseline gap-2">
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-neutral-900 px-1 text-sm font-bold text-white">{l.idx}</span>
              <span className="font-semibold">{l.label ?? l.function}</span>
              {l.risk !== "safe" && <span className="text-xs font-semibold text-red-700">{t.danger}</span>}
            </div>
            {l.original && (
              <p className="mt-1 text-sm text-neutral-500">
                {t.onDevice}: <span lang="" className="font-medium text-neutral-800">{l.original}</span>
              </p>
            )}
            {l.label && <p className="mt-1 text-sm">{l.function}</p>}
            <p className="text-sm text-neutral-700">{l.action}</p>
            {l.showEnglish && (
              <p lang="en" className="mt-1 text-sm text-red-800">
                {t.checkEnglish}: {l.functionEn} {l.actionEn}
              </p>
            )}
          </li>
        ))}
      </ol>

      {a.steps.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{t.steps}</h2>
          <ol className="list-decimal pl-5">
            {a.steps.map((s, i) => (
              <li key={i} className={s.warning ? "font-medium text-red-800" : ""}>
                {s.text}
              </li>
            ))}
          </ol>
        </section>
      )}
      {a.safetyNotes.length > 0 && (
        <section className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{t.safety}</h2>
          <ul className="list-disc pl-5 text-sm">
            {a.safetyNotes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
