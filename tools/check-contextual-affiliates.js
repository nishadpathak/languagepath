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
const extension = {
  spanish_tutor: ['/spanish', 'https://preply.com/en/online/spanish-tutors?fixture_only=1'],
  spanish_live_class: ['/spanish', 'https://www.lingoda.com/en/spanish?fixture_only=1'],
  madrid_market_activity: ['/travel/spain/madrid', 'https://www.viator.com/tours/Madrid/Fixture-Only/d566-TEST'],
  lisbon_hotel: ['/travel/portugal/lisbon', 'https://www.expedia.com/Lisbon.District.Fixture.Hotel-Information'],
  teach_abroad_tefl: ['/teach-english-abroad.html', 'https://www.internationalteflacademy.com/online-TEFL-online-TESOL-certification-courses?fixture_only=1'],
};
const expansion = buildOffers(Object.fromEntries(Object.entries({...known,...extension}).map(([id,[,url]]) => [id,approved(url)])));
for (const [id,[route,url]] of Object.entries(extension)) {
  assert.ok(sitemap.includes('https://languagepath.org' + route + '</loc>'));
  assert.equal(render(route,id), '');
  const html = expansion(route,id);
  assert.ok(html.includes('href="' + url + '"'));
  assert.match(html, /rel="sponsored noopener nofollow"/);
  assert.match(html, /LanguagePath may earn a commission/);
  assert.equal(expansion('/travel/china/beijing',id), '');
  if (id === 'teach_abroad_tefl') assert.doesNotMatch(html,/onclick=/);
  else assert.ok(html.includes('if(tpConsented())tpClick'));
}
assert.match(expansion('/travel/spain/madrid'), /madrid_airport/);
assert.doesNotMatch(expansion('/travel/spain/madrid'), /madrid_market_activity/);
assert.match(expansion('/travel/portugal/lisbon'), /lisbon_rail/);
assert.doesNotMatch(expansion('/travel/portugal/lisbon'), /lisbon_hotel/);
for (const [id,url] of [
 ['spanish_tutor','https://lp.preply.com/affiliate/'],
 ['spanish_live_class','https://www.lingoda.com/en/p/content-creators/'],
 ['madrid_market_activity','https://www.viator.com/tours/London/Other/d737-TEST'],
 ['lisbon_hotel','https://www.expedia.com/Paris.Hotels'],
 ['teach_abroad_tefl','https://www.internationalteflacademy.com/affiliate-program'],
]) assert.throws(() => buildOffers({[id]:approved(url)}),/destination/);
assert.ok(fs.readFileSync('learn-english/index.html','utf8').includes('href="/teach-english-abroad.html"'));
assert.match(fs.readFileSync('teach-english-abroad.html','utf8'),/A training certificate does not give you permission to work/);
console.log('LP affiliate expansion: five distinct editorial slots, default hidden, approved destination, disclosure and route isolation checks passed.');
