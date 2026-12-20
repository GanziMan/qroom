import { Prose } from "@/components/marketing/Prose";
import { supportContact } from "@/lib/site";

export const metadata = { title: "FAQ · Qroom" };

export default function Faq() {
  const c = supportContact();
  const items: [string, React.ReactNode][] = [
    ["How much does it cost?", <>Free for 1 property and 2 appliance labels. Pro is $9/month or $79/year for 1 property, $19/month or $149/year for 3. Founding Host is $29 (1 property) or $69 (3) once. See <a href="/pricing">pricing</a>.</>],
    ["What is a credit?", "One credit labels one appliance. Translating it into more languages, editing it and reprinting its sticker are free. Failed analyses give the credit back."],
    ["Can I get a refund?", <>Yes, within 14 days of your first payment. See the <a href="/refund-policy">refund policy</a>.</>],
    ["Which languages do guests see?", "English, Korean, Japanese, Simplified Chinese, Spanish, German, French and Portuguese. The guide opens in the language of the guest's phone, and they can switch."],
    ["How do I print the stickers?", "Download the sticker PDF and print it at 100% (actual size) on A4 sticker paper. Each sticker has a QR code and a short label like A1."],
    ["How accurate is the AI?", "Good, but not perfect. You check every label before anything is published, low-confidence labels are flagged, and buttons like hot water or gas are marked so you confirm them."],
    ["Does Qroom import my Airbnb listing?", "No. We never log in to or copy from booking platforms. Paste your own house notes if you want an AI first draft of the guide."],
    ["Is my door code safe?", "Don't put door codes in public sections: anyone with the QR code can open the guide. Keep them in private sections for the arrival link."],
    ["How do I delete my data?", <>Delete a property or your whole account from the dashboard, or contact us at <a href={c.href}>{c.label}</a>.</>],
  ];
  return (
    <Prose title="Frequently asked questions">
      <dl className="flex flex-col gap-4">
        {items.map(([q, a]) => (
          <div key={q}>
            <dt className="font-semibold">{q}</dt>
            <dd>{a}</dd>
          </div>
        ))}
      </dl>
    </Prose>
  );
}
