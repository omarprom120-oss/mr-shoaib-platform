// build.mjs — يولّد index.html من القالب + إعدادات المدرس
// الاستخدام: node build.mjs
// يقرأ teacher.config.json و index.template.html ويكتب index.html
import { readFileSync, writeFileSync } from 'fs';

const config = JSON.parse(readFileSync(new URL('./teacher.config.json', import.meta.url), 'utf8'));
let tpl = readFileSync(new URL('./index.template.html', import.meta.url), 'utf8');

for (const [key, value] of Object.entries(config)) {
  tpl = tpl.split(`__${key}__`).join(String(value));
}

const leftover = tpl.match(/__[A-Z_]+__/g);
if (leftover) {
  console.error('خانات ناقصة في teacher.config.json:', [...new Set(leftover)].join(', '));
  process.exit(1);
}

writeFileSync(new URL('./index.html', import.meta.url), tpl);
console.log('تم ✅ index.html اتبنى لـ:', config.TEACHER_NAME);
