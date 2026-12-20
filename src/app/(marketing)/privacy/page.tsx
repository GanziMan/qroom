import { Prose } from "@/components/marketing/Prose";
import { SITE, supportContact } from "@/lib/site";

export const metadata = { title: "Privacy Policy · Qroom" };

export default function Privacy() {
  const c = supportContact();
  return (
    <Prose title="Privacy Policy" updated={SITE.lastUpdated}>
      <p>
        {SITE.name} is operated by {SITE.sellerName}, {SITE.sellerCountry}, who is the controller of the personal data described here.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>Account details: email, name and avatar from Google or your email sign-in.</li>
        <li>Property details you enter: name, town, timezone, languages, guide text.</li>
        <li>Photos you upload, and the AI-generated labels, instructions and translations made from them.</li>
        <li>
          QR scan analytics: a keyed hash of the IP address (HMAC), country, device type, browser language, referrer and time. We do not store raw IP
          addresses for scans.
        </li>
        <li>Purchase records (plan, amount, date). We never see or store card data; Polar handles payment.</li>
      </ul>
      <h2>Why</h2>
      <p>
        To provide the Service (contract), to secure and improve it (legitimate interest), and to send transactional messages such as payment notices
        (contract). We do not sell personal data and do not use your photos to train AI models.
      </p>
      <h2>Processors</h2>
      <ul>
        <li>Supabase: sign-in, database and file storage.</li>
        <li>Vercel: hosting and logs.</li>
        <li>Anthropic (Claude) and Google (Gemini): reading appliance photos, finding buttons and translating, only to produce the output you request, under their API terms.</li>
        <li>Polar: payments, invoices and taxes as merchant of record.</li>
        <li>Sentry: error monitoring. PostHog: product analytics, only after you accept analytics cookies.</li>
      </ul>
      <p>Some processors are located outside your country, including in the United States and the Republic of Korea.</p>
      <h2>Retention</h2>
      <p>
        Photos, label overlays and guide text are kept while the property exists. Deleting a property or your account removes its photos, renders,
        exports, QR codes and scan records within 30 days (backups expire within 90 days). Scan logs are kept for 12 months. Data from a trial that
        was never saved to an account is deleted after 7 days. Payment records are kept by Polar as tax law requires.
      </p>
      <h2>Your rights</h2>
      <p>
        You can access, correct, export or delete your data in the dashboard or by contacting us at <a href={c.href}>{c.label}</a>. Depending on where
        you live (GDPR, UK GDPR, CCPA, Korea&apos;s Personal Information Protection Act) you may also object to processing or lodge a complaint with your
        data-protection authority; in Korea, that is the Personal Information Protection Commission.
      </p>
      <h2 id="cookies">Cookies</h2>
      <p>
        We use essential cookies to keep you signed in. Optional analytics run only if you click &ldquo;Accept&rdquo; in the cookie banner; the site
        works the same if you decline. We do not use advertising trackers. Guests who open a guide page are not tracked with cookies.
      </p>
    </Prose>
  );
}
