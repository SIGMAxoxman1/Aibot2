// تعديلات صغيرة على Mindcraft عشان يشتغل صح مع Ollama الجديد + سيرفرات إصدارها أحدث من المدعوم
import fs from 'fs';

// ---------------------------------------------------------------
// 1) Ollama: /api/embed بيرجّع { embeddings: [[...]] }
// ---------------------------------------------------------------
function patchOllama() {
  const file = 'mindcraft/src/models/ollama.js';
  if (!fs.existsSync(file)) return console.log('patch: ollama.js مش موجود، تخطي');
  let s = fs.readFileSync(file, 'utf8');
  const before = s;
  s = s.replace("'/api/embeddings'", "'/api/embed'");
  s = s.replace("return res['embedding'];", "return res?.['embeddings']?.[0] ?? res?.['embedding'];");
  if (s !== before) {
    fs.writeFileSync(file, s);
    console.log('patch: اتعدّل ollama.js (embeddings) ✅');
  } else {
    console.log('patch: ollama.js مفيش تعديل مطلوب');
  }
}

// ---------------------------------------------------------------
// 2) mcserver.js: مشكلة "No data available for version 26.2"
//    السيرفر بيقول إن إصداره 26.2 (أحدث من اللي minecraft-protocol بيدعمه).
//    Mindcraft الأصلي بيرمي Error ويكمّل بـ version=auto => الوكيل بيقع في حلقة.
//    الحل: لو الإصدار مش مدعوم (أو حددنا إصدار يدوي) نستخدم إصدار عميل مدعوم
//    (السيرفرات اللي عليها ViaVersion/ViaBackwards بتقبل عملاء أقدم) من غير ما نرمي Error.
//    الجسر بيجرّب إصدارات بديلة تلقائيًا لو السيرفر رفض (انظر bridge/server.js).
// ---------------------------------------------------------------
const MARK = '// AIBOT2-PATCH';
function patchMcServer() {
  const file = 'mindcraft/src/mindcraft/mcserver.js';
  if (!fs.existsSync(file)) return console.log('patch: mcserver.js مش موجود، تخطي');
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes(MARK)) return console.log('patch: mcserver.js متعدّل قبل كده ✅');

  // مهلة الـ ping ثانية واحدة قليلة على سيرفرات الشبكات الكبيرة → بنخليها 6 ثواني
  s = s.replace('serverInfo(host, port, 1000, true)', 'serverInfo(host, port, 6000, true)');

  const startKey = 'serverString = `(Host:';
  const i = s.indexOf(startKey);
  if (i < 0) return console.log('⚠️ patch: مش لاقي المكان المناسب في mcserver.js (Mindcraft اتغيّر؟)');

  const tail = `serverString = \`(Host: \${server.host}, Port: \${server.port}, Version: \${server.version})\`;
    ${MARK}
    const isSupported = (v) =>
        !!v && mc.supportedVersions.some(s => v === s || (v.startsWith(s) && v.charAt(s.length) === '.'));
    const FALLBACKS = (process.env.MC_FALLBACK_VERSIONS || '1.21.4,26.1,1.21.1,1.20.4,1.19.4')
        .split(',').map(x => x.trim()).filter(Boolean);

    let clientVersion;
    if (version && version !== 'auto') {
        // إصدار محدد يدويًا: نستخدمه حتى لو السيرفر بيعلن إصدار تاني (ViaVersion)
        if (!isSupported(version))
            throw new Error(\`Requested client version \${version} is unsupported. Supported: \${mc.supportedVersions.join(', ')}.\`);
        clientVersion = version;
        if (server.version !== version)
            console.log(\`[aibot2] السيرفر بيعلن \${server.version} بس هندخل ببروتوكول \${version}\`);
    } else if (isSupported(server.version)) {
        clientVersion = server.version;
    } else {
        clientVersion = FALLBACKS.find(isSupported) || mc.supportedVersions[mc.supportedVersions.length - 1];
        console.log(\`[aibot2] إصدار السيرفر \${server.version} مش مدعوم في المكتبة → هدخل ببروتوكول \${clientVersion} (لازم السيرفر يدعم ViaVersion)\`);
    }
    console.log(\`[aibot2] client-version=\${clientVersion}\`);
    console.log(\`MC server found. \${serverString}\`);

    server.version = clientVersion;
    return server;
}
`;
  s = s.slice(0, i) + tail;
  fs.writeFileSync(file, s);
  console.log('patch: اتعدّل mcserver.js (دعم إصدارات السيرفر الأحدث) ✅');
}

patchOllama();
patchMcServer();
