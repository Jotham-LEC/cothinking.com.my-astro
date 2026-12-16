---
title: Which website platform should my business use?
description: "Wix or Squarespace, WordPress, Statamic, a static site or a custom app: how a small business picks a website platform from five questions, and which tools work together."
date: 2026-12-03
category: choosing-a-provider
related_pages:
  - pages/website-cost-calculator
  - pages/websites
seo:
  title: Which website platform should a small business use?
---
Most small businesses in Malaysia need one of three kinds of site: a website builder such as Wix or Squarespace when the owner edits it and the budget is small, a content management system such as Statamic or WordPress when staff update it every week, or a static site when it changes a few times a year. A custom app on Laravel or a JavaScript framework is for businesses whose customers log in, book or order. Five questions decide which one: what the site must do, who updates it, whether you sell online, who looks after the hosting, and the budget.

To answer them for your business, and see what the market charges for the result, use [the website cost calculator](../pages/website-cost-calculator.md).

## Five questions that decide it

1. **What must the site do?** Showing who you are needs the least. Bringing in enquiries needs forms that reliably reach you and pages Google can read. Taking payments needs a shop system. Logins, bookings and dashboards make it a web app.
2. **Who updates it, and how often?** A site that changes a few times a year, through a developer, needn't carry an editing system at all. A site your staff update every week needs a control panel they can use without help, and if several people edit, permissions for who can draft, approve and publish.
3. **Do you sell online?** A product catalogue with orders by WhatsApp, Shopee or Lazada needs no checkout. A shop with a checkout needs payments, stock and order emails: WooCommerce on WordPress, or a hosted builder's shop for a small one.
4. **Who looks after the hosting?** Hosted builders and static sites leave you nothing to look after. A content management system needs a server and its updates, from your IT team or your developer. If it must run on your own servers, hosted builders are out.
5. **What is the budget, and is the website your main sales channel?** Under about RM1,500, a builder or a static site. From about RM1,500 to RM5,000, a small-business site on a content management system. Above that, design, copy and custom features; and when the website is where most of your sales come from, a build made exactly for it. See [[How much does a website cost in Malaysia?]] for published prices.

If you have a website already, add a sixth: keep its platform, or start again? A site that works but looks dated usually needs a new design, not a new platform.

## The platforms compared

| Platform | Suits | Who edits | Running cost | Lock-in |
| --- | --- | --- | --- | --- |
| Wix or Squarespace | An owner who edits the site themselves, on a small budget | The owner, in the builder | A monthly plan, for as long as the site is up | High: the site can't be moved, only rebuilt |
| Substack | A business whose newsletter is the point | The writer | Free; it takes a share of paid subscriptions | Low: subscribers can be exported |
| Static site (Astro, with Pages CMS) | A brochure site that changes a few times a year | A developer, or anyone through Pages CMS | Close to nothing: free hosting on Cloudflare | Low: plain files any developer can open |
| Statamic on Laravel (BLaST) | Staff who update pages, products and articles | Staff, in a control panel | A server; Statamic Core is free, Pro is USD 349 per site with roles and several editors | Low: any Laravel developer can carry on |
| WordPress with Bricks Builder | A business already on WordPress, or a shop with a checkout | Staff, in WordPress | A server, plus a yearly licence for each premium plugin | Medium: portable, but tied to its plugins |
| Laravel with Inertia, Vue or React | Logins, bookings, dashboards: a web app | Staff, in screens built for the job | A server, and a developer to look after it | Low to medium: standard frameworks, custom code |
| Nuxt (Vue) or Next.js (React) | A site already built on them, or one that is the main sales channel | Staff, through a CMS beside it | Hosting for the framework, plus the CMS | Medium: tied to the framework |

*Statamic's prices as of October 2026; see [why I build on BLaST](./blast-stack.md) for the plugins a typical WordPress site pays for each year.*

## Which tools work together

A platform is often several tools that only work in certain combinations:

- **Bricks Builder** is a page builder for WordPress and runs only on WordPress. So does **WooCommerce**, WordPress's shop.
- **Statamic** is a content management system built on **Laravel**; its templates are written in Blade or Antlers, Laravel's templating languages.
- **Inertia** joins a Laravel back end to a **Vue** or **React** front end, without a separate API.
- **Nuxt** is built on Vue, and **Next.js** on React. They don't mix.
- **Pages CMS** edits the files of a site built from Markdown, such as an Astro, Nuxt or Next.js site. It can't edit WordPress.
- **Wix**, **Squarespace** and **Substack** are each a whole platform. They sit beside a website, linked, rather than inside it.

A quotation that mixes these some other way, such as Bricks Builder on a Laravel site, is a reason to ask questions. So are the other warning signs in [[Red flags in a website or IT quotation]].

## What I build with

I work in the Laravel and Astro ecosystems:

- **Most small-business sites:** Statamic on Laravel, with Blade templates. Staff edit the site themselves, there are few plugins to keep up, and the running cost is predictable.
- **A web app:** Laravel with Inertia and Vue or React, when customers log in, book or order.
- **A site that rarely changes:** Astro, hosted almost free on Cloudflare. cothinking.com.my is built this way, and so is my website refresh for dated sites, from RM750 with a year of hosting.
- **A site already on a JavaScript framework:** Nuxt or Next.js, with its content moved into a CMS your team can edit.
- **A newsletter:** Substack on your own domain, with a small Astro home page beside it.

I don't take on WordPress, Wix or Squarespace sites, and I don't build online shops with a checkout. If one of those suits you, a specialist will serve you better. If you are on one now and would rather move, I rebuild WordPress sites on Statamic and builder sites in Astro. A product catalogue with orders by WhatsApp, Shopee or Lazada is something I do build.

The packages and prices are on [the websites page](../pages/websites.md). Before you choose anyone to build it, [[How to choose a web developer in Malaysia]] lists what to check.
