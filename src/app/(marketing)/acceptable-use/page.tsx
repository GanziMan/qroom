import { Prose } from "@/components/marketing/Prose";
import { SITE } from "@/lib/site";

export const metadata = { title: "Acceptable Use Policy · Qroom" };

export default function AcceptableUse() {
  return (
    <Prose title="Acceptable Use Policy" updated={SITE.lastUpdated}>
      <p>You may not use {SITE.name} to:</p>
      <ul>
        <li>upload photos you did not take or have no right to use;</li>
        <li>upload images of identifiable people, IDs, payment cards, keys or private codes;</li>
        <li>publish illegal, adult, hateful, harassing or discriminatory content, including discriminatory house rules;</li>
        <li>infringe intellectual property or use third-party logos (including Airbnb, Booking.com or Vrbo logos) in your guide;</li>
        <li>copy, automate access to, or get around the terms of any third-party platform through the Service;</li>
        <li>try to get around credit limits, rate limits or security controls, or reverse engineer the Service;</li>
        <li>send spam or malware links through guide pages;</li>
        <li>present AI-generated text as an official, manufacturer-reviewed safety manual.</li>
      </ul>
      <p>We may remove content or suspend accounts that violate this policy.</p>
    </Prose>
  );
}
