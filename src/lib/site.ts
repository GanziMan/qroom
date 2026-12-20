/**
 * Public business details shown on the landing, legal pages and footer. Polar's review checks
 * that the seller name, website and support email match the checkout, so keep them here only.
 */
export const SITE = {
  name: "Qroom",
  sellerName: "Beomsoo Kim",
  sellerCountry: "Republic of Korea",
  /** Domain email required before submitting to Polar (a Gmail address gets flagged). */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "",
  tagline: "Guest guide & QR label software for short-term rental hosts",
  lastUpdated: "2026-12-20",
} as const;

/** Support contact for copy: the email when configured, otherwise the contact page. */
export function supportContact(): { href: string; label: string } {
  return SITE.supportEmail ? { href: `mailto:${SITE.supportEmail}`, label: SITE.supportEmail } : { href: "/contact", label: "our contact page" };
}
