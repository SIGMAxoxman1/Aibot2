// تعديلات صغيرة على Mindcraft عشان يشتغل صح مع Ollama الجديد
import fs from 'fs';

const file = 'mindcraft/src/models/ollama.js';
if (!fs.existsSync(file)) {
  console.log('patch: ollama.js مش موجود، تخطي');
  process.exit(0);
}

let s = fs.readFileSync(file, 'utf8');
const before = s;

// Ollama الجديد: /api/embed بيرجّع { embeddings: [[...]] }
s = s.replace("'/api/embeddings'", "'/api/embed'");
s = s.replace("return res['embedding'];", "return res?.['embeddings']?.[0] ?? res?.['embedding'];");

if (s !== before) {
  fs.writeFileSync(file, s);
  console.log('patch: اتعدّل ollama.js (embeddings) ✅');
} else {
  console.log('patch: مفيش تعديل مطلوب');
}
