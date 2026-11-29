// Kiểm tra trang chủ v12 (thay cho các bộ kiểm bố cục trang chủ cũ). Chạy: node tools/validate-home-v12.mjs
import fs from "node:fs";
import path from "node:path";
import { isHomeV12 } from "./home-v12.mjs";

const root = path.resolve("tuyen-tho-mo");
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
if (!isHomeV12(home)) { console.log(JSON.stringify({ status: "skipped", reason: "trang chủ không phải v12" })); process.exit(0); }

const master = JSON.parse(fs.readFileSync(path.resolve("operations/job-posting-master-2026.json"), "utf8"));
const errors = [];
const need = (cond, msg) => { if (!cond) errors.push(msg); };
const visible = home.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
const lower = home.toLocaleLowerCase("vi");

// 1. Khung, SEO, đo lường
need(/^<!doctype html>/i.test(home), "thiếu <!doctype html>");
need(!/noindex/i.test(home), "trang chủ thật không được noindex");
need(home.includes('<link rel="canonical" href="https://thaylinhtuyenthomo.vn/">'), "thiếu canonical trang chủ");
need(home.includes('<script src="/analytics.js?v=6" defer></script>'), "thiếu /analytics.js?v=6 (GA4/Ads/Pixel + đồng ý cookie)");
need(!home.includes("staging-note") || !/BẢN XEM TRƯỚC/.test(home), "còn dòng bản xem trước");
const ld = home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
let types = [];
try { types = JSON.parse(ld[1])["@graph"].map((x) => x["@type"]); } catch (e) { errors.push(`JSON-LD lỗi: ${e.message}`); }
need(types.filter((t) => t === "JobPosting").length === 3, "cần đúng 3 JobPosting");
need(types.includes("Organization") && !types.includes("FAQPage"), "cần Organization; trang chủ không dùng FAQPage (chính sách audit-technical-seo)");
need((home.match(/"validThrough"/g) || []).length === 3, "3 JobPosting cần validThrough (được tự gia hạn khi đưa lên web)");
need(!/20\d\d/.test(visible), "chữ hiển thị không được có năm cố định (tuyển liên tục mọi năm)");

// 2. Mục bắt buộc và neo cũ mà các trang khác đang trỏ tới
for (const id of ["viec", "quyen-loi", "dieu-kien", "tu-kiem-tra", "quy-trinh", "ho-so", "che-do-ho-so", "video", "thuc-te", "cau-chuyen", "tin-tuc", "dang-ky", "tu-van", "hoi-dap", "lien-he"]) {
  need(home.includes(`id="${id}"`), `thiếu id="${id}"`);
}

// 3. Liên hệ, đăng ký bằng form đang chạy (không tạo form mới)
need((home.match(/href="tel:\+84963048585"/g) || []).length >= 3, "thiếu nút Gọi");
need((home.match(/href="https:\/\/zalo\.me\/0963048585"/g) || []).length >= 3, "thiếu nút Zalo");
need(/<iframe id="landing-apply-frame" src="\/viec-lam\/cong-nhan-mo-ham-lo-quang-ninh\/\?nhung=1" loading="lazy"/.test(home), "thiếu form đăng ký nhúng");
need(/data-context="home-register" data-form-fallback/.test(home), "thiếu link dự phòng tới form đăng ký");
need((home.match(/href="#dang-ky" data-contact="application"/g) || []).length >= 3, "nút Đăng ký phải dẫn tới form trên trang");
need((home.replace(/<script[\s\S]*?<\/script>/gi, "").match(/<iframe\b/g) || []).length === 1, "video chỉ được nạp iframe sau khi bấm");

// 4. Nội dung tuyển dụng đồng bộ với dữ liệu gốc
for (const phrase of [master.income_commitment, ...master.dossier.admission_documents, master.dossier.missing_diploma, master.dossier.initial_application, master.contact.address, master.contact.admission_address]) {
  need(lower.includes(phrase.toLocaleLowerCase("vi")), `thiếu cụm đồng bộ: ${phrase}`);
}
for (const p of master.occupation_profiles.filter((x) => x.active_intake)) need(home.includes(p.title), `thiếu nghề ${p.title}`);
for (const bad of ["Hồ sơ dự tuyển gồm 2 bộ", "Thu nhập phổ biến từ 20 đến 25 triệu đồng", "Thu nhập thực tế phụ thuộc"]) need(!home.includes(bad), `còn cụm cũ: ${bad}`);
const facts = JSON.parse(fs.readFileSync(path.join(root, "data", "recruitment-facts-2026.json"), "utf8"));
for (const bad of facts.forbidden_legacy_phrases || []) need(!visible.includes(bad), `còn cụm cấm: ${bad}`);

// Quyền riêng tư và tốc độ: không tải ảnh YouTube/ảnh ngoài trước khi người dùng bấm phát
need(!/i\.ytimg\.com|img\.youtube\.com/.test(home), "không tải ảnh xem trước từ YouTube; dùng ảnh ghép /assets/home-video-rail/");
need(!/<img[^>]*src="https?:\/\//i.test(home), "không dùng ảnh từ tên miền ngoài");
for (const [, sheet] of home.matchAll(/playlist-sheet-(\d)\.webp/g)) need(fs.existsSync(path.join(root, "assets", "home-video-rail", `playlist-sheet-${sheet}.webp`)), `thiếu ảnh ghép ${sheet}`);

// 5. Tài nguyên tồn tại, giới hạn dung lượng, trang lưu trữ còn
for (const [, ref] of home.matchAll(/(?:src|href)="(\/[^"#?]+\.(?:webp|jpg|png|woff2|ico|js|css))(?:\?[^"]*)?"/g)) need(fs.existsSync(path.join(root, ref)), `thiếu tệp ${ref}`);
for (const [, ref] of home.matchAll(/url\((\/assets\/fonts\/[^)]+)\)/g)) need(fs.existsSync(path.join(root, ref)), `thiếu font ${ref}`);
for (const slug of ["cam-nang-nghe-mo", "tin-nganh-than", "kiem-tra-dieu-kien", "bang-luong"]) need(fs.existsSync(path.join(root, slug, "index.html")), `trang /${slug}/ phải còn`);
need(Buffer.byteLength(home) < 120_000, `trang chủ quá nặng: ${Buffer.byteLength(home)} byte`);
need(home.includes('class="skip"') && home.includes("<main id=\"noi-dung\">"), "thiếu link bỏ qua / main");

console.log(JSON.stringify({ status: errors.length ? "home-v12-invalid" : "home-v12-ok", bytes: Buffer.byteLength(home), jsonld: types, errors }, null, 2));
if (errors.length) process.exit(1);
