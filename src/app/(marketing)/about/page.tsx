import { Prose } from "@/components/marketing/Prose";
import { SITE, supportContact } from "@/lib/site";

export const metadata = { title: "About · Qroom" };

export default function About() {
  const c = supportContact();
  return (
    <Prose title={`About ${SITE.name}`}>
      <p>
        {SITE.name} is {SITE.tagline.toLowerCase()}. A host photographs their own boiler, air conditioner or washing machine; {SITE.name} reads the
        buttons, explains them in the guest&apos;s language and prints a QR sticker for the machine. A multilingual house guide sits behind one more QR
        code. Every label is reviewed and approved by the host before guests see it.
      </p>
      <p>
        {SITE.name} is built and operated by {SITE.sellerName}, an independent developer in the {SITE.sellerCountry}. Contact:{" "}
        <a href={c.href}>{c.label}</a>.
      </p>
      <p>Not affiliated with Airbnb, Booking.com or Vrbo.</p>
    </Prose>
  );
}
