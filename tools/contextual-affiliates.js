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
const esc = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
function buildOffers(data = links) {
  const known = new Map(Object.values(placements).map(p => [p.id, p]));
  for (const [id, item] of Object.entries(data)) {
    const p = known.get(id);
    if (!p || !item || item.approvedFor !== 'languagepath.org' || typeof item.url !== 'string') throw Error('Invalid contextual affiliate placement: ' + id);
    let url;
    try { url = new URL(item.url); } catch { throw Error('Invalid contextual affiliate URL: ' + id); }
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash ||
        !p.hosts.includes(url.hostname) || url.pathname === '/' ||
        /affiliate.program|\/affiliates?(\/|$)|\/sign[ -]?up(\/|$)/i.test(url.pathname) ||
        /570982|emrldtp\./i.test(item.url)) throw Error('Unverified contextual affiliate destination: ' + id);
  }
  function render(route) {
    const p = Object.hasOwn(placements, route) && placements[route];
    if (!p || !Object.hasOwn(data, p.id)) return '';
    const practice = p.practice ? '<p><a href="' + p.practice + '">Practise Vietnamese pocket phrases first</a>.</p>' : '';
    return '<aside class="lpg-trip tp-card" aria-labelledby="' + p.id + '"><h2 id="' + p.id + '">' + p.title +
      '</h2><p>' + p.note + '</p>' + practice +
      '<p class="tp-disc">Affiliate link: LanguagePath may earn a commission if you book through it. <a href="/terms.html#affiliates">How this works</a>.</p>' +
      '<p class="lpg-btns"><a class="btn ghost" href="' + esc(data[p.id].url) + '" rel="sponsored noopener nofollow" target="_blank" ' +
      'onclick="if(tpConsented())tpClick(\'' + p.partner + '\',\'' + p.id + '\')">' + p.cta + '</a></p></aside>';
  }
  return render;
}
module.exports = { buildOffers, render: buildOffers() };
