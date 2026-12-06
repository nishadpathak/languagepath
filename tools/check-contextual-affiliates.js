'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { buildOffers, render } = require('./contextual-affiliates.js');
const known = {
  madrid_airport: ['/travel/spain/madrid', 'https://www.welcomepickups.com/madrid/airport-transfer/?fixture_only=1&x=2'],
  barcelona_rail: ['/travel/spain/barcelona', 'https://www.omio.com/trains/barcelona/madrid?fixture_only=1'],
  lisbon_rail: ['/travel/portugal/lisbon', 'https://www.omio.com/trains/lisbon/porto?fixture_only=1'],
  vietnam_transport: ['/vietnamese', 'https://12go.tpk.ro/fixture-only'],
};
const approved = url => ({approvedFor:'languagepath.org',url});
const active = buildOffers(Object.fromEntries(Object.entries(known).map(([id,[,url]]) => [id,approved(url)])));
const sitemap = fs.readFileSync('sitemap.xml','utf8');
for (const [id,[route,url]] of Object.entries(known)) {
  assert.ok(sitemap.includes('https://languagepath.org' + route + '</loc>'));
  assert.equal(render(route), '');
  const html = active(route);
  assert.match(html, /rel="sponsored noopener nofollow"/);
  assert.match(html, /onclick="if\(tpConsented\(\)\)tpClick\(/);
  assert.ok(html.includes('/terms.html#affiliates') && html.includes('LanguagePath may earn a commission'));
  assert.ok(html.includes('href="' + url.replaceAll('&','&amp;') + '"'));
  assert.ok(html.includes('aria-labelledby="' + id + '"'));
}
assert.match(active('/vietnamese'), /href="\/vietnamese\/pocket"/);
assert.equal(active('/travel/china/beijing'), '');
assert.equal(active('/travel'), '');
for (const url of ['http://www.omio.com/trains/example','https://www.omio.com/affiliate','https://www.omio.com.evil.example/test','https://www.omio.com:444/test','https://www.omio.com/trains?marker=570982'])
  assert.throws(() => buildOffers({lisbon_rail:approved(url)}),/destination/);
assert.throws(() => buildOffers({lisbon_rail:{approvedFor:'transformerpath.com',url:known.lisbon_rail[1]}}));
console.log('LP affiliate checks passed: 4 placements, default hidden, disclosure, consent guard, brand and destination checks.');
