import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { reelImage, reelThumbnail } from "./video-thumbnail-assets.mjs";
import { isHomeV12, skipHomeV12 } from "./home-v12.mjs";

if (isHomeV12()) skipHomeV12("test-video-thumbnails");
else {

const file = "tuyen-tho-mo/index.html";
const before = fs.readFileSync(file, "utf8");
assert.ok(before.includes("/home-worker-journey.js?v=20261128-6"), "Invalidate the parent loader cache too");
// Preserve the exact YouTube posters and avoid requesting an outside image before Play.
const posterOwner = fs.readFileSync('tuyen-tho-mo/home-worker-journey.js', 'utf8');
assert.doesNotMatch(posterOwner, /i\.ytimg\.com/);
assert.doesNotMatch(before, /<img[^>]+i\.ytimg\.com/);
const { createHash } = await import('node:crypto');
const captured = {
  '6MJLc5mBhsA': '0744b25624a78e072bdad2fec53f9cb9c1503c3f0065537f7c06e92e1784b6b0',
  xW92UBKmWok: 'cf17e228e386478f968c8e029fb7ee5535b954152e996b71f2ac8233f8ce314c',
};
for (const [id, sha] of Object.entries(captured)) {
  // Official original: https://i.ytimg.com/vi/<video-id>/hqdefault.jpg
  const bytes = fs.readFileSync(`tuyen-tho-mo/assets/video-thumbnails/youtube-${id}.jpg`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha);
  assert(bytes.length < 16000);
  assert(before.includes(`src="/assets/video-thumbnails/youtube-${id}.jpg"`), "Local poster is available before JavaScript runs");
}
const records = JSON.parse(fs.readFileSync("content/video-thumbnails.json", "utf8"));
assert.equal(records.length, 3);
let totalBytes = 0;
for (const item of records) {
  assert.equal(reelThumbnail(item.id).sourceUrl, `https://www.facebook.com/reel/${item.id}`);
  assert.match(item.image, /^\/assets\/video-thumbnails\/\d+\.webp$/);
  assert.ok(item.width > 0 && item.height > item.width);
  const bytes = fs.readFileSync(`tuyen-tho-mo${item.image}`);
  assert.equal(bytes.subarray(0, 4).toString(), "RIFF");
  assert.equal(bytes.subarray(8, 12).toString(), "WEBP");
  assert.ok(bytes.length < 65000, `Thumbnail too large: ${item.id}`);
  totalBytes += bytes.length;
  if (item.id === "1145886217664123") {
    assert.ok(before.includes(reelImage(item.id)), `Missing sized, lazy poster: ${item.id}`);
    assert.equal(before.split(`data-reel-thumbnail="${item.id}"`).length - 1, 1);
  } else {
    assert.ok(before.includes(`href="https://www.facebook.com/reel/${item.id}"`), `Missing direct province video: ${item.id}`);
  }
  assert.ok(before.includes(`"thumbnailUrl":"https://thaylinhtuyenthomo.vn${item.image}"`));
}
assert.ok(totalBytes < 125000);
assert.doesNotMatch(before, /<iframe\b[^>]*facebook\.com/i);
assert.match(before, /<section class="home-field"/);
assert.doesNotMatch(before, /class="home-origin-reels"/);
assert.match(before, /class="tkv-video__cover" src="\/assets\/home-video-rail\/tkv-tho-lo-13500-poster.jpg" width="1672" height="941"/);
assert.match(before, /height:auto;aspect-ratio:9\/16/);
assert.throws(() => reelThumbnail("unverified"), /Missing verified/);
for (const script of ["home-kcn-reel-facade-v10.mjs", "add-home-journey-reels.mjs"]) {
  execFileSync(process.execPath, [`tools/${script}`], { stdio: "pipe" });
}
assert.equal(fs.readFileSync(file, "utf8"), before, "Thumbnail generation must be idempotent");
console.log(JSON.stringify({ status: "video-thumbnails-ready", verifiedPosters: records.length, totalBytes, initialFacebookIframes: 0, idempotent: true }, null, 2));

// Exercise runtime-generated province cards, including play from the new image.
const { default: vm } = await import("node:vm");
const appended = [];
let section;
const proof = { insertAdjacentElement(_where, element) { section = element; } };
const document = {
  head: { append(element) { appended.push(element); } },
  querySelector(selector) { return selector === ".home-proof.home-proof--early, .home-proof" ? proof : null; },
  createElement(tag) { return { tag, dataset: {}, attributes: {}, listeners: {}, setAttribute(k, v) { this.attributes[k] = v; }, addEventListener(k, v) { this.listeners[k] = v; } }; },
};
const window = {};
vm.runInNewContext(fs.readFileSync("tuyen-tho-mo/home-province-reels.js", "utf8"), { document, window, location: { hash: "", pathname: "/" } });
assert.equal((section.innerHTML.match(/<img /g) || []).length, 2);
assert.doesNotMatch(section.innerHTML, /<iframe/);
for (const item of records.slice(1)) {
  assert.ok(section.innerHTML.includes(`src="${item.image}"`));
  assert.ok(section.innerHTML.includes(`width="${item.width}" height="${item.height}" loading="lazy"`));
}
const schema = JSON.parse(appended.find(item => item.type === "application/ld+json").textContent);
assert.equal(schema["@graph"].length, 2);
for (const video of schema["@graph"]) assert.ok(video.thumbnailUrl.endsWith(`${video.contentUrl.split('/').pop()}.webp`));
const host = { replaceChildren(frame) { this.frame = frame; } };
const button = { dataset: { provinceReelPlay: "0" }, closest() { return host; } };
section.listeners.click({ target: { closest() { return button; } } });
assert.equal(host.frame.tag, "iframe");
assert.ok(host.frame.src.includes("988978737487363"));
assert.equal(host.frame.loading, "eager");
console.log(JSON.stringify({ runtimeProvincePosters: 2, imageClickLoadsCorrectVideo: true }));

}
