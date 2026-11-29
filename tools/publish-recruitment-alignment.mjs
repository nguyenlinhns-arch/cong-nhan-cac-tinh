import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('tuyen-tho-mo');
const stylesheet = '/recruitment-alignment.css?v=1';
const tag = `<link rel="stylesheet" href="${stylesheet}">`;
const independent = /^(?:nhap-hoc|diaban|kenlop9|congtyai|zalo)(?:\/|$)/u;
const pageMarker = /class="[^"]*\b(?:home-funnel|job-hero|local-hero|verification-page__hero|network-hero|contact-authority__hero|payroll-hero|ads-landing|article-hero|tkv-video-hero|fanpage-page-hero)\b/u;
const retired = /<body\s[^>]*data-retired/u;
const check = process.argv.includes('--check');
let pages = 0;
let rewritten = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    const file = path.join(dir,entry.name);
    const rel = path.relative(root,file).split(path.sep).join('/');
    if (independent.test(rel)) continue;
    if (entry.isDirectory()) { walk(file); continue; }
    if (!entry.isFile() || entry.name !== 'index.html') continue;
    const html = fs.readFileSync(file, 'utf8');
    if (!pageMarker.test(html) || retired.test(html) || !/<\/head>/iu.test(html)) continue;
    pages++;
    const existing = /[ \t]*<link\s+rel="stylesheet"\s+href="\/recruitment-alignment\.css\?v=\d+"\s*>\r?\n?/gu;
    const next = html.replace(existing, '').replace(/\s*<\/head>/iu, `\n  ${tag}\n</head>`);
    if (html !== next) {
      rewritten++;
      if (!check) fs.writeFileSync(file, next);
    }
    if (rel === 'index.html') assert.ok(Buffer.byteLength(next) <= 90000, 'Homepage delivery budget');
  }
}
assert.ok(fs.statSync(path.join(root, 'recruitment-alignment.css')).size <= 9000, 'Alignment stylesheet budget');
walk(root);
assert.ok(pages > 10,'Expected multiple public recruitment routes');
if (check) assert.equal(rewritten,0,'Alignment link needs one idempotent publication pass');
console.log(JSON.stringify({pages,rewritten,stylesheet}));
