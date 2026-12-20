import Link from "next/link";
import { notFound } from "next/navigation";
import { getGuestProperty, listGuestAppliances } from "@/lib/guest/data";
import { ui } from "@/lib/guest/ui";
import { isGuestLang } from "@/lib/i18n/langs";
import { LangSwitcher } from "@/components/guest/LangSwitcher";

// Cached at the edge, refreshed every 5 minutes and on publish (revalidatePath).
export const revalidate = 300;
export function generateStaticParams() {
  return [];
}

/** Guest guide home. Guide sections (Wi-Fi, check-in, rules) arrive with the guide editor. */
export default async function GuideHome({ params }: PageProps<"/g/[guideCode]/[lang]">) {
  const { guideCode, lang } = await params;
  if (!isGuestLang(lang)) notFound();
  const property = await getGuestProperty(guideCode);
  if (!property || !property.languages.includes(lang)) notFound();
  const appliances = await listGuestAppliances(property.id, lang);
  const t = ui(lang);

  return (
    <main lang={lang} className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6">
      <LangSwitcher guideCode={guideCode} current={lang} offered={property.languages} />
      <h1 className="text-2xl font-semibold">{property.name}</h1>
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
