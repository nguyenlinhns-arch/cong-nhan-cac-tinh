import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { isHomeV12, skipHomeV12 } from "./home-v12.mjs";

if (isHomeV12()) skipHomeV12("test-home-first-paint");
else {

const root = path.resolve(import.meta.dirname, '..');
const read = name => fs.readFileSync(path.join(root, 'tuyen-tho-mo', name), 'utf8');
const html = read('index.html');
const head = html.split('</head>')[0];
assert.match(html, /class="home-hero-video-link" href="#chon-video"/, 'The hero photo links to the province library even without JavaScript');
assert.doesNotMatch(html, /home-editor-reading|home-article-shortcut/, "Keep the landing page free of the removed reading block");
const app = read('viec-lam/cong-nhan-mo-ham-lo-quang-ninh/index.html');
assert.ok(app.includes('<h2 id="apply-title">Đăng ký học nghề mỏ</h2>'));
assert.ok(app.includes('Điền 4 thông tin trước, sau đó kiểm tra điều kiện. Chưa cần nộp giấy tờ.'));
assert.ok(app.includes('/application-form-view.js?v=1'));

const critical = read('home-critical.css');
const content = read('home-content.css');
const cssLinks = [...head.matchAll(/<link\b[^>]*>/g)].map(match => match[0]);
for (const file of ['home-critical.css', 'home-content.css']) {
  const links = cssLinks.filter(link => link.includes(`/${file}?v=${file === "home-content.css" ? 4 : 3}`));
  assert.equal(links.length, 1, `${file} must be declared once in the head`);
  assert.match(links[0], /rel="stylesheet"/);
  assert.doesNotMatch(links[0], /\bonload=|\bmedia=|\bas="style"/);
}
assert(!head.includes('data-home-content-loader'), 'No JS-dependent layout CSS');
assert(head.indexOf('/home-critical.css') < head.indexOf('/home-content.css'), 'Preserve cascade order');
assert.equal((critical.match(/font-display:optional/g) || []).length, 6, 'No late homepage font swap');
assert.equal((read('fonts.css').match(/font-display:swap/g) || []).length, 6, 'Other pages retain their font policy');
const preloads = cssLinks.filter(link => link.includes('data-home-font-preload'));
assert.equal(preloads.length, 6);
const fontUrls = preloads.map(link => {
  assert.match(link, /rel="preload"/);
  assert.match(link, /as="font"/);
  assert.match(link, /type="font\/woff2"/);
  assert.match(link, /\bcrossorigin(?:\s|>)/);
  const url = link.match(/href="([^"]+)"/)[1];
  assert(critical.includes(`url("${url}")`), `Preload must match a declared face: ${url}`);
  return url;
});
assert.equal(new Set(fontUrls).size, 6);
assert(critical.includes('.home-v6-hero__visual img'), 'Keep reserved hero image geometry');
assert(content.includes('.site-header .header-inner'), 'Full responsive header rules are present');
assert(Buffer.byteLength(critical) <= 18000, 'Keep existing critical CSS budget');

const editorial = read('recruitment-home.css');
assert(html.includes('/recruitment-home.css?v=22'), 'Homepage editorial surface must invalidate older overrides');
assert.match(html, /<div class="home-v6-income">\s*<small>[^<]+<\/small>\s*<p><strong>20–25 triệu\/tháng<\/strong> <span>khi hoàn thành định mức lao động<\/span><\/p>\s*<\/div>/, "Keep the income amount and its qualification visible together");
const homepageOrder = ['thuc-te','nghe-dang-tuyen','bai-viet-thuc-te','tu-van','tu-kiem-tra','thong-tin','kho-noi-dung'].map(id => html.indexOf(`id="${id}"`));
assert(homepageOrder.every((at,index) => at >= 0 && (index === 0 || at > homepageOrder[index-1])), 'Show video before registration; keep the library accessible');
assert.match(html, /<div class="tkv-video" data-tkv-video>/, 'Keep the main playlist visible without opening a disclosure');
assert.match(html, /<section class="home-field" id="hanh-trinh-tu-que"/, 'Keep the video guide easy to reach');
assert.ok(html.indexOf('id="home-kcn-video"') < html.indexOf('id="thuc-te"'), 'Show the comparison before the main video archive');
assert.ok(Buffer.byteLength(read('recruitment-landing.css')) <= 13000, 'Keep the landing layout CSS small');
assert.match(html, /href="#chon-video" data-journey-shortcut="videos"/, 'Homepage offers a direct path to video');
assert.deepEqual([...html.matchAll(/data-home-pin="(\d+)"/g)].map(m=>m[1]), ['1830954464696355','2512643852519964','1015675787556708']);
assert.equal((html.match(/class="home-pin__card"/g)||[]).length, 2, 'Lead with two large video previews');
assert.match(html, /<div class="home-watch-guide__next">\s*<a [^>]*data-home-pin="1015675787556708"/, 'Keep the third Reel as a link below both previews, still in the watch order');
assert.match(read('recruitment-landing.css'), /\.home-pin-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/, 'Featured videos share two equally sized columns where there is room');
assert.match(html, /class="tl-mobile-contact__journey" href="#dang-ky"/, "Mobile CTA reaches the embedded sign-up without JavaScript");
assert.match(html, /href="#dang-ky" data-pin-apply/, "Reel dialog has a visible path to sign-up");
assert.match(html, /href="#chon-video" data-pin-next/, "The last Reel can continue to the video library");
assert.match(html, /<noscript><a [^>]+data-form-fallback>Đăng ký học nghề<\/a><\/noscript>/, 'Only expose the fallback if JavaScript is off');
assert.doesNotMatch(html, /Mở biểu mẫu toàn trang/);
assert.match(html, /id="landing-apply-frame" src="\/viec-lam\/cong-nhan-mo-ham-lo-quang-ninh\/\?nhung=1"/, "The iframe must not scroll the homepage as it loads; the top-level CTA retains its anchor");
assert.match(editorial, /html:root \.home-v6\{background:var\(--d-bg\)!important;color:var\(--d-ink\)!important\}/, 'The dark canvas must back transparent sections');
assert.match(editorial, /\.home-province-reels__intro\{color:var\(--d-sub\)!important\}/, 'Style the late-mounted province story introduction alongside the heading');

// Rebuilding and upgrading a legacy async-loader homepage must be deterministic.
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'home-first-paint-'));
try {
  fs.mkdirSync(path.join(temp, 'tools'));
  fs.mkdirSync(path.join(temp, 'tuyen-tho-mo'));
  for (const name of fs.readdirSync(path.join(root, 'tuyen-tho-mo'))) {
    if (name === 'index.html' || name.endsWith('.css')) {
      fs.copyFileSync(path.join(root, 'tuyen-tho-mo', name), path.join(temp, 'tuyen-tho-mo', name));
    }
  }
  for (const name of ['build-worker-first-home.mjs', 'build-home-css.mjs']) {
    fs.copyFileSync(path.join(root, 'tools', name), path.join(temp, 'tools', name));
  }
  const file = path.join(temp, 'tuyen-tho-mo/index.html');
  const legacy = html.replace(/\s*<link\b[^>]+data-home-font-preload[^>]*>/g, '')
    .replace('/home-critical.css?v=3', '/home-critical.css?v=2')
    .replace('<link rel="stylesheet" href="/home-content.css?v=4">', '<script data-home-content-loader>(()=>{const link=document.createElement("link");link.rel="stylesheet";link.href="/home-content.css?v=4";document.head.append(link)})()</script>\n  <noscript><link rel="stylesheet" href="/home-content.css?v=4"></noscript>');
  fs.writeFileSync(file, legacy);
  const build = () => {
    const result = spawnSync(process.execPath, ['tools/build-worker-first-home.mjs'], {cwd: temp, encoding: 'utf8'});
    assert.equal(result.status, 0, result.stderr || result.stdout);
    return fs.readFileSync(file, 'utf8');
  };
  const once = build();
  assert.equal(build(), once, 'Homepage rebuild must be idempotent');
  assert.equal(once.split('</head>')[1], html.split('</head>')[1], 'Do not alter body content or interactions');
  assert.equal(fs.readFileSync(path.join(temp, 'tuyen-tho-mo/home-content.css'), 'utf8'), content, 'Do not change existing design rules');
} finally {
  fs.rmSync(temp, {recursive: true, force: true});
}
console.log(JSON.stringify({status: 'home-first-paint-pass', blockingLayoutBundles: 2, preloadedFonts: 6, lateFontSwap: false, idempotentBuild: true}, null, 2));

const work = html.match(/id="nghe-dang-tuyen"[\s\S]*?<\/section>/u)?.[0] || '';
const reads = html.match(/id="bai-viet-thuc-te"[\s\S]*?<\/section>/u)?.[0] || '';
assert.match(work,/Ba nghề mỏ làm những việc gì/);
assert.equal((work.match(/Xem chi tiết nghề/g)||[]).length,3);
assert.match(work,/554\/HD-CĐTKV/);
assert.equal((reads.match(/<li(?: class="home-story-feature")?><a href=/g)||[]).length,3);
assert.match(html, /class="home-watch-to-work" href="#nghe-dang-tuyen"/);
assert.match(reads, /home-story-feature[^>]*><a href="\/chon-kcn-hay-lam-mo\//);
assert.equal((reads.match(/<img[^>]+loading="lazy"/g)||[]).length,2);
assert.match(reads,/chon-kcn-hay-lam-mo/);
assert.match(reads,/ia-rdeh-gia-lai-con-duong-den-vung-mo/);
assert.match(reads,/quang-ngai-hanh-trinh-den-vung-mo-quang-ninh/);
assert.ok(html.indexOf('id="bai-viet-thuc-te"') < html.indexOf('class="landing-detail landing-details-full"'));
assert.match(html, /class="header-cta home-header-video" href="#chon-video"/);
assert.match(html, /home-v6-button--secondary" href="#hanh-trinh-tu-que"[^>]*>Tìm hiểu nghề/);
const field = html.match(/id="tuyen-sinh-tai-cac-tinh"[\s\S]*?<\/details>/u)?.[0] || '';
assert.match(field, /Tư vấn nghề mỏ tại Ia RDeh/);
assert.match(field, /Hành trình ra Quảng Ninh nhập học/);
assert.doesNotMatch(field, /Tuyên Quang|<img/);

}
