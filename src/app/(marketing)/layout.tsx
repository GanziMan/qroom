import Link from "next/link";
import { CookieBanner } from "@/components/marketing/CookieBanner";
import { SITE, supportContact } from "@/lib/site";

const FOOTER_LINKS = [
  ["/pricing", "Pricing"],
  ["/faq", "FAQ"],
  ["/about", "About"],
  ["/contact", "Contact"],
  ["/terms", "Terms"],
  ["/privacy", "Privacy"],
  ["/refund-policy", "Refunds"],
  ["/acceptable-use", "Acceptable use"],
] as const;

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  const contact = supportContact();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-3">
        <Link href="/" className="font-semibold">
          {SITE.name}
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/pricing">Pricing</Link>
          <Link href="/login">Sign in</Link>
        </nav>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="border-t border-neutral-200 px-4 py-8 text-sm text-neutral-600">
        <div className="mx-auto flex max-w-4xl flex-col gap-3">
          <nav className="flex flex-wrap gap-x-4 gap-y-1">
            {FOOTER_LINKS.map(([href, label]) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
          </nav>
          <p>
            {SITE.name} is operated by {SITE.sellerName}, {SITE.sellerCountry}. Contact: <a href={contact.href}>{contact.label}</a>. Payments are processed
            by Polar, our merchant of record.
          </p>
          <p>Not affiliated with Airbnb, Booking.com or Vrbo.</p>
        </div>
      </footer>
      <CookieBanner />
    </div>
  );
}
