// Bước cuối trước khi đưa lên web: thay hạn gốc trong master bằng hạn tự gia hạn (ngày dựng + 12 tháng)
// trên toàn bộ bản dựng tuyen-tho-mo (JSON-LD, jobs.json, jobs.xml, jooble.xml).
// Chạy: node tools/publish-rolling-valid-through.mjs [--check]
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { rollingValidThrough } from "./rolling-valid-through.mjs";

const root = path.resolve("tuyen-tho-mo");
const master = JSON.parse(fs.readFileSync(path.resolve("operations/job-posting-master-2026.json"), "utf8"));
const source = master.valid_through;
const rolled = rollingValidThrough();
const check = process.argv.includes("--check");
assert.match(source, /^\d{4}-\d{2}-\d{2}T23:59:59\+07:00$/, "master.valid_through phải có dạng YYYY-MM-DDT23:59:59+07:00");
assert.ok(new Date(rolled).getTime() > Date.now() + 300 * 86400 * 1000, "hạn tự gia hạn phải xa hơn 300 ngày");

const skip = new Set(["nhap-hoc", "kenlop9", "congtyai", "diaban", "zalo"]);
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!(dir === root && skip.has(e.name))) walk(path.join(dir, e.name)); }
    else if (/\.(html|json|xml)$/.test(e.name)) files.push(path.join(dir, e.name));
  }
})(root);

// jooble.xml dùng dạng DD.MM.YYYY trong <expire>
const dmy = (iso) => iso.slice(0, 10).split("-").reverse().join(".");
const joobleFile = path.join(root, "jooble.xml");
if (fs.existsSync(joobleFile)) {
  const xml = fs.readFileSync(joobleFile, "utf8");
  if (check) assert.ok(!xml.includes(`<expire>${dmy(source)}</expire>`), "jooble.xml còn hạn gốc chưa gia hạn");
  else fs.writeFileSync(joobleFile, xml.replaceAll(`<expire>${dmy(source)}</expire>`, `<expire>${dmy(rolled)}</expire>`));
}

let changed = 0, occurrences = 0, remaining = 0;
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  if (!text.includes(source)) continue;
  const n = text.split(source).length - 1;
  if (check) { remaining += n; continue; }
  fs.writeFileSync(file, text.replaceAll(source, rolled));
  changed += 1; occurrences += n;
}
if (check) assert.equal(remaining, 0, `Còn ${remaining} chỗ dùng hạn gốc ${source} chưa được gia hạn`);
const jobs = JSON.parse(fs.readFileSync(path.join(root, "jobs.json"), "utf8"));
const values = JSON.stringify(jobs).match(/"valid_?[tT]hrough":"[^"]+"/g) || [];
assert.ok(values.length > 0 && values.every((v) => v.includes(rolled)), "jobs.json phải dùng hạn tự gia hạn");
console.log(JSON.stringify({ source, rolled, check, changed, occurrences }));
