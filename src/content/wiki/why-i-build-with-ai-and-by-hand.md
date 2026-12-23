---
title: Why I build websites with AI, and still write code by hand
description: I use AI coding agents on every project, because they make the work faster and cheaper. I still write the important parts by hand, because that is how I know the site is right and can fix it when it breaks.
date: 2026-12-04
category: choosing-a-provider
related_pages:
  - pages/websites
  - pages/how-i-work
---
I build every website with AI coding agents and by hand. The agents write much of the code, which makes the work faster and the price lower. I write the structure of the site and the parts where a mistake costs you money myself, and I review everything the agents write. That is what lets me tell you the site is right, not only that it seems to work, and fix it when something goes wrong.

## Not using AI would be foolish

AI coding agents can now write, test and review a good share of a website's code. A developer who refuses them is charging you for hours a machine could have saved. I use them for the repetitive parts: page after page that follow the same pattern, tests, moving content from an old site, and a second, adversarial review of my own work before it goes live. It is a large part of why I can charge a small business less than an agency would.

## Working is not the same as correct

An agent takes the shortest path to code that runs. Left unchecked, that produces a site that passes a quick look and fails in ways nobody planned for: an unusual phone, a customer who types their number with spaces, an email provider that is stricter than the one it was tested with. Websites meet a far wider range of people and devices than any test does, and whatever can go wrong eventually will.

A real example: an enquiry form that emails a confirmation to the visitor. It is a common request, and an agent will build it in minutes, and it works. It also lets anyone type a stranger's address into your form and have your domain send them mail, which is how a business's email ends up marked as spam. Nothing in the working version shows the problem. You see it only if you understand what the code does, and that understanding comes from having built such things yourself. (On cothinking.com.my the form sends a confirmation only behind a spam check, with fixed words, so it can't be used to relay a message.)

## What I write by hand

- **The shape of the site.** How the pages, content and data fit together. I lay this out myself first, then hand the agents the repeated work inside it. A sound structure is what keeps later changes cheap; one grown by the shortest path gets harder to change with every feature.
- **The parts where a bug is costly.** Where enquiries go, anything that handles logins or customers' personal data (which the [[PDPA amendments: what sales and marketing teams must change|PDPA]] makes your responsibility), and the email and domain records that decide whether your mail arrives. I write these by hand, then have an agent review them adversarially, looking for the mistakes I missed.
- **Anything new to me.** Before I let an agent use a tool or library I haven't used, I build something small with it myself. Agents make the mistakes a tool's documentation warns about, and I can only catch them if I know the tool.

## Why it matters to you

- **When something breaks, I know where to look.** A developer who wrote and understands the code has a map of it in their head. A developer whose site was written entirely by an agent has to ask the agent, which may be wrong, and may be what caused the problem.
- **The second year costs less.** Changes to a site with a clear structure are small jobs. Changes to a tangle are rebuilds.
- **You get a straight answer.** If you ask whether something is done properly, I can tell you, because I can judge the code rather than only run it.

A site nobody fully understands is a quieter version of the lock-in described in the [[Website ownership checklist: who should hold your domain, hosting and analytics|website ownership checklist]]: you own the files, but nobody can safely change them.

## What to ask any developer about AI

Most developers now use AI, and that is a good thing. The question is whether anyone understands the result. Ask:

1. **Which parts do you write or check yourself?** "All of it, line by line" is rarely true now; "none of it" is a warning sign. Look for a clear answer about the risky parts.
2. **Can you explain how my enquiry form works, end to end?** Where the message goes, how spam is stopped, and what happens if the email service is down.
3. **What happens when something breaks and the AI can't fix it?** The answer should be a person who knows the code.

More questions for before you sign are in [[Questions to ask a web developer before you sign]].

## It is slower in places

Writing the structure and the risky parts by hand takes longer than asking an agent for the whole site at once. I think the time is worth it: it is what makes the site quicker to fix and cheaper to change later.
