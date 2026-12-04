// The website refresh and its limited-time campaign, written once: /website-refresh, the home page's hero, the
// header link and the calculator's refresh result read it. Pure (no Astro imports), because the calculator's script
// bundles it and checks the date in the browser, so its result changes the day the campaign ends; the pages are
// built ahead of time and change at the first deploy after `until`.

/** What a refresh includes: the baseline a small company needs. */
export const REFRESH_PAGES = ['Home', 'About', 'Contact', 'Up to three pages for your services or products'];

/** The campaign: a fixed price for a few places, in return for a before-and-after and a testimonial. */
export const refreshCampaign = {
  price: 750,
  /** The last day to book, in Malaysia. */
  until: '2027-01-15',
  places: 5,
};

/** Whether the campaign is on, on `today` (Malaysian time: UTC+8). */
export function campaignOn(today: Date = new Date()): boolean {
  const end = new Date(`${refreshCampaign.until}T23:59:59+08:00`);
  return today.getTime() <= end.getTime();
}

/** `15 January 2027`. */
export const campaignEnds = (): string =>
  new Date(`${refreshCampaign.until}T12:00:00+08:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kuala_Lumpur',
  });
