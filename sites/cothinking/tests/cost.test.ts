// The website cost calculator's market rates (src/lib/cost.ts): what each answer adds, the totals, and how they read.
import { describe, expect, it } from 'vitest';
import { estimate, LEFT_OUT, range } from '../src/lib/cost.ts';

describe('estimate', () => {
  it('prices a staff-edited site from the build, copy, the yearly costs and five years of them', () => {
    const e = estimate('blast', { existing: 'none' });
    expect(e.build.map((l) => l.item)).toEqual([
      'A website your staff edit: design and build',
      'Copywriting by a person, not AI',
    ]);
    expect(e.buildTotal).toEqual({ low: 6300, high: 13000 });
    expect(e.yearly.map((l) => l.item)).toEqual([
      'Domain name',
      'Hosting',
      'Maintenance: updates, backups, small changes',
    ]);
    expect(e.fiveYear).toEqual({
      low: e.buildTotal.low + 5 * e.yearlyTotal.low,
      high: e.buildTotal.high + 5 * e.yearlyTotal.high,
    });
  });

  it('adds what the answers add: an old site, staff, roles, a catalogue, a shop, own servers', () => {
    const items = (answers: Parameters<typeof estimate>[1]) => estimate('blast', answers).build.map((l) => l.item);
    expect(items({ existing: 'wordpress' })).toContain(
      'Taking over the current site: content, redirects, broken links',
    );
    expect(items({ editors: 'staff' })).toContain('More kinds of content for staff to edit');
    expect(items({ roles: 'roles' })).toContain('Roles and approvals: CMS licence and set-up');
    expect(items({ shop: 'whatsapp' })).toContain('A product catalogue: templates and loading products');
    expect(items({ shop: 'checkout' })).toContain('An online shop: checkout, payments, stock');
    expect(items({ hosting: 'own' })).toContain('Set-up on your own servers');
  });

  it('charges copywriting for new words only, not when the content stays', () => {
    const copy = (answers: Parameters<typeof estimate>[1]) =>
      estimate('static', answers).build.some((l) => l.item === 'Copywriting by a person, not AI');
    expect(copy({ existing: 'none' })).toBe(true);
    expect(copy({ existing: 'builder', keep: 'fresh' })).toBe(true);
    expect(copy({ existing: 'builder', keep: 'refresh' })).toBe(false);
    expect(copy({ existing: 'wordpress', keep: 'keep' })).toBe(false);
  });

  it('charges a builder’s subscription and WordPress’s licences, and no copywriting on a builder', () => {
    const diy = estimate('diy', {});
    expect(diy.yearly.map((l) => l.item)).toContain('Website builder subscription');
    expect(diy.build.map((l) => l.item)).not.toContain('Copywriting by a person, not AI');
    expect(estimate('wordpress', {}).yearly.map((l) => l.item)).toContain('Premium theme and plugin licences');
  });

  it('flags a budget below the market rate to build', () => {
    expect(estimate('blast', { budget: '2' }).belowMarket).toBe(true);
    expect(estimate('blast', { budget: '3' }).belowMarket).toBe(false);
    expect(estimate('static', { budget: '2' }).belowMarket).toBe(false);
    expect(estimate('blast', {}).belowMarket).toBe(false);
  });

  it('sells SEO beside every site but a newsletter, outside the totals', () => {
    expect(estimate('blast', {}).seo).toMatchObject({ low: 2500 });
    expect(estimate('newsletter', {}).seo).toBeNull();
  });

  it('prices what quotes leave out', () => {
    expect(LEFT_OUT.length).toBeGreaterThan(2);
    for (const l of LEFT_OUT) expect(l.low).toBeLessThanOrEqual(l.high);
  });
});

describe('range', () => {
  it('reads as ringgit', () => {
    expect(range({ low: 4800, high: 9000 })).toBe('RM4,800–9,000');
    expect(range({ low: 0, high: 500 })).toBe('Up to RM500');
    expect(range({ low: 85, high: 85 })).toBe('RM85');
  });
});
