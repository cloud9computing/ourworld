import { describe, expect, it } from 'vitest';
import data from '../data/cities.json';
import { buildIndex, type CityData } from '../src/lib/places/index';
import { cityInRegion, classify } from '../src/lib/reveal/reveal';
import { connectingFact } from '../src/lib/reveal/facts';

const index = buildIndex(data as unknown as CityData);
const top = (q: string, cities = false) => index.search(q, 8, cities)[0];
const find = (q: string, cc?: string) => index.search(q, 20).find(c => !cc || c.cc === cc)!;

describe('states and regions as answers (v20)', () => {
  it('finds a state by its name, with its best-known cities under it', () => {
    const r = index.search('Meghalaya');
    expect(r[0]).toMatchObject({ name: 'Meghalaya', cc: 'IN', region: true });
    expect(r.map(c => c.name)).toContain('Shillong');
    for (const q of ['Rajasthan', 'Himachal Pradesh', 'Uttarakhand', 'Sikkim', 'Assam', 'Kerala', 'Ladakh', 'Tamil Nadu', 'Goa', 'Bavaria', 'Scotland',
      'California', 'Texas', 'Hawaii', 'Alaska', 'Sicily', 'Tuscany', 'Tasmania', 'Queensland', 'Hokkaido', 'Andalusia', 'Patagonia', 'Swiss Alps', 'Crete', 'Bali'])
      expect(top(q), q).toMatchObject({ name: q, region: true });
  });
  it('finds one from the start of its name, a word in it, or its local name', () => {
    const names = (q: string) => index.search(q).map(c => c.name);
    expect(names('Megha')).toContain('Meghalaya');
    expect(names('Himachal')).toContain('Himachal Pradesh');
    expect(names('Kashmir')[0]).toBe('Jammu and Kashmir');
    expect(names('Bayern')[0]).toBe('Bavaria');
    expect(names('Spiti')).toContain('Spiti Valley');
    expect(names('Kerry')).toContain('County Kerry');
  });
  it('still puts cities first where people mean the city', () => {
    for (const [q, name] of [['New York', 'New York City'], ['Kyoto', 'Kyoto'], ['Chennai', 'Chennai'], ['Quebec', 'Quebec'], ['Paris', 'Paris']])
      expect(top(q)).toMatchObject({ name, region: false });
    expect(index.search('Cal').map(c => c.name)).toContain('Kolkata');
    expect(top('Washington').name).toBe('Washington, D.C.');
    // questions that ask for a city
    expect(top('Rajasthan', true)).toMatchObject({ name: 'Jaipur', region: false });
    expect(index.search('Rajasthan', 8, true).some(c => c.name === 'Rajasthan')).toBe(true);
  });
  it('knows small places people dream of', () => {
    for (const q of ['Cherrapunji', 'Mawlynnong', 'Gulmarg', 'Manali', 'Cinque Terre', 'Machu Picchu', 'Zermatt']) expect(index.search(q).map(c => c.name)).toContain(q);
  });
  it('a city in the state: says so, instead of how far apart they are', () => {
    const m = top('Meghalaya'), s = find('Shillong');
    expect(classify(m, s)).toBe('region');
    expect(cityInRegion(m, s)?.map(c => c.name)).toEqual(['Shillong', 'Meghalaya']);
    expect(cityInRegion(s, m)?.map(c => c.name)).toEqual(['Shillong', 'Meghalaya']);
    expect(classify(find('Mawlynnong'), m)).toBe('region');
    expect(cityInRegion(m, find('Guwahati'))).toBeUndefined();
    expect(classify(m, m)).toBe('same');
  });
  it('a state is never the same as its neighbour, and claims no short distances', () => {
    const uri = find('Uri', 'CH'), nid = find('Nidwalden');
    expect(uri.region && nid.region).toBe(true);
    expect(classify(uri, nid)).toBe('region');
    expect(connectingFact(uri, nid, index)).toBe('');
    expect(connectingFact(top('Meghalaya'), find('Lima', 'PE'), index)).not.toBe('');
  });
  it('keeps the country on a state only when it needs one', () => {
    expect(index.isAmbiguous(top('Meghalaya'))).toBe(false);
    expect(index.isAmbiguous(top('California'))).toBe(false);
    expect(index.isAmbiguous(find('Punjab', 'IN'))).toBe(true);
    expect(index.isAmbiguous(find('Georgia', 'US'))).toBe(true);
  });
  it('never offers a state as the city halfway, and gives each a time zone and a place on the map', () => {
    expect(index.nearest(25.48, 91.3, 100_000, 400)?.region).toBe(false);
    const all = [...index.byId.values()].filter(c => c.region);
    expect(all.length).toBeGreaterThan(1800);
    for (const c of all) { expect(c.tz, c.name).not.toBe(''); expect(Math.abs(c.lat)).toBeLessThan(85); expect(c.id).toBeLessThan(2 ** 32); }
  });
});
