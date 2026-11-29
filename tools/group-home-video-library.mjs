import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isHomeV12, skipHomeV12 } from "./home-v12.mjs";

if (isHomeV12()) skipHomeV12("group-home-video-library");
else {

const htmlPath = 'tuyen-tho-mo/index.html';
const readJSON = path => JSON.parse(fs.readFileSync(path, 'utf8'));
const manifest = readJSON('content/home-work-video-playlist.json');
const groupData = readJSON('content/home-video-provinces.json');
const before = fs.readFileSync(htmlPath, 'utf8');
let html = before;
const ids = new Set(manifest.items.map(item => item.id));
assert.equal(ids.size, manifest.items.length);
const rail = html.match(/(<div class="tkv-video__rail" id="tkv-rail"[^>]*>)([\s\S]*?)(<\/div>)/u);
assert.ok(rail, 'Cannot find homepage video cards');
const cards = new Map();
for (const match of rail[2].matchAll(/<a\b[^>]*data-tkv-pick="([^"]+)"[^>]*>[\s\S]*?<\/a>/gu)) {
  if (match[1] === groupData.featuredSeparate) continue;
  cards.set(match[1], match[0].replace(/ data-g="\d+"/u, ''));
}
assert.equal(cards.size, ids.size + 1);
assert.ok(cards.has(groupData.otherFeatured));
const assigned = new Set();
const groups = groupData.groups.map(group => {
  assert.ok(group.ids.length);
  for (const id of group.ids) {
    assert.ok(ids.has(id) && !assigned.has(id), `Invalid or duplicate group for ${id}`);
    assigned.add(id);
  }
  return group;
});
groups.push({label:groupData.otherLabel, ids:[...ids].filter(id=>!assigned.has(id)).concat(groupData.otherFeatured)});
const grouped = groups.flatMap((group,i)=>group.ids.map(id =>
  cards.get(id).replace('<a ',`<a data-g="${i}" `)));
assert.ok(grouped.every(Boolean));
html = html.replace(rail[0], `${rail[1]}\n${grouped.join('\n')}\n              ${rail[3]}`);
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;');
const options = groups.map(({label,alias,ids},i)=>
  `<option value="${i}">${escape(label)}${alias ? ' ('+escape(alias)+')' : ''} · ${ids.length}</option>`).join('');
const select = /(<select id="video-province" data-tkv-province><option value="">Tất cả các tỉnh<\/option>)[\s\S]*?(<\/select>)/u;
assert.match(html,select);
html = html.replace(select,(_all,start,end)=>start+options+end);
if (process.argv.includes('--check')) assert.equal(html, before, 'Run node tools/group-home-video-library.mjs to refresh the provincial library.');
else fs.writeFileSync(htmlPath,html);
console.log(JSON.stringify({videoLibrary:grouped.length,provinceGroups:groups.length-1,provinceVideos:assigned.size,otherVideos:groups.at(-1).ids.length}));

}
