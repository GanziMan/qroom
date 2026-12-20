import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { getGuestProperty, listGuestAppliances, listGuestSections } from "@/lib/guest/data";
import { ui } from "@/lib/guest/ui";
import { isGuestLang } from "@/lib/i18n/langs";
import { translateGuideNow } from "@/lib/guide/translateGuideJob";
import { LangSwitcher } from "@/components/guest/LangSwitcher";
import { CopyButton } from "@/components/guest/CopyButton";

// Cached at the edge, refreshed every 5 minutes and on publish (revalidatePath).
export const revalidate = 300;
export function generateStaticParams() {
  return [];
}

/** Guest guide home: published guide sections, then the appliance list. */
export default async function GuideHome({ params }: PageProps<"/g/[guideCode]/[lang]">) {
  const { guideCode, lang } = await params;
  if (!isGuestLang(lang)) notFound();
  const property = await getGuestProperty(guideCode);
  if (!property || !property.languages.includes(lang)) notFound();
  const [appliances, { sections, missing }] = await Promise.all([listGuestAppliances(property.id, lang), listGuestSections(property, lang)]);
  const t = ui(lang);

  // Lazy translation: the first visit in a language asks for it; publish revalidates this page when done.
  if (missing) after(() => translateGuideNow(property.id, [lang]));

  return (
    <main lang={lang} className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
      <LangSwitcher guideCode={guideCode} current={lang} offered={property.languages} />
      <h1 className="text-2xl font-semibold">{property.name}</h1>
      {missing && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">{t.guideTranslating}</p>}

      {sections.map((s) => (
        <section key={s.id} className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">{s.title}</h2>
          {s.items.length > 0 && (
            <dl className="flex flex-col gap-1">
              {s.items.map((i, n) => (
                <div key={n} className="flex items-center gap-2 rounded-md border border-neutral-200 px-3 py-2">
                  <dt className="w-28 shrink-0 text-sm text-neutral-600">{i.label}</dt>
                  <dd className="min-w-0 flex-1 break-words font-medium">{i.value}</dd>
                  {s.kind === "wifi" && i.value && <CopyButton value={i.value} label={t.copy} done={t.copied} />}
                </div>
              ))}
            </dl>
          )}
          {s.body && <p className="whitespace-pre-line text-neutral-800">{s.body}</p>}
        </section>
      ))}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t.appliances}</h2>
        {appliances.length === 0 && <p className="text-neutral-600">{t.empty}</p>}
        <ul className="flex flex-col gap-2">
          {appliances.map((a) => (
            <li key={a.code}>
              <Link href={`/g/${guideCode}/${lang}/a/${a.code}`} prefetch={false} className="block rounded-md border border-neutral-200 p-3">
                {a.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
