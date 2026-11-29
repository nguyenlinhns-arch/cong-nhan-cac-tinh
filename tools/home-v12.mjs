// Trang chủ v12 (29/11): bố cục mới được dựng sẵn từ D:\ThayLinh_DieuHanh\website_staging (build.py --live)
// và đánh dấu bằng data-home="v12". Các công cụ chỉ phục vụ bố cục trang chủ cũ (v6–v11) phải bỏ qua trang
// này; nội dung bắt buộc của trang chủ mới được kiểm bằng tools/validate-home-v12.mjs.
import fs from "node:fs";

export const HOME_V12_MARKER = 'data-home="v12"';
const homeUrl = new URL("../tuyen-tho-mo/index.html", import.meta.url);

export function isHomeV12(html) {
  if (typeof html !== "string") {
    try { html = fs.readFileSync(homeUrl, "utf8"); } catch { return false; }
  }
  return html.includes(HOME_V12_MARKER);
}

export function skipHomeV12(tool) {
  console.log(JSON.stringify({ status: "skipped-home-v12", tool, reason: "Trang chủ v12 có bộ kiểm tra riêng: tools/validate-home-v12.mjs" }));
}
