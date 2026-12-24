// How to get in touch, written once: the email address and the phone number,
// and the WhatsApp link built from them. site.config.ts imports this for the
// footer, the navigation and the JSON-LD, and the views for their buttons, so
// it imports nothing from the site.

/** The address, and the number as written in Malaysia (WhatsApp is on it). */
export const contact = { email: 'jotham@cothinking.com.my', phone: '017-642 1337' };

/** The business, as the footer names it (jothamlim.com's footer repeats it, in its own site.config.ts). */
export const businessLine = `Thinkers Collective Enterprise (trading as CoThinking), Petaling Jaya, Selangor · SSM 202503229808 (PG0575749-P) · WhatsApp: ${contact.phone}`;

/** The number as written abroad: Malaysia's 60 for the leading 0 (`+60 17-642 1337`). */
export const telephone = `+60 ${contact.phone.slice(1)}`;

/** A wa.me link (the number in digits, with 60) with `message` already typed. */
export const whatsappMessageHref = (message: string): string =>
  `https://wa.me/${telephone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;

/** The contact page's form, told what the enquiry is `about` (a package, the page), if anything. */
export const enquiryHref = (about: string | null = null): string =>
  about ? `/contact?about=${encodeURIComponent(about)}` : '/contact';

/** A wa.me link whose message names the page (`about`), else the site. */
export function whatsappHref(about: string | null = null): string {
  return whatsappMessageHref(
    about
      ? `Hi Jotham, I read your page on ${about} on cothinking.com.my.`
      : 'Hi Jotham, I found you on cothinking.com.my.',
  );
}
