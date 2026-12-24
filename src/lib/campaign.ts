// The website refresh and its limited-time campaign, written once: /website-refresh, the home page's hero, the
// header link and the calculator's refresh result read it. Pure (no Astro imports), because the calculator's script
// bundles it and checks the date in the browser, so its result changes the day the campaign ends; the pages are
// built ahead of time and change at the first deploy after `until`.
import { longDate } from './dates.ts';

/** What a refresh includes: the baseline a small company needs. */
export const REFRESH_PAGES = ['Home', 'About', 'Contact', 'Up to three pages for your services or products'];

/** The campaign: a fixed price for a few places, in return for a before-and-after and a testimonial. */
export const refreshCampaign = {
  price: 750,
  /** The last day to book, in Malaysia. */
  until: '2027-01-15',
  places: 5,
};

/** Malaysia's offset from UTC: the campaign's days are Malaysian days. */
const MALAYSIA = '+08:00';

/** Whether the campaign is on, on `today`. */
export function campaignOn(today: Date = new Date()): boolean {
  const end = new Date(`${refreshCampaign.until}T23:59:59${MALAYSIA}`);
  return today.getTime() <= end.getTime();
}

/** `15 January 2027`. */
export const campaignEnds = (): string => longDate(new Date(`${refreshCampaign.until}T12:00:00${MALAYSIA}`));
