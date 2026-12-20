import { Prose } from "@/components/marketing/Prose";
import { SITE } from "@/lib/site";

export const metadata = { title: "Contact · Qroom" };

export default function Contact() {
  return (
    <Prose title="Contact">
      {SITE.supportEmail ? (
        <p>
          Email <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>. We usually answer within one business day (Korea time).
        </p>
      ) : (
        <p>Our support email is being set up. If you have a paid plan, reply to your Polar receipt and it will reach us.</p>
      )}
      <p>
        For billing questions you can also manage your plan and receipts from Account → Manage billing in the dashboard.
      </p>
      <p>
        {SITE.name} is operated by {SITE.sellerName}, {SITE.sellerCountry}.
      </p>
    </Prose>
  );
}
