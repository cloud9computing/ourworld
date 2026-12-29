import { describe, expect, it } from 'vitest';
import data from '../data/cities.json';
import { buildIndex } from '../src/lib/places/index';

const index = buildIndex(data as never);
const top = (q: string) => index.search(q)[0];

describe('city search', () => {
  it('puts exact names first', () => { expect(top('Leh').name).toBe('Leh'); expect(top('Paris').cc).toBe('FR'); });
  it('finds by prefix from two characters', () => expect(top('Lisb').name).toBe('Lisbon'));
  it('understands English and older names', () => {
    expect(top('Seville').name).toBe('Seville');
    expect(top('Bombay').name).toBe('Mumbai');
    expect(top('Bangalore').name).toBe('Bengaluru');
  });
  it('maps famous places that are not cities', () => { expect(top('Bali').name).toBe('Bali'); expect(top('Goa').cc).toBe('IN'); expect(top('Santorini').cc).toBe('GR'); });
  it('ignores accents', () => expect(top('zürich').name).toBe('Zurich'));
  it('shows names without diacritics (v11)', () => {
    expect(top('Reykjavík').name).toBe('Reykjavik');
    expect(top('Kodaikanal').name).toBe('Kodaikanal');
    expect(top('Sao Paulo').name).toBe('Sao Paulo');
    expect(top('Malmo').name).toBe('Malmo');
  });
  it('answers a country with its capital', () => expect(top('Portugal').name).toBe('Lisbon'));
  it('parses a pasted list', () => {
    const r = index.parseList('Goa, Langkawi, Vienna');
    expect(r.matched.map(c => c.name)).toEqual(['Goa', 'Langkawi', 'Vienna']);
  });
  it('shows the name people use today, and still finds the old one (v22)', () => {
    for (const [now, ...before] of [['Palakkad', 'Palghat'], ['Kochi', 'Cochin', 'Ernakulam'], ['Thiruvananthapuram', 'Trivandrum'], ['Kozhikode', 'Calicut'],
      ['Tiruchirappalli', 'Trichy'], ['Thanjavur', 'Tanjore'], ['Mysuru', 'Mysore'], ['Prayagraj', 'Allahabad'], ['Gurugram', 'Gurgaon'], ['Visakhapatnam', 'Vizag'],
      ['Howrah', 'Haora'], ['Cologne', 'Köln'], ['Seville', 'Sevilla'], ['Geneva', 'Genève']])
      for (const q of [now, ...before]) expect(top(q).name, q).toBe(now);
  });
  it('lists a place once, even when the index has it twice (v22)', () => {
    for (const q of ['Darjeeling', 'Aluva', 'Cherthala']) expect(index.search(q).filter(c => c.name === q), q).toHaveLength(1);
  });
  it('forgives spelling (v22)', () => {
    for (const [q, name] of [['Trissur', 'Thrissur'], ['Palakad', 'Palakkad'], ['Kanniyakumari', 'Kanyakumari'], ['Kozhikkode', 'Kozhikode'], ['Mahabaleswar', 'Mahabaleshwar'], ['Bangalor', 'Bengaluru']])
      expect(index.search(q).map(c => c.name), q).toContain(name);
  });
  it('has the getaways couples name (v22)', () => {
    for (const q of ['Thekkady', 'Mahabalipuram', 'Mount Abu', 'Kargil', 'Kedarnath', 'Lombok', 'Bora Bora', 'Kovalam', 'Kullu', 'Ayodhya']) expect(top(q)?.name, q).toBe(q);
  });
});
