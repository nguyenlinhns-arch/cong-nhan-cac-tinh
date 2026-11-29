// Tuyển liên tục mọi năm (anh Linh 29/11): JobPosting.validThrough không cố định theo năm mà luôn
// = ngày đưa lên web (giờ Việt Nam) + 12 tháng, 23:59:59+07:00. Quy trình pages.yml chạy hằng ngày
// nên hạn luôn được gia hạn; operations/job-posting-master-2026.json.valid_through là giá trị gốc
// trong mã nguồn, được thay bằng hạn tự gia hạn ở bước publish-rolling-valid-through.
export function rollingValidThrough(now = new Date()) {
  const vn = new Date(now.getTime() + 7 * 3600 * 1000); // giờ Việt Nam
  const y = vn.getUTCFullYear() + 1, m = vn.getUTCMonth(), d = vn.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // 29/2 -> 28/2 năm sau
  const pad = (n) => String(n).padStart(2, "0");
  return `${y}-${pad(m + 1)}-${pad(Math.min(d, last))}T23:59:59+07:00`;
}
