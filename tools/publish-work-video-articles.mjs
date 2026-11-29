import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isHomeV12 } from './home-v12.mjs';

const root = path.resolve(process.argv.find(x => x.startsWith('--root='))?.slice(7) || 'tuyen-tho-mo');
const check = process.argv.includes('--check');
const origin = 'https://thaylinhtuyenthomo.vn';
const videos = '/anh-video-thuc-te/';
const marker = 'data-retired-written-article';
const protectedFolders = new Set(['assets','scripts','data','nhap-hoc','diaban','kenlop9','congtyai','zalo']);
const functionalSections = new Set(['bang-luong','tac-gia','viec-lam','ads']);
const officialHelp = new Set(['/hoi-dap-di-lam-mo-than-quang-ninh/','/lien-he-di-lam-mo-than-quang-ninh/']);
const hubs = new Set(['/bai-viet/','/tin-nganh-than/','/cam-nang-nghe-mo/','/giai-dap-nghe-mo/','/chuyen-nguoi-tho/','/cau-chuyen-cong-nhan/']);
const editorialFolders = new Set(['bai-viet','tin-nganh-than','giai-dap-nghe-mo','phong-su','chuyen-nguoi-tho']);
const fanpage = new Set(['1145886217664123','988978737487363','1015675787556708','1830954464696355','2512643852519964']);
const required = [
  ['/chon-kcn-hay-lam-mo/','1145886217664123'],
  ['/phong-su/ia-rdeh-gia-lai-con-duong-den-vung-mo/','988978737487363'],
  ['/phong-su/quang-ngai-hanh-trinh-den-vung-mo-quang-ninh/','1015675787556708'],
];
const read = rel => fs.readFileSync(path.join(root,rel),'utf8');
function normalize(ref,current='/') {
  try {
    const url=new URL(ref.replaceAll('&amp;','&'),origin+current);
    if (![origin,'https://www.thaylinhtuyenthomo.vn'].includes(url.origin))return null;
    let p=decodeURI(url.pathname).replace(/\/index\.html$/,'/');
    if(!p.endsWith('/')&&!path.extname(p))p+='/';
    return p;
  } catch { return null; }
}
function walk(dir){
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
    if(dir===root&&protectedFolders.has(e.name))return [];
    const target=path.join(dir,e.name);
    return e.isDirectory()?walk(target):e.name.endsWith('.html')?[path.relative(root,target)]:[];
  });
}
const main = html => html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || '';
const home=read('index.html');
const HOME_V12=isHomeV12(home);
// Trang chủ v12 nạp playlist từ dữ liệu, không còn thẻ data-tkv-pick: lấy danh sách video từ manifest playlist gốc.
const mineYouTube=new Set(HOME_V12?JSON.parse(fs.readFileSync('content/home-work-video-playlist.json','utf8')).items.map(i=>i.id):[...home.matchAll(/data-tkv-pick="([\w-]{11})"/g)].map(m=>m[1]));
mineYouTube.add('3PW12HZv79s'); // Footage of underground production at Than Thống Nhất.
assert(mineYouTube.size>=13);
function knownVideos(body){
  const urls=body.replaceAll('&amp;','&').replace(/%3A/ig,':').replace(/%2F/ig,'/');
  return [...urls.matchAll(/https:\/\/(?:(?:www|m)\.)?facebook\.com\/reel\/(\d+)|https:\/\/(?:(?:www|m)\.)?youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|watch\?v=)([\w-]{11})|https:\/\/youtu\.be\/([\w-]{11})/gi)]
    .flatMap(m=>m[1]&&fanpage.has(m[1])?[m[1]]:mineYouTube.has(m[2]||m[3])?[m[2]||m[3]]:[]);
}
function hasArticleType(html){
  return [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .some(m=>/"@type"\s*:\s*"(?:Article|NewsArticle|BlogPosting)"/.test(m[1]));
}
const pages=new Map(walk(root).map(rel=>[normalize('/'+rel),{rel,html:read(rel)}]));
const hidden=new Set(hubs);
const retained=[];
for(const [route,{html}] of pages){
  const kind=route.split('/')[1];
  const article=!functionalSections.has(kind)&&!officialHelp.has(route)&&(hasArticleType(html)
    || /<body\b[^>]*class=['"][^'"]*\bworker-question-page\b/i.test(html)
    || (editorialFolders.has(kind)&&route.split('/').length>3));
  if(html.includes(marker)||(article&&!knownVideos(main(html)).length))hidden.add(route);
  else if(article)retained.push(route);
}
for(const [route,id] of required){
  assert(knownVideos(main(pages.get(route)?.html||'')).includes(id),'Missing approved video on '+route);
  assert(!hidden.has(route),'Approved article hidden: '+route);
}
for(const route of ['/',videos,'/video-tkv/','/ho-so-nhap-hoc/','/kiem-tra-dieu-kien/','/bang-luong/','/thong-tin-tuyen-tho-mo/','/tuyen-tho-mo-quang-ninh/','/viec-lam/cong-nhan-mo-ham-lo-quang-ninh/']){
  assert(!hidden.has(route),'Preserve functional recruitment pages: '+route);
}
const exclude=(ref,current)=>typeof ref==='string'&&hidden.has(normalize(ref,current));
const retired=[
  '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
  '<title>Xem video nghề mỏ | Thầy Linh</title><meta name="robots" content="noindex,follow">',
  '<meta http-equiv="refresh" content="0; url='+videos+'"></head>',
  '<body '+marker+'><main><h1>Xem video nghề mỏ</h1><p>Bài này không còn hiển thị. <a href="'+videos+'">Xem video công việc thực tế</a>.</p><p><a href="/#dang-ky">Đăng ký học nghề mỏ</a></p></main></body></html>\n',
].join('\n');
let changed=0;
function save(rel,old,next){
  if(old===next)return;
  changed++;
  if(!check){fs.mkdirSync(path.dirname(path.join(root,rel)),{recursive:true});fs.writeFileSync(path.join(root,rel),next);}
}
function pruneSchema(value,route) {
  if (Array.isArray(value)) return value.filter(x=>!(
    x && typeof x==='object' && [x.url,x['@id'],x.item, x.item?.url].some(ref=>exclude(ref,route))
  )).map(x=>pruneSchema(x,route));
  if (value && typeof value==='object') for(const key of Object.keys(value)) value[key]=pruneSchema(value[key],route);
  return value;
}
function publicLinks(html,route){
  html=html.replace(/(<script\b[^>]*type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/gi,(tag,begin,body,end)=>{
    if(!body.includes(origin))return tag;
    try {
      const value=JSON.parse(body),canonical=JSON.stringify(value);
      const next=JSON.stringify(pruneSchema(value,route));
      return next===canonical?tag:begin+next.replaceAll('<','\\u003c')+end;
    }catch{return tag;}
  });
  return html.replace(/<a\b[^>]*\bhref\s*=\s*(["'])([^"'<>]+)\1[^>]*>[\s\S]*?<\/a>/gi,(tag,_q,url)=>exclude(url,route)?'':tag);
}
function editHome(html){
  return html
    .replace(/<div class="home-section-head"><p class="home-step">Xem thêm<\/p><h2 id="home-library-title">[^<]+<\/h2>[\s\S]*?<\/div>/,'<div class="home-section-head"><h2 id="home-library-title">Video và bảng lương thực tế</h2></div>')
    .replace('home-library__grid home-library__grid--four','home-library__grid home-library__grid--video')
    .replace(/<section class="home-worker-questions"[^>]*>[\s\S]*?<\/section>/,'')
    .replace('Điều kiện, hồ sơ, nơi học và cẩm nang','Điều kiện, hồ sơ và nơi học');
}
for(const [route,{rel,html}] of pages){
  const next=hidden.has(route)?retired:publicLinks(route==='/'&&!HOME_V12?editHome(html):html,route);
  if(route==='/'&&!HOME_V12){
    assert(next.includes('id="landing-apply-frame"')&&next.includes('?nhung=1"'));
    assert(next.includes('class="header-cta" href="#dang-ky"')&&next.includes('href="#dang-ky" data-pin-apply'));
    assert(!next.includes('data-context="home-after-reels"'));
    assert(!next.includes('home-library__card--latest')&&!next.includes('TIN NGÀNH THAN CHỌN LỌC'));
  }
  save(rel,html,next);
}
for(const hub of hubs)if(!pages.has(hub))save(hub.slice(1)+'index.html','',retired);
function json(rel,fn){
  const before=read(rel),value=JSON.parse(before);
  fn(value);save(rel,before,JSON.stringify(value,null,2)+'\n');return value;
}
const totals={};
for(const tier of ['core','provinces','content']){
  const data=json('search-'+tier+'.json',d=>{d.items=d.items.filter(x=>!exclude(x.url));});
  totals[tier]=data.items.length;
}
json('search-index.json',d=>{
  d.counts={...d.counts,...totals,total:Object.values(totals).reduce((a,b)=>a+b,0)};
  for(const [key,value] of Object.entries(d.discovery||{}))if(exclude(value))delete d.discovery[key];
});
json('daily-seo-articles.json',d=>{d.canonical_hub=origin+videos;d.articles=[];});
json('feed.json',d=>{
  d.title='Video nghề mỏ · Thầy Linh';d.home_page_url=origin+videos;
  d.items=d.items.filter(x=>!exclude(x.url||x.id));
});
for(const rel of ['sitemap.xml','news-sitemap.xml','feed.xml']){
  const old=read(rel);
  const block=rel==='feed.xml'?/<item\b[^>]*>[\s\S]*?<\/item>/g:/<url\b[^>]*>[\s\S]*?<\/url>/g;
  let out=old.replace(block,tag=>{
    const url=tag.match(/<(?:loc|link|guid)\b[^>]*>([^<]+)</)?.[1];
    return exclude(url)?'':tag;
  });
  if(rel==='feed.xml')out=out.replace('<link>'+origin+'/tin-nganh-than/</link>','<link>'+origin+videos+'</link>');
  save(rel,old,out);
}
const notes=read('llms.txt');
save('llms.txt',notes,notes.split('\n').filter(line=>![...line.matchAll(/https?:\/\/[^\s)]+/g)].some(x=>exclude(x[0]))&&!/daily-seo-articles\.json/.test(line)).join('\n'));
console.log(JSON.stringify({retired:hidden.size,videoArticles:retained,search:totals,changed,check}));
if(check)assert.equal(changed,0,'Video publishing filter must be idempotent.');
