import Link from "next/link";
import { LANG_NAMES, isGuestLang } from "@/lib/i18n/langs";

/** Plain links (no client JS): /g/{guide}/{lang}{rest}. */
export function LangSwitcher({ guideCode, current, offered, rest = "" }: { guideCode: string; current: string; offered: string[]; rest?: string }) {
  return (
    <nav aria-label="Language" className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
      {offered.filter(isGuestLang).map((l) =>
        l === current ? (
          <span key={l} aria-current="true" className="font-semibold">
            {LANG_NAMES[l].native}
          </span>
        ) : (
          <Link key={l} href={`/g/${guideCode}/${l}${rest}`} hrefLang={l} prefetch={false} className="text-neutral-600 underline">
            {LANG_NAMES[l].native}
          </Link>
        ),
      )}
    </nav>
  );
}
