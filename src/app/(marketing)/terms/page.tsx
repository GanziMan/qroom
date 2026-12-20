import { Prose } from "@/components/marketing/Prose";
import { SITE, supportContact } from "@/lib/site";

export const metadata = { title: "Terms of Service · Qroom" };

export default function Terms() {
  const c = supportContact();
  return (
    <Prose title="Terms of Service" updated={SITE.lastUpdated}>
      <p>
        These Terms govern your use of {SITE.name}, operated by {SITE.sellerName}, {SITE.sellerCountry} (&ldquo;we&rdquo;, &ldquo;us&rdquo;).
      </p>
      <h2>1. Acceptance and eligibility</h2>
      <p>By creating an account you agree to these Terms and confirm you are at least 18 years old.</p>
      <h2>2. The Service</h2>
      <p>
        {SITE.name} is a web tool for short-term rental hosts. Hosts upload photos of their own appliances, write or paste their own guide text, and{" "}
        {SITE.name} uses automated processing and AI to produce: (a) appliance label explanations and translations, (b) step-by-step usage
        instructions, (c) numbered label overlays, (d) printable QR stickers, posters and Wi-Fi cards, and (e) a multilingual guest guide page reachable
        by QR code or link. It is not a general-purpose content generator.
      </p>
      <h2>3. Your content and permissions</h2>
      <p>
        You keep ownership of the photos you upload and the text you write. You grant us a limited, worldwide licence to store, process (including
        sending it to our AI providers), translate, render and display your content only to operate the Service for you. You confirm that you took the
        photos yourself or have the right to use them, and that you will not upload images of identifiable people, government IDs, payment cards, keys
        or anything you are not allowed to share.
      </p>
      <h2>4. AI output: host review required</h2>
      <p>
        Appliance labels, translations, instructions and guide drafts are generated automatically and <strong>may contain errors</strong>. You must
        review and approve every appliance label, step and warning before publishing. Do not rely on AI output as a substitute for the
        appliance&apos;s official manual for safety-critical operations. We are not liable for damage, injury, loss or costs resulting from inaccurate
        or incomplete instructions.
      </p>
      <h2>5. Guest pages and private information</h2>
      <p>
        Guest pages under <code>/g/</code> and QR codes are <strong>public to anyone who has the link or code</strong>. Do not put door codes,
        lockbox codes or other secrets in public sections. Use private sections and the private arrival link (available on paid plans), which expires
        after check-out, for sensitive arrival details. You are responsible for whom you share links with and for rotating a QR code if it is exposed.
      </p>
      <h2>6. Acceptable use</h2>
      <p>
        You agree to the <a href="/acceptable-use">Acceptable Use Policy</a>. House rules you publish must comply with applicable law and the policies
        of the platforms you book through, and must not discriminate by nationality, race, religion, sex, disability or any other protected
        characteristic.
      </p>
      <h2>7. Purchases, plans and credits</h2>
      <p>
        Polar is the merchant of record and handles payment, invoices and taxes. Subscriptions renew automatically until canceled. Credits are used
        when you approve an appliance analysis; failed analyses are refunded automatically. Credits have no cash value. We may change or end plans
        with reasonable notice. Refunds follow the <a href="/refund-policy">Refund Policy</a>.
      </p>
      <h2>8. Third-party platforms</h2>
      <p>
        Airbnb, Booking.com, Vrbo and other names are trademarks of their respective owners. {SITE.name} is not affiliated with, endorsed by, or
        sponsored by them. We do not copy listing pages, get around logins or automate access to any platform; you paste or upload your own listing
        content.
      </p>
      <h2>9. Termination and deletion</h2>
      <p>You may delete any property or your account at any time. We may suspend accounts that violate these Terms or the Acceptable Use Policy.</p>
      <h2>10. Disclaimers and liability</h2>
      <p>
        The Service is provided &ldquo;as is&rdquo;. To the maximum extent permitted by law, our total liability is limited to the amount you paid us
        in the 3 months before the claim. Nothing in these Terms limits rights you have under mandatory consumer law.
      </p>
      <h2>11. Governing law</h2>
      <p>These Terms are governed by the laws of the Republic of Korea, without affecting consumer rights in your country of residence.</p>
      <h2>12. Contact</h2>
      <p>
        <a href={c.href}>{c.label}</a>
      </p>
    </Prose>
  );
}
