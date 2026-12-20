import { Prose } from "@/components/marketing/Prose";
import { SITE, supportContact } from "@/lib/site";

export const metadata = { title: "Refund Policy · Qroom" };

export default function RefundPolicy() {
  const c = supportContact();
  return (
    <Prose title="Refund Policy" updated={SITE.lastUpdated}>
      <p>{SITE.name} sells digital plans and AI-generated outputs that are delivered instantly. Payments are processed by Polar, our merchant of record.</p>
      <ul>
        <li>
          <strong>14-day money-back guarantee.</strong> If you are not satisfied with your first purchase of any paid plan, contact us at{" "}
          <a href={c.href}>{c.label}</a> within 14 days of the payment and we will refund it in full through Polar.
        </li>
        <li>
          <strong>Failed analyses.</strong> If an appliance analysis fails or cannot read the photo, the credit goes back to your balance automatically.
        </li>
        <li>
          <strong>Subscriptions.</strong> Cancel any time in the customer portal (Account → Manage billing). Cancelling stops the next renewal and you
          keep your plan until the end of the paid period. After the 14-day guarantee, payments already made are non-refundable except where required by
          law.
        </li>
        <li>
          <strong>Founding Host (one-time) purchases.</strong> Covered by the same 14-day guarantee; non-refundable afterwards except where required by
          law.
        </li>
        <li>
          <strong>Defective output.</strong> If a sticker PDF or guide page is materially defective, contact us and we will fix it or refund the credit.
        </li>
      </ul>
      <p>When a purchase is refunded, its unused credits are removed and a refunded Founding Host plan returns to Free. Your properties and guides stay in place.</p>
      <p>This policy does not limit any rights you have under applicable consumer law.</p>
    </Prose>
  );
}
