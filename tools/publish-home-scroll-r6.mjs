import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

// Run only after the original homepage and generated content pass their checks.
// The original home stays in source so reverting this single rollout restores it.
const source = "previews/mcv/index.html";
const dest = "tuyen-tho-mo/index.html";
const baseline = fs.readFileSync(dest,"utf8");
let page = fs.readFileSync(source,"utf8");
assert.match(baseline,/data-home="v12"/);
assert.match(page,/data-scroll-release="mcv-scroll-r6-20261201"/);
const one=(from,to)=>{
  assert.equal(page.split(from).length,2,"Template drift: "+from.slice(0,120));
  page=page.replace(from,()=>to);
};
one('data-home="mcv-preview" data-release="mcv-github-review-20261201"','data-home="r6" data-release="home-scroll-r6-20261201"');
one('<meta name="robots" content="noindex,nofollow">','<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">');
const graphTags=baseline.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g)||[];
assert.ok(graphTags.length);
const jobs=graphTags.flatMap(tag=>{
  const obj=JSON.parse(tag.replace(/^<script[^>]*>|<\/script>$/g,""));
  return obj["@graph"]??[obj];
}).filter(x=>x["@type"]==="JobPosting");
assert.equal(jobs.length,3);
assert.ok(jobs.every(job=>new Date(job.validThrough).getTime()>Date.now()+200*86400000));
one('</head>',graphTags.join("\n")+'\n<script src="/analytics.js?v=6" defer></script>\n</head>');
one('class="brand" href="./"','class="brand" href="/"');
one('Tuyển thợ mỏ hầm lò · Quảng Ninh','Tuyển liên tục · Quảng Ninh');
one('Xem một ca làm mỏ, nghe người cùng quê kể chuyện đi làm xa.','Học nghề mỏ hầm lò 2 tháng tại Quang Hanh, học xong làm việc ở các đơn vị thuộc TKV tại Quảng Ninh. Thu nhập 20–25 triệu/tháng khi hoàn thành định mức lao động.');
one('id="thuc-te"></span>','id="thuc-te"></span><span class="anchor" id="player"></span>');
page=page.replace(/href="#dang-ky"(?=>)/g,'href="#dang-ky" data-contact="application" data-context="home-r6"');
one('href="https://thaylinhtuyenthomo.vn/viec-lam/cong-nhan-mo-ham-lo-quang-ninh/#dang-ky"','href="/viec-lam/cong-nhan-mo-ham-lo-quang-ninh/#dang-ky" data-contact="application" data-form-fallback');
one('data-src="https://thaylinhtuyenthomo.vn/viec-lam/cong-nhan-mo-ham-lo-quang-ninh/?nhung=1"','data-src="/viec-lam/cong-nhan-mo-ham-lo-quang-ninh/?nhung=1"');
one("frame.src=appHost.dataset.src;","frame.id='landing-apply-frame';\n      frame.src=appHost.dataset.src;");
one('</main><footer>', '</main><footer id="lien-he">');
one('<b>Thầy Linh · Tuyển Thợ Mỏ</b><p>Trường Cao đẳng Than – Khoáng sản Việt Nam</p>', '<b>Thầy Linh · Tuyển Thợ Mỏ</b><p>Trường Cao đẳng Than – Khoáng sản Việt Nam</p><p>Nơi nhập học: Khu C – Phân hiệu Đào tạo Cẩm Phả, phường Quang Hanh, Quảng Ninh</p><p><a href="/lien-he-di-lam-mo-than-quang-ninh/">Đầu mối tư vấn</a> · <a href="tel:+84963048585" data-contact="phone" data-context="footer">Gọi 096 304 8585</a> · <a href="https://zalo.me/0963048585" data-contact="zalo" data-context="footer">Zalo</a></p>');
one('Thông tin tuyển dụng</a></div></div></footer>','Thông tin tuyển dụng</a><a href="/cam-nang-nghe-mo/">Cẩm nang nghề mỏ</a><a href="/tin-nganh-than/">Tin ngành Than</a></div></div></footer>');
one('</style>\n<link', '.foot-inner>div{min-width:0}.foot-inner a{overflow-wrap:anywhere}\n</style>\n<link');
// Restore V12 funnel semantics without reporting raw search terms or autoplay as a click.
const messenger=(context)=>'<a href="https://m.me/thaylinhtuyenthomo" target="_blank" rel="noopener" data-contact="messenger" data-context="'+context+'">Messenger</a>';
one('Mở biểu mẫu chính thức nếu không thấy nội dung</a></p>','Mở biểu mẫu chính thức nếu không thấy nội dung</a> · '+messenger('home-register')+'</p>');
one('data-context="footer">Zalo</a></p>','data-context="footer">Zalo</a> · '+messenger('footer')+'</p>');
one('  const reset=()=>{',
    '  function trackVideo(name,payload){\n'+
    '    payload.page_path=location.pathname;\n'+
    '    if(typeof window.tlTrack==="function")window.tlTrack(name,payload);\n'+
    '    else (window.tlTrackingQueue=window.tlTrackingQueue||[]).push([name,payload]);\n'+
    '  }\n'+
    '  let filterTimer;\n'+
    '  const reset=()=>{');
one('    visible=8;render();','    visible=8;render();\n'+
    '    clearTimeout(filterTimer);\n'+
    '    filterTimer=setTimeout(()=>trackVideo("video_filter",{province:province.value||"all",has_query:query.value.trim()?1:0}),1200);');
one('    active={button:b,panel,slot,mount};','    active={button:b,panel,slot,mount};\n    trackVideo("video_play",{video_id:id,video_title:title});');
one("    skipped.add(stage);drop(reason);","    skipped.add(stage);drop(reason);choose();");
assert.equal((page.match(/data-contact="messenger"/g)||[]).length,2);
const ids=[...page.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,"Duplicate HTML ID");
for(const id of ["viec","quyen-loi","quy-trinh","video","cau-chuyen","tin-tuc","dang-ky","tu-van","ho-so","hoi-dap","lien-he","chon-video"])assert.ok(ids.includes(id),id);
for(const link of ["/analytics.js","/viec-lam/cong-nhan-mo-ham-lo-quang-ninh/","/bang-luong/","/cam-nang-nghe-mo/","/tin-nganh-than/","/kiem-tra-dieu-kien/"]){
  const file=path.join("tuyen-tho-mo",link,link.endsWith("/")?"index.html":"");
  assert.ok(fs.existsSync(file),"Missing retained asset "+file);
}
assert.ok(!/noindex/i.test(page));
assert.ok(!/<iframe\b/i.test(page),"Do not preload a video or the registration form");
assert.ok(Buffer.byteLength(page)<90000,"Homepage delivery budget");
const scriptList=[...page.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(x=>x[1]).filter(x=>x.includes("window.mineVideos="));
assert.equal(scriptList.length,1);
new vm.Script(scriptList[0]);
const videos=JSON.parse(scriptList[0].match(/window\.mineVideos=(\[[^\n]+\]);/)[1]);
assert.equal(videos.length,93);
assert.equal(new Set(videos.map(v=>v[0])).size,93);
assert.equal((page.match(/data-auto-feature>/g)||[]).length,2,"Only featured videos may auto-play");
fs.writeFileSync(dest,page);
console.log("Home R6 validates; registration endpoints, 93 distinct videos, 3 rolling job posts and SEO are retained.");
