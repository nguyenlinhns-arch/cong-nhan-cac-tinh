import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Quyết định 19/2025/QĐ-TTg, Phụ lục II, mục 38, 40, 51.
// Province registries are reviewed by name and type against the published legal annex.
// Do not rename routes with legacy suffixes: existing printed and shared links remain valid.
const registries = JSON.parse(fs.readFileSync(new URL('./official-locality-routes-19-2025.json', import.meta.url), 'utf8'));
const expected = {'quang-ngai': 96, 'nghe-an': 130, 'thanh-hoa': 166};
assert.deepEqual(new Set(Object.keys(registries)), new Set(Object.keys(expected)));
const province = process.argv[2];
assert.ok(Object.hasOwn(expected, province), 'Province must be explicitly listed in the verified registry');
const registry = registries[province];
const entries = Object.entries(registry);
assert.equal(entries.length, expected[province]);
assert.equal(new Set(entries.map(([, item]) => item.code)).size, entries.length);
const root = path.resolve(process.argv[3] || 'tuyen-tho-mo');
const prefix = `/viec-lam-nganh-than/${province}/`;
const folder = path.join(root, prefix.slice(1));
const hubPath = path.join(folder, 'xa-phuong/index.html');
const feedPath = path.join(root, 'localities.json');
const edits = new Map();
const hub = fs.readFileSync(hubPath, 'utf8');
const hubLinks = [...hub.matchAll(/<a href="\.\.\/((?:xã|phường|đặc khu)\/[^/"]+)\/"/gu)];
assert.equal(hubLinks.length, entries.length);
assert.deepEqual(new Set(hubLinks.map(match => match[1])), new Set(Object.keys(registry)));

function decode(value) { return decodeURIComponent(value.replace(/\+/g, ' ')).normalize('NFC'); }

for (const [route, { locality, code }] of entries) {
  assert.match(route, /^(?:xã|phường|đặc khu)\/[a-z0-9-]+$/u);
  assert.match(code, /^\d{5}$/);
  const file = path.join(folder, route, 'index.html');
  const input = fs.readFileSync(file, 'utf8');
  // The visible locality, CTA and Place identifier must agree before and after editing.
  const visible = [...input.matchAll(/(Mã địa bàn hành chính dùng để đối chiếu là )(\d+)\./gu)];
  assert.equal(visible.length, 1, route);
  const previous = visible[0][2];
  let ctaHits = 0, placeHits = 0;
  const output = input
    .replace(/(Mã địa bàn hành chính dùng để đối chiếu là )\d+\./gu, `$1${code}.`)
    .replace(/(locality=([^&"]+)(?:&amp;|&)locality_code=)(\d+)/gu, (_, before, name, from) => {
      assert.equal(decode(name), locality.normalize('NFC'), route);
      assert.equal(from, previous, route);
      ctaHits++;
      return before + code;
    })
    .replace(/("identifier":\s*")(\d+)(")/g, (full, before, from, after) => {
      if (from !== previous) return full;
      placeHits++;
      return before + code + after;
    });
  assert.ok(ctaHits > 0, route);
  assert.equal(placeHits, 1, route);
  if (output !== input) edits.set(file, output);
}

const correctedHub = hub.replace(/(<a href="\.\.\/((?:xã|phường|đặc khu)\/[^/"]+)\/">[^<]*<small>\(mã )\d+(\)<\/small>)/gu,
  (_, before, route, after) => before + registry[route].code + after);
if (correctedHub !== hub) edits.set(hubPath, correctedHub);

const feedInput = fs.readFileSync(feedPath, 'utf8');
const feed = JSON.parse(feedInput);
const feedRoutes = new Set();
for (const entry of feed.localities) {
  if (entry.province_slug !== province) continue;
  const route = decodeURIComponent(new URL(entry.url).pathname).slice(prefix.length, -1);
  const details = registry[route];
  assert.ok(details && !feedRoutes.has(route), route);
  assert.equal(entry.locality.normalize('NFC'), details.locality.normalize('NFC'), route);
  feedRoutes.add(route);
  entry.locality_code = details.code;
  const url = new URL(entry.application_url);
  assert.equal(url.searchParams.get('locality')?.normalize('NFC'), details.locality.normalize('NFC'), route);
  if (url.searchParams.get('locality_code') !== details.code) {
    entry.application_url = /([?&]locality_code=)\d+(?=&|#|$)/.test(entry.application_url)
      ? entry.application_url.replace(/([?&]locality_code=)\d+(?=&|#|$)/, (_, lead) => lead + details.code)
      : entry.application_url.replace(/(#|$)/, (_, end) => '&locality_code=' + details.code + end);
  }
  assert.equal(new URL(entry.application_url).searchParams.get('locality_code'), details.code, route);
}
assert.equal(feedRoutes.size, entries.length);
const feedOutput = JSON.stringify(feed, null, 2) + (feedInput.endsWith('\n') ? '\n' : '');
if (feedOutput !== feedInput) edits.set(feedPath, feedOutput);

for (const [file, data] of edits) fs.writeFileSync(file, data);
console.log(`${province}: ${entries.length} mã chính thức, ${edits.size} tệp đổi; giữ nguyên URL.`);
