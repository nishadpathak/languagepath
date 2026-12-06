'use strict';
const links = require('./contextual-affiliate-links.json');
// Default empty. Add only a route-specific tracking URL approved for
// LanguagePath. Keep the exact issued URL; never append an invented marker.
const placements = {
  '/travel/spain/madrid': {
    id: 'madrid_airport', partner: 'welcome_pickups',
    hosts: ['www.welcomepickups.com', 'welcomepickups.com'],
    title: 'From Madrid airport to your accommodation',
    note: 'If you prebook, check which terminal and meeting point the driver uses, and whether your group and bags fit.',
    cta: 'Check Madrid airport transfers with Welcome Pickups',
  },
  '/travel/spain/barcelona': {
    id: 'barcelona_rail', partner: 'omio', hosts: ['www.omio.com', 'omio.com'],
    title: 'Practise before a train trip',
    note: 'Before booking a train for Madrid, check the departure station, the ticket conditions and whether you can change your booking.',
    cta: 'Compare Barcelona–Madrid trains on Omio',
  },
  '/travel/portugal/lisbon': {
    id: 'lisbon_rail', partner: 'omio', hosts: ['www.omio.com', 'omio.com'],
    title: 'Practise before a train trip',
    note: 'For a trip to Porto, check which Lisbon station your train leaves from and whether the ticket includes a seat reservation.',
    cta: 'Compare Lisbon–Porto trains on Omio',
  },
  '/vietnamese': {
    id: 'vietnam_transport', partner: '12go', hosts: ['12go.asia', 'www.12go.asia', '12go.tpk.ro'],
    title: 'Use your Vietnamese on a real trip',
    note: 'Before you book, confirm the pickup point, luggage rules and arrival terminal. Try your transport phrases first.',
    cta: 'Compare trains and buses in Vietnam on 12Go',
    practice: '/vietnamese/pocket',
  },
};
// Placements map to exact editorial slots rather than showing generic ads on all pages.
const additional = {
  '/spanish': [{
    id: 'spanish_tutor', partner: 'preply', hosts: ['preply.com', 'www.preply.com'],
    path: /^\/en\/(?:online\/spanish-tutors|tutor\/[^/]+)\/?$/i,
    title: 'Practise this dialogue with a tutor',
    note: 'Give the tutor both roles in the dialogue. Ask them to repeat it at a natural pace, vary one answer and explain what sounded unusual. Check the tutor’s accent, rates and cancellation terms before booking.',
    cta: 'Explore Spanish tutors on Preply',
  }, {
    id: 'spanish_live_class', partner: 'lingoda', hosts: ['lingoda.com', 'www.lingoda.com'],
    path: /^\/en\/(?:spanish|p\/spanish)\/?$/i,
    title: 'Prefer a scheduled live class?',
    note: 'Compare the level, lesson format, timetable and renewal terms. This is a separate course option, not part of LanguagePath.',
    cta: 'See Lingoda’s Spanish classes',
  }],
  '/travel/spain/madrid': [{
    id: 'madrid_market_activity', partner: 'viator', hosts: ['viator.com', 'www.viator.com'],
    path: /^\/(?:tours|[a-z]{2}-[A-Z]{2}\/tours)\/Madrid\//,
    title: 'Take the market dialogue into Madrid',
    note: 'Practise the questions first. If you want a guided visit, check the activity’s meeting point, food and accessibility information and the guide’s language. A tour is optional.',
    cta: 'See the Madrid market activity on Viator',
  }],
  '/travel/portugal/lisbon': [{
    id: 'lisbon_hotel', partner: 'expedia', hosts: ['expedia.com', 'www.expedia.com', 'hotels.com', 'www.hotels.com'],
    path: /^\/(?:Lisbon|Lisbon-District)(?:[-\/.]|$)/i,
    title: 'Compare places to stay in Lisbon',
    note: 'Check the property address against the places you plan to visit, then compare the total price, taxes and cancellation terms.',
    cta: 'See the Lisbon hotel option',
  }],
  '/teach-english-abroad.html': [{
    id: 'teach_abroad_tefl', partner: 'ita', hosts: ['internationalteflacademy.com', 'www.internationalteflacademy.com'],
    path: /^\/(?:online-tefl-online-tesol-certification-courses)(?:\/|$)/i,
    title: 'One course provider to compare',
    note: 'Compare the teaching practice, assessment, total cost and refund policy against your shortlist. Ask target employers whether they accept the exact course. Enrollment does not confer work authorization or guarantee a job.',
    cta: 'Review the International TEFL Academy course',
    staticPage: true,
  }],
};
const esc = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
function buildOffers(data = links) {
  const known = new Map([...Object.values(placements), ...Object.values(additional).flat()].map(p => [p.id, p]));
  for (const [id, item] of Object.entries(data)) {
    const p = known.get(id);
    if (!p || !item || item.approvedFor !== 'languagepath.org' || typeof item.url !== 'string') throw Error('Invalid contextual affiliate placement: ' + id);
    let url;
    try { url = new URL(item.url); } catch { throw Error('Invalid contextual affiliate URL: ' + id); }
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash ||
        !p.hosts.includes(url.hostname) || url.pathname === '/' || (p.path && !p.path.test(url.pathname)) ||
        /affiliate.program|\/affiliates?(\/|$)|\/sign[ -]?up(\/|$)/i.test(url.pathname) ||
        /570982|emrldtp\./i.test(item.url)) throw Error('Unverified contextual affiliate destination: ' + id);
  }
  function render(route, id) {
    const p = id ? (Object.hasOwn(additional, route) && additional[route].find(x => x.id === id)) : (Object.hasOwn(placements, route) && placements[route]);
    if (!p || !Object.hasOwn(data, p.id)) return '';
    const practice = p.practice ? '<p><a href="' + p.practice + '">Practise Vietnamese pocket phrases first</a>.</p>' : '';
    // The static editorial page has no PWA consent/analytics runtime. The approved
    // provider link still tracks attribution; no first-party analytics is added there.
    const tracking = p.staticPage ? '' : ' onclick="if(tpConsented())tpClick(\'' + p.partner + '\',\'' + p.id + '\')"';
    return '<aside class="lpg-trip tp-card" aria-labelledby="' + p.id + '"><h2 id="' + p.id + '">' + p.title +
      '</h2><p>' + p.note + '</p>' + practice +
      '<p class="tp-disc">Affiliate link: LanguagePath may earn a commission if you book through it. <a href="/terms.html#affiliates">How this works</a>.</p>' +
      '<p class="lpg-btns"><a class="btn ghost" href="' + esc(data[p.id].url) + '" rel="sponsored noopener nofollow" target="_blank"' +
      tracking + '>' + p.cta + '</a></p></aside>';
  }
  return render;
}
module.exports = { buildOffers, render: buildOffers() };
