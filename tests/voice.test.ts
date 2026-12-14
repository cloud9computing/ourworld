// The couple's voice everywhere (v12) and the copy review.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { copy } from '../src/data/copy';
import { BANK, originText } from '../src/data/bank';
import { weVoice } from '../src/lib/explore';

describe('origin phrases', () => {
  it('are in the couple’s own voice', () => {
    for (const q of BANK) {
      if (!q.origin) continue;
      expect(weVoice(originText(q, 'Aanya', 'Kabir')), q.origin).not.toMatch(/\b(you|your)\b/i);
    }
    expect(weVoice('where you laughed hardest')).toBe('where we laughed hardest');
    expect(weVoice('the trip that changed you')).toBe('the trip that changed us');
  });
});

describe('copy review (v10 section 1)', () => {
  const sample = (v: unknown): string => typeof v === 'function' ? String((v as (...a: unknown[]) => unknown)('Aanya', 'Kabir', 'Goa')) : Array.isArray(v) ? v.join(' ') : String(v);
  it('speaks as the couple: no "you/your" for the two of them (v12 section 1)', () => {
    // lines for one named partner, prompts one partner asks the other, and the shared image's footer to friends
    const ONE_PERSON = new Set(['invited', 'haveYouBeen', 'tapToSee', 'lovedPrompt', 'posterCta', 'yours', 'showYours', 'instagramHint']);
    for (const [k, v] of Object.entries(copy)) {
      if (ONE_PERSON.has(k)) continue;
      expect(sample(v), k).not.toMatch(/\b(you|your|you’re|you’ve|you’ll|you’d)\b/i);
    }
  });
  it('never calls the couple "them" or "they"', () => {
    for (const [k, v] of Object.entries(copy)) expect(sample(v), k).not.toMatch(/\b(they|them|their)\b/i);
  });
  it('"Neither yet" appears nowhere', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory() ? files(`${dir}/${d.name}`) : [`${dir}/${d.name}`]);
    for (const f of files('src')) expect(readFileSync(f, 'utf8'), f).not.toMatch(/neither yet/i);
  });
});
