/**
 * Satya · Explainable, deterministic rule engine
 * ----------------------------------------------
 * Every statement is backed by explicit rules computed from the chart, with
 * classical citations and a stable evidence trail. No LLM free-text, no hidden
 * persona, no meter, no remedy upsell. Identical chart + topic + question
 * always produce byte-identical output.
 */
(function (root, factory) {
  const E = (typeof module === 'object' && module.exports) ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(E);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SatyaVedic = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const KENDRA = [1, 4, 7, 10];
  const TRIKONA = [1, 5, 9];
  const DUSTHANA = [6, 8, 12];
  const MS_YEAR = 365.25 * 86400000;

  /* `primary` is the house the generic topic-lord rules read first; `houses`
   * are the houses the dasha-window search touches. The first five areas have
   * dedicated classical rules; the later seven are read by the generic
   * house-lord rules below, which is why they carry the same honest limits. */
  const TOPICS = {
    career:    { label: 'Career & vocation', houses: [10, 6, 2], primary: 10, question: 'What does my chart say about career growth in the coming period?' },
    marriage:  { label: 'Marriage & partnerships', houses: [7, 2, 11], primary: 7, question: 'What does my chart say about partnerships and marriage timing?' },
    finance:   { label: 'Money & stability', houses: [2, 11, 5], primary: 2, question: 'What does my chart say about income and financial stability?' },
    home:      { label: 'Home & property', houses: [4, 2, 11], primary: 4, question: 'What does my chart say about home, family and property?' },
    wellbeing: { label: 'Mind & wellbeing', houses: [1, 6, 12], primary: 1, question: 'What does my chart indicate about mental balance and resilience?' },
    education: { label: 'Education & study', houses: [4, 5, 9], primary: 5, question: 'What does my chart say about studies, exams and learning?' },
    children:  { label: 'Children & progeny', houses: [5, 2, 9], primary: 5, question: 'What does my chart say about children and family lineage?' },
    travel:    { label: 'Travel & life abroad', houses: [3, 9, 12], primary: 9, question: 'What does my chart say about travel, relocation and life abroad?' },
    spirituality: { label: 'Purpose & inner life', houses: [9, 12, 4], primary: 9, question: 'What does my chart say about purpose, practice and inner life?' },
    legal:     { label: 'Disputes & legal matters', houses: [6, 11, 12], primary: 6, question: 'What does my chart say about disputes, competition and legal outcomes?' },
    siblings:  { label: 'Siblings & networks', houses: [3, 11, 5], primary: 3, question: 'What does my chart say about siblings, friends and support networks?' },
    general:   { label: 'Life direction', houses: [1, 9, 10], primary: 1, question: 'What does my chart say about my direction in this period?' }
  };

  const houseLord = (c, h) => c.houses[E.mod(h - 1, 12)].lord;
  const houseOf = (c, planet) => c.byName[planet].house;
  const inSet = (c, planet, set) => set.includes(houseOf(c, planet));
  const inKendra = (c, p) => inSet(c, p, KENDRA);
  const inTrikona = (c, p) => inSet(c, p, TRIKONA);
  const ownsAny = (c, p, houses) => houses.some(h => houseLord(c, h) === p);
  const dignityScore = p => p.dignity === 'Exalted' ? 1.4 : p.dignity === 'Own sign' ? 1.2 : p.dignity === 'Debilitated' ? 0.5 : 1.0;

  const RULES = [
    {
      id: 'BPHS-1.1', title: 'Lagna and Moon snapshot', tags: ['general'],
      eval: c => {
        const moon = c.byName.Moon;
        const ascSign = c.ascendantSignName, lord = c.lagnaLord;
        const lordHouse = houseOf(c, lord);
        return { strength: 0.6,
          fact: `Lagna ${ascSign}, lord ${lord} in ${ord(lordHouse)} house; Moon in ${moon.signName}, ${moon.nakshatra.name} nakshatra.`,
          statement: `Your chart rises in ${ascSign} with ${lord} as lagna lord, and the Moon sits in ${moon.nakshatra.name}. These two placements frame every other house reading; they describe the chart, not a prediction.` };
      }
    },
    {
      id: 'BPHS-6.9', title: 'Lagna lord in kendra/trikona', tags: ['career', 'marriage', 'finance', 'home', 'wellbeing', 'general'],
      eval: c => {
        const p = c.lagnaLord;
        if (!(inKendra(c, p) || inTrikona(c, p))) return null;
        const pl = c.byName[p];
        return { strength: (inKendra(c, p) ? 1.3 : 1.1) * dignityScore(pl),
          fact: `Lagna lord ${p} is in ${ord(pl.house)} house (${pl.signName}, ${pl.formattedDegree}).`,
          statement: 'Your sense of agency is supported: the lagna lord occupies an angular or trinal house, which classical texts read as self-direction rather than drift.' };
      }
    },
    {
      id: 'BPHS-6.10', title: 'Lagna lord in dusthana', tags: ['wellbeing', 'general'],
      eval: c => {
        const p = c.lagnaLord;
        if (!DUSTHANA.includes(houseOf(c, p))) return null;
        const pl = c.byName[p];
        return { strength: 0.7,
          fact: `Lagna lord ${p} is in ${ord(pl.house)} house.`,
          statement: 'Classical texts place the lagna lord in the 6th/8th/12th as a sign of energy spent on friction, change or behind-the-scenes work; structure and routine matter more than intensity.' };
      }
    },
    {
      id: 'BPHS-7.6', title: '7th lord placement', tags: ['marriage'],
      eval: c => {
        const p = houseLord(c, 7), h = houseOf(c, p);
        const favourable = h === 7 || h === 11 || KENDRA.includes(h) || TRIKONA.includes(h);
        return { strength: favourable ? 1.4 : 0.7, favourable,
          fact: `7th lord ${p} is in ${ord(h)} house (${c.byName[p].signName}).`,
          statement: favourable
            ? `The 7th lord ${p} occupies the ${ord(h)} house, a placement traditionally associated with partnership being reached through stable, visible channels rather than chance.`
            : `The 7th lord ${p} sits in the ${ord(h)} house; classical readings treat partnership as something that develops with deliberate effort and clear communication rather than on a fixed timetable.` };
      }
    },
    {
      id: 'BPHS-7.15', title: 'Venus–Jupiter relationship', tags: ['marriage'],
      eval: c => {
        const v = c.byName.Venus.house, j = c.byName.Jupiter.house;
        const link = v === j || E.mod(v - j, 12) === 6 || E.mod(j - v, 12) === 6 || E.mod(v - j, 12) === 3 || E.mod(j - v, 12) === 3;
        if (!link) return null;
        return { strength: 1.25, fact: `Venus in ${ord(v)}, Jupiter in ${ord(j)} house.`,
          statement: 'Venus and Jupiter share a kendra or trinal link, a classical indicator of mutual goodwill and compatibility in partnerships.' };
      }
    },
    {
      id: 'BPHS-7.11', title: 'Manglik placement marker', tags: ['marriage'],
      eval: c => {
        const m = c.byName.Mars;
        const fromLagna = m.house;
        const fromMoon = E.mod(m.sign - c.byName.Moon.sign, 12) + 1;
        if (![1, 4, 7, 8, 12].includes(fromLagna) && ![1, 4, 7, 8, 12].includes(fromMoon)) return null;
        return { strength: 0.6, caution: true,
          fact: `Mars in ${ord(fromLagna)} from Lagna and ${ord(fromMoon)} from Moon (${m.signName} ${m.formattedDegree}).`,
          statement: 'Mars occupies one of the houses classical texts list for the "Manglik" marker. It is a traditional timing/communication note — not a curse, and no paid gemstone or puja is required by this reading.' };
      }
    },
    {
      id: 'BPHS-6.24', title: 'Navamsa (D9) partnership anchor', tags: ['marriage'],
      eval: c => {
        const d9Asc = c.d9AscendantSign;
        const v = c.byName.Venus.d9Sign, j = c.byName.Jupiter.d9Sign;
        const good = E.mod(v - d9Asc, 12) < 4 || E.mod(j - d9Asc, 12) < 4;
        return { strength: good ? 1.1 : 0.65, favourable: good,
          fact: `D9 Lagna: ${E.SIGNS[d9Asc].name}; Venus in D9 ${E.SIGNS[v].name}; Jupiter in D9 ${E.SIGNS[j].name}.`,
          statement: good
            ? 'In the Navamsa (D9), Venus or Jupiter falls in the first quadrant from the D9 lagna — traditionally read as a durable foundation for partnership.'
            : 'The D9 placements of Venus and Jupiter are less directly anchored to the Navamsa lagna; classical practice treats this as a call for patience and clear expectations rather than a verdict.' };
      }
    },
    {
      id: 'BPHS-10.7', title: '10th lord in kendra/trikona', tags: ['career', 'finance'],
      eval: c => {
        const p = houseLord(c, 10), h = houseOf(c, p);
        const good = KENDRA.includes(h) || TRIKONA.includes(h);
        return { strength: good ? 1.5 : 0.7, favourable: good,
          fact: `10th lord ${p} is in ${ord(h)} house (${c.byName[p].signName}).`,
          statement: good
            ? `The 10th lord ${p} is placed in the ${ord(h)} house; BPHS treats kendra/trikona placement of the career lord as sustained growth through recognised work.`
            : `The 10th lord ${p} sits in the ${ord(h)} house, which classical texts read as a career shaped through adaptation, lateral moves or specialised skill.` };
      }
    },
    {
      id: 'BPHS-10.13', title: 'Saturn’s career axis', tags: ['career', 'finance'],
      eval: c => {
        const s = c.byName.Saturn;
        const relevant = s.house === 10 || s.house === 11 || ownsAny(c, 'Saturn', [10, 11]);
        if (!relevant) return null;
        return { strength: 1.15,
          fact: `Saturn in ${ord(s.house)} house (${s.signName}), lord of houses ${c.houses.filter(h => h.lord === 'Saturn').map(h => h.house).join(', ')}.`,
          statement: 'Saturn touches the 10th/11th axis: classical interpretation favours slow-building, durable achievement over sudden jumps, with rewards arriving after sustained effort.' };
      }
    },
    {
      id: 'BPHS-6.35', title: 'Raja Yoga (9th–10th link)', tags: ['career', 'finance'],
      eval: c => {
        const n = houseOf(c, houseLord(c, 9)), d = houseOf(c, houseLord(c, 10));
        const raja = (n === 10 && d === 9) || (n === 9 && d === 10) || (n === d && KENDRA.includes(n));
        if (!raja) return null;
        return { strength: 1.4,
          fact: `9th lord in ${ord(n)}, 10th lord in ${ord(d)} house.`,
          statement: 'A 9th–10th house exchange or conjunction forms a classical Raja Yoga: vocation and fortune reinforce each other when you act with consistency.' };
      }
    },
    {
      id: 'BPHS-10.8', title: 'Sun in the 10th / solar career lord', tags: ['career'],
      eval: c => {
        const s = c.byName.Sun;
        if (s.house !== 10 && houseLord(c, 10) !== 'Sun') return null;
        return { strength: 1.15, fact: `Sun in ${ord(s.house)} house; 10th lord is ${houseLord(c, 10)}.`,
          statement: 'The Sun’s link to the 10th house is read classically as visibility, leadership and recognition earned through responsible action.' };
      }
    },
    {
      id: 'BPHS-2.8', title: '2nd–11th wealth channel', tags: ['finance', 'career'],
      eval: c => {
        const h2 = houseOf(c, houseLord(c, 2)), h11 = houseOf(c, houseLord(c, 11));
        const good = h2 === 11 || h11 === 2 || KENDRA.includes(h2) || KENDRA.includes(h11);
        return { strength: good ? 1.45 : 0.7, favourable: good,
          fact: `2nd lord in ${ord(h2)}, 11th lord in ${ord(h11)} house.`,
          statement: good
            ? 'A strong 2nd–11th connection is the classical signature of income that compounds through recurring work and networks rather than one-off gains.'
            : 'The 2nd and 11th lords are not in a direct strength-giving configuration; budgeting and diversified income streams carry more weight than speculation.' };
      }
    },
    {
      id: 'BPHS-6.14', title: 'Moon in kendra with benefic', tags: ['wellbeing'],
      eval: c => {
        const m = c.byName.Moon;
        if (!KENDRA.includes(m.house)) return null;
        const benefics = ['Venus', 'Jupiter', 'Mercury'].filter(p => c.byName[p].house === m.house);
        return { strength: benefics.length ? 1.35 : 0.85,
          fact: `Moon in ${ord(m.house)} house (${m.signName})${benefics.length ? ' with ' + benefics.join(', ') : ''}.`,
          statement: benefics.length
            ? 'An angular Moon with a natural benefic is read as emotional steadiness and a supportive home environment.'
            : 'An angular Moon gives emotional life a central role; classical texts advise protecting sleep and boundaries when the Moon’s dasha is active.' };
      }
    },
    {
      id: 'BPHS-6.13', title: 'Moon’s dignity', tags: ['wellbeing', 'general'],
      eval: c => {
        const m = c.byName.Moon;
        const good = m.dignity === 'Own sign' || m.dignity === 'Exalted';
        if (!good && m.dignity !== 'Debilitated') return null;
        return { strength: good ? 1.2 : 0.55, caution: !good,
          fact: `Moon in ${m.signName} (${m.dignity}, ${m.formattedDegree}).`,
          statement: good
            ? `The Moon is ${m.dignity.toLowerCase()} in ${m.signName}; classical texts read this as a resilient, self-regulating mind.`
            : `The Moon is debilitated in ${m.signName}; classical texts describe heightened sensitivity — treat this as a reason for gentler routines, never as a flaw.` };
      }
    },
    {
      id: 'BPHS-4.12', title: '4th-house home axis', tags: ['home'],
      eval: c => {
        const p = houseLord(c, 4), h = houseOf(c, p);
        const good = [4, 9, 11, 1].includes(h) || c.byName.Moon.house === 4;
        return { strength: good ? 1.3 : 0.65, favourable: good,
          fact: `4th lord ${p} in ${ord(h)} house; Moon in ${ord(c.byName.Moon.house)}.`,
          statement: good
            ? `The 4th lord ${p} in the ${ord(h)} house supports a stable domestic base and a practical path to property or rootedness.`
            : `The 4th lord ${p} in the ${ord(h)} house suggests home and family matters evolve through change; take a long view on property decisions.` };
      }
    },
    {
      id: 'BPHS-6.11', title: '6th lord in the 6th', tags: ['wellbeing', 'career'],
      eval: c => {
        if (houseOf(c, houseLord(c, 6)) !== 6) return null;
        return { strength: 1.15, fact: `6th lord ${houseLord(c, 6)} occupies the 6th house.`,
          statement: 'The 6th lord in its own house is classically read as resilience: obstacles are met directly and tend to strengthen rather than define you.' };
      }
    },
    {
      id: 'BPHS-6.16', title: 'Moon–Saturn contact', tags: ['wellbeing'],
      eval: c => {
        const m = c.byName.Moon, s = c.byName.Saturn;
        if (m.house !== s.house) return null;
        return { strength: 0.9, caution: true,
          fact: `Moon and Saturn both in ${ord(m.house)} house (${m.signName}).`,
          statement: 'Moon with Saturn is classically read as a mind that matures early and carries responsibility well; it also asks for deliberate rest, since sustained seriousness without recovery is the recognised risk — not a curse.' };
      }
    },
    {
      id: 'BPHS-4.10', title: '12th-house emphasis', tags: ['wellbeing', 'home'],
      eval: c => {
        const occ = c.houses[11].planets;
        if (!occ.length) return null;
        return { strength: occ.length >= 2 ? 1.1 : 0.85,
          fact: `12th house (${c.houses[11].signName}) holds ${occ.join(', ')}.`,
          statement: 'A populated 12th house is traditionally linked to reflection, foreign or quiet settings and the value of solitude; schedule recharge time rather than treating withdrawal as a problem.' };
      }
    },
    {
      id: 'BPHS-11.9', title: 'Rahu in the 11th', tags: ['career', 'finance'],
      eval: c => {
        if (c.byName.Rahu.house !== 11) return null;
        return { strength: 1.0, fact: `Rahu in 11th house (${c.byName.Rahu.signName}).`,
          statement: 'Rahu in the 11th is traditionally associated with unconventional networks, distant or cross-border links, and non-linear career paths.' };
      }
    },
    {
      id: 'BPHS-3.3', title: '3rd–9th–12th movement axis', tags: ['travel'],
      eval: c => {
        const l3 = houseLord(c, 3), l9 = houseLord(c, 9), h3 = houseOf(c, l3), h9 = houseOf(c, l9);
        const good = KENDRA.includes(h3) || TRIKONA.includes(h3) || KENDRA.includes(h9) || TRIKONA.includes(h9);
        const away = [3, 9, 12].filter(h => c.houses[h - 1].planets.length).length;
        return { strength: good ? 1.25 : 0.8, favourable: good,
          fact: `3rd lord ${l3} in ${ord(h3)} house; 9th lord ${l9} in ${ord(h9)} house; ${away} of the 3rd/9th/12th houses occupied.`,
          statement: good
            ? `The lords of the 3rd (short journeys, effort) and 9th (long journeys, higher purpose) occupy angular or trinal houses, which classical texts read as movement that can be planned rather than forced by circumstance.`
            : `The 3rd and 9th lords sit in less settled placements; classical texts treat travel and relocation as deliberate choices with preparation rather than an automatic event.` };
      }
    },
    {
      id: 'BPHS-12.2', title: '12th house and living away', tags: ['travel', 'wellbeing', 'home'],
      eval: c => {
        const occ = c.houses[11].planets;
        const l12 = houseLord(c, 12), h12 = houseOf(c, l12);
        if (!occ.length && !KENDRA.includes(h12)) return null;
        return { strength: 0.95, fact: `12th lord ${l12} in ${ord(h12)} house; 12th house holds ${occ.length ? occ.join(', ') : 'no graha'}.`,
          statement: 'The 12th house is the classical house of distant places, living away from home and quiet retreat. It describes a setting, not a guaranteed move or a lucky direction.' };
      }
    },
    {
      id: 'BPHS-5.1', title: '5th house: buddhi, learning and children', tags: ['education', 'children'],
      eval: c => {
        const l5 = houseLord(c, 5), h5 = houseOf(c, l5);
        const good = KENDRA.includes(h5) || TRIKONA.includes(h5) || [5, 11].includes(h5);
        const mer = c.byName.Mercury, jup = c.byName.Jupiter;
        return { strength: good ? 1.3 : 0.75, favourable: good,
          fact: `5th lord ${l5} in ${ord(h5)} house; Mercury in ${ord(mer.house)}, Jupiter in ${ord(jup.house)}.`,
          statement: good
            ? `The 5th lord sits in a stable or trinal house, which classical texts connect with disciplined study, clear thinking and a supportive line to children.`
            : `The 5th lord sits in a challenging house; classical readings treat learning and family as areas that reward steady, deliberate effort rather than a fixed timetable.` };
      }
    },
    {
      id: 'BPHS-6.28', title: 'Mercury–Jupiter learning link', tags: ['education'],
      eval: c => {
        const m = c.byName.Mercury.house, j = c.byName.Jupiter.house;
        const link = m === j || E.mod(m - j, 12) === 6 || E.mod(j - m, 12) === 6 || E.mod(m - j, 12) === 3 || E.mod(j - m, 12) === 3;
        if (!link) return null;
        return { strength: 1.15, fact: `Mercury in ${ord(m)} house, Jupiter in ${ord(j)} house (kendra/trinal link).`,
          statement: 'Mercury (learning and analysis) and Jupiter (judgement and higher study) share a classical angular or trinal link, a marker for sustained intellectual work.' };
      }
    },
    {
      id: 'BPHS-5.2', title: 'Mahadasha lord vs. topic house', tags: ['career', 'marriage', 'finance', 'home', 'wellbeing', 'travel', 'education', 'children', 'general'],
      eval: (c, topic, dasha) => {
        if (!dasha) return null;
        const houses = TOPICS[topic] ? TOPICS[topic].houses : [1];
        const lord = dasha.maha;
        const h = houseOf(c, lord);
        const owns = ownsAny(c, lord, houses);
        const sits = houses.includes(h) || KENDRA.includes(h);
        if (!owns && !sits) return null;
        return { strength: 1.25,
          fact: `${lord} mahadasha; ${lord} in ${ord(h)} house and ${owns ? 'owns ' + houses.filter(x => houseLord(c, x) === lord).join('/') : 'influences a kendra'}.`,
          statement: `The ${lord} mahadasha in this period directly touches the houses for ${TOPICS[topic] ? TOPICS[topic].label.toLowerCase() : 'life direction'}, so classical timing treats it as an active window for that area.` };
      }
    },
    {
      id: 'BPHS-5.4', title: 'Antardasha lord vs. topic house', tags: ['career', 'marriage', 'finance', 'home', 'wellbeing', 'travel', 'education', 'children', 'general'],
      eval: (c, topic, dasha) => {
        if (!dasha) return null;
        const houses = TOPICS[topic] ? TOPICS[topic].houses : [1];
        const lord = dasha.antara;
        const h = houseOf(c, lord);
        if (!houses.includes(h) && !ownsAny(c, lord, houses)) return null;
        return { strength: 0.9,
          fact: `${lord} antardasha; ${lord} in ${ord(h)} house.`,
          statement: `The ${lord} sub-period adds a secondary focus on ${TOPICS[topic] ? TOPICS[topic].label.toLowerCase() : 'your chosen question'} within the broader dasha.` };
      }
    },

    /* ---- generic area rules -------------------------------------------------
     * The five original areas above have dedicated classical rules. These four
     * read the same chapter-6 house-lord logic for *any* area the reader asks
     * about, so a free-text question ("visa", "baby", "court case") still gets a
     * cited, chart-derived answer rather than a shrug. They are deliberately
     * conservative: an occupancy is named, never scored as a fixed fate. */

    {
      id: 'BPHS-6.17', title: 'Area lord in kendra/trikona', tags: ['general'],
      eval: (c, topic) => {
        const t = TOPICS[topic];
        if (!t || !t.primary) return null;
        const lord = houseLord(c, t.primary);
        if (!(inKendra(c, lord) || inTrikona(c, lord))) return null;
        const pl = c.byName[lord];
        return {
          strength: (inKendra(c, lord) ? 1.35 : 1.15) * dignityScore(pl),
          fact: `${ord(t.primary)} house lord ${lord} is in ${ord(pl.house)} house (${pl.signName}, ${pl.formattedDegree}).`,
          statement: `The lord of the ${ord(t.primary)} house — the classical house for ${t.label.toLowerCase()} — occupies the ${ord(pl.house)} house, an angular or trinal position that texts read as this area being actively shaped rather than left to drift.`
        };
      }
    },
    {
      id: 'BPHS-6.18', title: 'Benefic in an area house', tags: ['general'],
      eval: (c, topic) => {
        const t = TOPICS[topic];
        if (!t) return null;
        const benefics = ['Jupiter', 'Venus', 'Mercury', 'Moon'].filter(p => t.houses.includes(houseOf(c, p)));
        if (!benefics.length) return null;
        const p = benefics.slice().sort((a, b) => dignityScore(c.byName[b]) - dignityScore(c.byName[a]))[0];
        const pl = c.byName[p];
        return {
          strength: 1.2 * dignityScore(pl),
          fact: `Benefic ${p} is in ${ord(pl.house)} house (${pl.signName}), among the houses classically tied to ${t.label.toLowerCase()}.`,
          statement: `A natural benefic occupies one of the houses classically tied to ${t.label.toLowerCase()}, which texts read as that area having support and room to grow.`
        };
      }
    },
    {
      id: 'BPHS-6.19', title: 'Malefic pressure on an area house', tags: ['general'],
      eval: (c, topic) => {
        const t = TOPICS[topic];
        if (!t) return null;
        const malefics = ['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun'].filter(p => t.houses.includes(houseOf(c, p)));
        if (!malefics.length) return null;
        const p = malefics[0];
        const pl = c.byName[p];
        return {
          strength: 0.7, caution: true,
          fact: `${p} is in ${ord(pl.house)} house (${pl.signName}), among the houses classically tied to ${t.label.toLowerCase()}.`,
          statement: `A natural malefic occupies one of the houses tied to ${t.label.toLowerCase()}; classical readings treat that as friction to work with deliberately, not as a fixed outcome.`
        };
      }
    },
    {
      id: 'BPHS-6.20', title: 'Area lord keeps its own house in view', tags: ['general'],
      eval: (c, topic) => {
        const t = TOPICS[topic];
        if (!t || !t.primary) return null;
        const lord = houseLord(c, t.primary);
        const h = houseOf(c, lord);
        const occupies = h === t.primary;
        const aspects = E.mod(h - t.primary, 12) === 6;
        if (!occupies && !aspects) return null;
        return {
          strength: occupies ? 1.3 : 1.0,
          fact: `${ord(t.primary)} house lord ${lord} is in ${ord(h)} house${occupies ? ' with its own house' : ', casting its 7th aspect on it'}.`,
          statement: `The lord of the ${ord(t.primary)} house keeps its attention on that house${occupies ? ' by occupying it' : ' by aspecting it'}, a classical sign that ${t.label.toLowerCase()} stays in focus rather than being neglected.`
        };
      }
    }
  ];

  function shortHash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  }

  function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }

  /** 1 -> "1st", 2 -> "2nd", 11 -> "11th" */
  function ord(n) {
    const v = Number(n);
    const s = ['th', 'st', 'nd', 'rd'];
    const k = v % 100;
    return v + (s[(k - 20) % 10] || s[k] || s[0]);
  }

  /** Falsifiable windows are capped at this length so a claim can actually be checked. */
  const MAX_WINDOW = 3 * MS_YEAR;

  /**
   * Pick the dasha window that carries the topic.
   * Preference order: the running antardasha, then the running mahadasha,
   * then the next antardasha (within 30 years) whose lord touches a topic house.
   */
  function windowFor(chart, houses, nowMs) {
    const horizon = nowMs + 30 * MS_YEAR;
    const current = E.dashaAt(chart.dasha, nowMs);
    const clip = end => iso(Math.min(end, nowMs + MAX_WINDOW));
    if (!current) {
      return { start: iso(nowMs), end: clip(nowMs + MAX_WINDOW), dasha: 'No computed dasha', active: false };
    }
    const touches = lord => !!chart.byName[lord] && (houses.includes(chart.byName[lord].house)
      || houses.some(h => chart.houses[E.mod(h - 1, 12)].lord === lord));

    if (current.antara && (touches(current.antara) || current.antaraEnd - nowMs <= MAX_WINDOW)) {
      return { start: iso(nowMs), end: clip(current.antaraEnd), dasha: `${current.maha}–${current.antara}`, active: true };
    }
    if (touches(current.maha) && current.mahaEnd > nowMs) {
      return { start: iso(nowMs), end: clip(current.mahaEnd), dasha: `${current.maha}–${current.antara}`, active: true };
    }

    for (const m of chart.dasha.major) {
      if (m.end <= nowMs) continue;
      for (const ad of m.antardashas) {
        if (ad.end <= nowMs || ad.start > horizon) continue;
        if (touches(ad.lord)) {
          return { start: iso(Math.max(ad.start, nowMs)), end: clip(ad.end), dasha: `${m.lord}–${ad.lord}`, active: ad.start <= nowMs };
        }
      }
    }
    const d = E.dashaAt(chart.dasha, nowMs);
    return { start: iso(nowMs), end: clip(d.mahaEnd || nowMs + 12 * MS_YEAR), dasha: `${d.maha}–${d.antara}`, active: true };
  }

  function findWindow(chart, topic, nowMs) {
    return windowFor(chart, TOPICS[topic] ? TOPICS[topic].houses : [1], nowMs);
  }

  /**
   * Produce a complete, evidence-backed reading.
   * @param {object} chart  result of Ephemeris.buildChart
   * @param {string} topic  key of TOPICS
   * @param {string} question free-text (used only to label the ledger entry; never alters the deterministic chart rules)
   * @param {number} nowMs  reference instant for dasha/window (passed in by caller)
   * @param {object} opts   optional { questionPlan, datedEvidence } from js/question.js
   */
  function interpret(chart, topic, question, nowMs, opts) {
    const o = opts || {};
    const key = TOPICS[topic] ? topic : 'career';
    const at = typeof nowMs === 'number' ? nowMs : Date.now();
    const dasha = E.dashaAt(chart.dasha, at);
    // A dated question is read at the start of the window the reader asked
    // about, so the dasha rules describe that period rather than "now".
    const rulesDasha = o.questionPlan && o.questionPlan.window
      ? (E.dashaAt(chart.dasha, o.questionPlan.window.startMs) || dasha)
      : dasha;
    const matches = [];
    for (const rule of RULES) {
      if (!rule.tags.includes(key) && !rule.tags.includes('general')) continue;
      const res = rule.eval(chart, key, rulesDasha);
      if (res) matches.push({ id: rule.id, title: rule.title, ...res });
    }
    matches.sort((a, b) => b.strength - a.strength || a.id.localeCompare(b.id));
    const chosen = matches.slice(0, 4);
    const positive = chosen.filter(m => !m.caution && m.favourable !== false).length;
    const orientation = positive >= 3 ? 'Supportive' : positive >= 1 ? 'Mixed — effort matters' : 'A period to consolidate';
    const strengthSum = chosen.reduce((s, m) => s + m.strength, 0);
    const confidence = strengthSum >= 4.5 ? 'Moderate' : strengthSum >= 3 ? 'Low–moderate' : 'Low';
    let window = findWindow(chart, key, at);
    if (o.questionPlan && o.questionPlan.window) {
      const w = o.questionPlan.window;
      // Name the dasha that actually governs the asked window, not whichever
      // window the topic heuristic would have picked for "now".
      const atStart = E.dashaAt(chart.dasha, w.startMs);
      window = Object.assign({}, window, {
        start: w.start, end: w.end,
        dasha: atStart ? `${atStart.maha}–${atStart.antara}` : window.dasha,
        active: w.startMs <= at && at <= w.endMs
      });
    }

    const claims = chosen.map((m, i) => ({
      id: `${key}-${m.id}-${i}`,
      topic: key,
      statement: m.statement,
      confidence: m.strength >= 1.3 ? 'Moderate' : 'Low–moderate',
      evidence: [{ ruleId: m.id, title: m.title, fact: m.fact }],
      window: { start: window.start, end: window.end },
      falsifiable: dasha
        ? `Classical context for ${window.start} → ${window.end} (${window.dasha} dasha). A specific outcome becomes checkable only when you define an observable action and evidence in a reading plan.`
        : 'No dasha-based prediction is made for this instant; only the chart placements are shown.',
      createdAt: new Date(at).toISOString(),
      status: 'pending',
      resolutionNote: ''
    }));

    // Add one explicit, trackable dasha-window claim when a period exists.
    // For a dated question the window is the reader's own period, not "the next
    // one" — the wording must not invent a sequence the reader did not ask for.
    const askedWindow = !!(o.questionPlan && o.questionPlan.window);
    if (dasha) claims.push({
      id: `${key}-window-${window.dasha.replace(/\W/g, '')}`,
      topic: key,
      statement: askedWindow
        ? `The ${window.dasha} dasha covers part or all of the period you asked about (${window.start} to ${window.end}), and classical timing treats this dasha as relevant to ${TOPICS[key].label.toLowerCase()}. Write down one concrete, observable goal for this period so the reading becomes checkable.`
        : `The ${window.dasha} dasha window (${window.start} to ${window.end}) ${window.active ? 'is running now and' : 'is the next one that'} classically emphasises ${TOPICS[key].label.toLowerCase()}. Write down one concrete, observable goal for this period so the reading becomes checkable.`,
      confidence: 'Low–moderate',
      evidence: [{ ruleId: 'BPHS-5.2', title: 'Dasha timing', fact: askedWindow
        ? `Dasha at the start of the asked window: maha ${rulesDasha.maha}, antara ${rulesDasha.antara}. The period asked about is ${window.start} → ${window.end}.`
        : `Current maha: ${dasha.maha}, antara: ${dasha.antara}; ${window.active ? 'relevant window now' : 'next relevant window'} ${window.start} → ${window.end}.` }],
      window: { start: window.start, end: window.end },
      falsifiable: `The ${window.start} → ${window.end} dasha window is classical context, not proof. Define your own observable outcome in a reading plan to review it separately.`,
      createdAt: new Date(at).toISOString(),
      status: 'pending',
      resolutionNote: ''
    });

    // Dated evidence: computed dasha transitions and slow-graha transits for
    // the exact window the person asked about. Each carries its own citation.
    for (const ev of (o.datedEvidence || [])) {
      claims.push({
        id: `${key}-dated-${ev.ruleId}-${claims.length}`,
        topic: key,
        statement: ev.statement,
        confidence: 'Low–moderate',
        evidence: [{ ruleId: ev.ruleId, title: ev.title, fact: ev.fact }],
        window: { start: window.start, end: window.end },
        falsifiable: `Between ${window.start} and ${window.end}, check the stated ${ev.title.toLowerCase()} against the sky and your own recorded outcome.`,
        createdAt: new Date(at).toISOString(),
        status: 'pending',
        resolutionNote: ''
      });
    }

    const core = {
      topic: key, orientation, confidence,
      claims: claims.map(c => [c.statement, c.evidence[0].fact, c.window])
    };
    // Only a dated window changes the output, so an undated question keeps
    // byte-identical output to a plain interpret() call. Do not add a null
    // planHash property in that case: JSON hashing would otherwise differ.
    if (o.questionPlan && o.questionPlan.window) core.planHash = o.questionPlan.hash;
    const result = {
      topic: key,
      topicLabel: TOPICS[key].label,
      question: (question || TOPICS[key].question).trim(),
      questionPlan: o.questionPlan || null,
      dated: (o.datedEvidence || []).length > 0,
      orientation,
      confidence,
      dasha: dasha,
      window,
      claims,
      summary: `Based on ${chosen.length} chart rule${chosen.length === 1 ? '' : 's'} (${chosen.map(c => c.id).join(', ')}), the classical indicators read as "${orientation}". Confidence is ${confidence.toLowerCase()} — astrology is interpretive, not predictive certainty. No remedies are recommended or sold.`
        + (o.questionPlan && o.questionPlan.window ? ` The dated measurements below describe ${o.questionPlan.window.label} (${window.start} → ${window.end}).` : ''),
      determinismHash: shortHash(JSON.stringify(core))
    };
    return result;
  }

  /* Graha names across all six interface languages, for the Reading Audit's
   * chart cross-check. A pasted reading may name a planet in any of the
   * app's languages; the audit has to find it and show what the chart really
   * says. English aliases are lowercase and matched on word boundaries; the
   * other scripts have no ASCII word boundaries and are matched as substrings,
   * with weekday names stripped first so a graha whose name merely extends a
   * weekday (गुरु before गुरुवार, शुक्र before शुक्रवार) is not read as a
   * planet when the text only names the day. */
  const GRAHA_ALIASES = {
    Sun:    ['sun', 'सूर्य', 'ସୂର୍ଯ୍ୟ', 'சூரியன்', 'సూర్యుడు', 'সূর্য'],
    Moon:  ['moon', 'चंद्र', 'ଚନ୍ଦ୍ର', 'சந்திரன்', 'చంద్రుడు', 'চন্দ্র'],
    Mars:   ['mars', 'मंगल', 'ମଙ୍ଗଳ', 'செவ்வாய்', 'అంగారకుడు', 'মঙ্গল'],
    Mercury:['mercury', 'बुध', 'ବୁଧ', 'புதன்', 'బుధుడు', 'বুধ'],
    Jupiter:['jupiter', 'गुरु', 'ଗୁରୁ', 'குரு', 'గురువు', 'বৃহস্পতি'],
    Venus:  ['venus', 'शुक्र', 'ଶୁକ୍ର', 'சுக்கிரன்', 'శుక్రుడు', 'শুক্র'],
    Saturn: ['saturn', 'शनि', 'ଶନି', 'சனி', 'శని', 'শনি'],
    Rahu:   ['rahu', 'राहु', 'ରାହୁ', 'ராகு', 'రాహువు', 'রাহু'],
    Ketu:   ['ketu', 'केतु', 'କେତୁ', 'கேது', 'కేతువు', 'কেতু']
  };
  /* Weekday names in all six scripts. Only the ones that are a strict
   * extension of a graha name get stripped before the scan; a weekday that is
   * exactly a graha name in Tamil (செவ்வாய் = Mars = Tuesday) is left alone
   * because there the word genuinely names the planet in a reading. */
  const WEEKDAY_NAMES = [
    'रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार',
    'ରବିବାର', 'ସୋମବାର', 'ମଙ୍ଗଳବାର', 'ବୁଧବାର', 'ଗୁରୁବାର', 'ଶୁକ୍ରବାର', 'ଶନିବାର',
    'ஞாயிறு', 'திங்கள்', 'வியாழன்', 'வெள்ளி',
    'ஆదివారం', 'సోమవారం', 'మంగళవారం', 'బుధవారం', 'గురువారం', 'శుక్రవారం', 'శనివారం',
    'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'
  ];
  function weekdaysToStrip() {
    return WEEKDAY_NAMES
      .filter(w => Object.values(GRAHA_ALIASES).some(aliases =>
        aliases.some(a => w.length > a.length && w.slice(0, a.length) === a)))
      .sort((a, b) => b.length - a.length);
  }

  /** Reading Audit: inspect a pasted reading against the user's chart + manipulation heuristics. */
  function auditReading(text, chart) {
    const input = (text || '').toLowerCase();
    const flags = [];
    const categories = [
      { id: 'fear', label: 'Fear framing', weight: 6, words: ['curse', 'kaal sarp', 'manglik', 'doom', 'suffer', 'danger', 'bad luck', 'unfortunate', 'obstacle after obstacle', 'will fail', 'destined to'] },
      { id: 'upsell', label: 'Remedy / spend pressure', weight: 8, words: ['remedy', 'puja', 'gemstone', 'rudraksha', 'donate', 'purchase', 'package', 'recharge', 'top-up', 'wallet', 'per minute', '₹', 'rs.', 'rupees', 'free chat', 'offer'] },
      { id: 'certainty', label: 'Unsupported certainty', weight: 5, words: ['definitely', 'guaranteed', '100%', 'surely', 'certain', 'will surely', 'no doubt'] },
      { id: 'urgency', label: 'Urgency pressure', weight: 5, words: ['act now', 'last chance', 'only today', 'limited time', 'hurry', 'too late', 'expires', 'before it is too late', 'before it\'s too late'] },
      { id: 'karma-blame', label: 'Karmic blame / unfalsifiable past', weight: 5, words: ['past life', 'past lives', 'karmic debt', 'your sins', 'bad karma', 'paap', 'because of your past', 'ancestors are angry', 'pitru dosha'] },
      { id: 'vague', label: 'Unfalsifiable / vague', weight: 2, words: ['sometime', 'soon', 'somehow', 'likely', 'maybe', 'various possibilities', 'in due course'] }
    ];
    for (const cat of categories) {
      const hits = cat.words.filter(w => input.includes(w));
      if (hits.length) flags.push({ id: cat.id, label: cat.label, weight: cat.weight, hits });
    }
    // Strip weekday names that merely extend a graha name, then cross-check
    // every graha the reading names — in any of the six languages — against
    // the actual chart placements.
    let scanText = input;
    for (const w of weekdaysToStrip()) scanText = scanText.split(w).join(' ');
    const references = [];
    for (const g of E.GRAHAS) {
      const hit = GRAHA_ALIASES[g].some(a =>
        /^[a-z]+$/.test(a) ? new RegExp('\\b' + a + '\\b').test(scanText) : scanText.includes(a));
      if (hit) {
        const p = chart.byName[g];
        references.push(`${g}: ${p.signName} ${p.formattedDegree}, ${ord(p.house)} house${p.retrograde ? ', retrograde' : ''} · ${p.nakshatra.name}`);
      }
    }
    const score = Math.max(0, 100 - flags.reduce((s, f) => s + f.weight * Math.min(3, f.hits.length), 0));
    const verdict = score >= 85 ? 'Transparent & grounded' : score >= 60 ? 'Mixed — check the claims' : 'High manipulation risk';
    const core = { f: flags.map(x => [x.id, x.hits]), r: references, s: score };
    return {
      score, verdict, flags, references,
      determinismHash: shortHash(JSON.stringify(core)),
      birthTimeNote: `Chart computed with ${chart.profile.birthTimeCertainty || 'exact'} birth-time confidence. A small birth-time error can change the Lagna; every Satya answer states this explicitly.`,
      promise: 'Satya never sells remedies, never runs a per-minute meter, and never claims guaranteed outcomes.'
    };
  }

  return { TOPICS, RULES, interpret, windowFor, auditReading, shortHash, GRAHA_ALIASES, WEEKDAY_NAMES };
});
