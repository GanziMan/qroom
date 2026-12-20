import Link from "next/link";
import { notFound } from "next/navigation";
import { getAccount } from "@/lib/account";
import { supabaseServer } from "@/lib/supabase/server";
import { GuideEditor, type EditorSection } from "@/components/guide/GuideEditor";
import { GuideStart } from "@/components/guide/GuideStart";

export const metadata = { title: "Guide · Qroom" };

export default async function GuidePage({ params }: PageProps<"/dashboard/properties/[id]/guide">) {
  const { id } = await params;
  const { user } = await getAccount();
  const supabase = await supabaseServer();
  const { data: property } = await supabase
    .from("properties")
    .select("id, name, status, guide_code, host_lang, questions_for_host, guide_sections(id, kind, title, body, items, is_visible, is_private, sort_order)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!property) notFound();

  const sections = [...property.guide_sections].sort((a, b) => a.sort_order - b.sort_order) as EditorSection[];
  return (
    <section className="flex flex-col gap-5">
      <div>
        <Link href={`/dashboard/properties/${id}`} className="text-sm text-neutral-500 underline">
          Back to {property.name}
        </Link>
        <h1 className="text-2xl font-semibold">Guest guide</h1>
      </div>
      {sections.length === 0 ? (
        <GuideStart propertyId={id} />
      ) : (
        <GuideEditor
          propertyId={id}
          initial={sections}
          published={property.status === "published"}
          guestUrl={`/g/${property.guide_code}/${property.host_lang}`}
          questions={(property.questions_for_host ?? []) as string[]}
        />
      )}
    </section>
  );
}
