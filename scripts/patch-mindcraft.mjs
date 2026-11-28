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
// 2) mcserver.js + mindcraft.js: سيرفرات إصدارها أحدث من المدعوم (26.x) / ping بيرجّع -1
//
//    ⚠️ سبب المشكلة القديمة ("Unsupported protocol version '-1'" و "Server version '26.1.2' is not supported"):
//    Mindcraft بيسجّل إعدادات البوت في MindServer (registerAgent) *قبل* ما يستدعي getServer،
//    وبعدين بيعدّل settings.minecraft_version في نسخة محلية بس. البوت (agent process) بيقرأ إعداداته
//    من MindServer => بيشوف "auto" => minecraft-protocol بيعمل ping بنفسه ويرجع -1 / 26.1.2 ويقع.
//    الحل: (1) getServer ما يرميش Error ويرجّع إصدار عميل مدعوم دايمًا،
//          (2) createAgent بيعيد تسجيل الإعدادات بالإصدار الصح قبل تشغيل البوت.
//    لازم السيرفر يكون عليه ViaVersion/ViaBackwards.
// ---------------------------------------------------------------
const MARK = '// AIBOT2-PATCH-2';

const NEW_GET_SERVER = `export async function getServer(host, port, version) {
    ${MARK}
    // الإصدارات المدعومة فعلاً = اللي mineflayer بيدعمها (أضيق من minecraft-protocol: مثلاً لحد 1.21.8 بس)
    const mf = mineflayer.latestSupportedVersion ? mineflayer : (mineflayer.default || mineflayer);
    const SUPPORTED = mc.supportedVersions.filter(v => {
        try {
            const ver = minecraftData(v)?.version;
            if (!ver) return false;
            if (mf.latestSupportedVersion && ver['>'](mf.latestSupportedVersion)) return false;
            if (mf.oldestSupportedVersion && ver['<'](mf.oldestSupportedVersion)) return false;
            return true;
        } catch { return false; }
    });
    const isSupported = (v) =>
        !!v && SUPPORTED.some(s => v === s || (String(v).startsWith(s) && String(v).charAt(s.length) === '.'));
    const FALLBACKS = (process.env.MC_FALLBACK_VERSIONS || '1.21.8,1.21.4,1.21.1,1.20.4,1.19.4')
        .split(',').map(x => x.trim()).filter(Boolean);
    const explicit = !!version && version !== 'auto';

    let server = null;
    if (port == -1) {
        console.log(\`No port provided. Searching for LAN server on host \${host}...\`);
        await findServers(host, true).then((servers) => { if (servers.length > 0) server = servers[0]; });
        if (server == null) throw new Error(\`No server found on LAN.\`);
    } else {
        server = await serverInfo(host, port, 8000, true);
        if (server == null) {
            // الـ ping فشل/اتأخر (سيرفرات الشبكات الكبيرة): ما نوقفش، نكمّل بالإصدار البديل
            console.log(\`[aibot2] ping فشل لـ \${host}:\${port} — هكمّل بدون معلومات الإصدار\`);
            server = { host, port, name: '', ping: 0, version: null };
        }
    }

    const serverString = \`(Host: \${server.host}, Port: \${server.port}, Version: \${server.version})\`;
    let clientVersion;
    if (explicit) {
        if (!isSupported(version))
            throw new Error(\`Requested client version \${version} is unsupported. Supported: \${SUPPORTED.join(', ')}.\`);
        clientVersion = String(version);
        if (server.version !== clientVersion)
            console.log(\`[aibot2] السيرفر بيعلن \${server.version} بس هندخل ببروتوكول \${clientVersion}\`);
    } else if (isSupported(server.version)) {
        clientVersion = server.version;
    } else {
        clientVersion = FALLBACKS.find(isSupported) || SUPPORTED[SUPPORTED.length - 1];
        console.log(\`[aibot2] إصدار السيرفر \${server.version} مش مدعوم → هدخل ببروتوكول \${clientVersion} (لازم ViaVersion/ViaBackwards)\`);
    }
    console.log(\`[aibot2] client-version=\${clientVersion}\`);
    console.log(\`MC server found. \${serverString}\`);

    server.version = clientVersion;
    return server;
}
`;

function patchMcServer() {
  const file = 'mindcraft/src/mindcraft/mcserver.js';
  if (!fs.existsSync(file)) return console.log('patch: mcserver.js مش موجود، تخطي');
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes(MARK)) return console.log('patch: mcserver.js متعدّل قبل كده ✅');
  const i = s.indexOf('export async function getServer(');
  if (i < 0) return console.log('⚠️ patch: مش لاقي getServer في mcserver.js (Mindcraft اتغيّر؟)');
  // نقطع من بداية الدالة (حتى لو كانت متعدّلة بالباتش القديم) ونحط الدالة الجديدة
  const j = s.lastIndexOf('/**', i);
  const cut = j >= 0 && s.slice(j, i).indexOf('*/') >= 0 && !/\n\s*export /.test(s.slice(j, i)) ? j : i;
  s = s.slice(0, cut) + NEW_GET_SERVER;
  if (!s.includes("import * as mineflayer from 'mineflayer'"))
    s = "import * as mineflayer from 'mineflayer';\nimport minecraftData from 'minecraft-data';\n" + s;
  fs.writeFileSync(file, s);
  console.log('patch: اتعدّل mcserver.js (getServer) ✅');
}

function patchMindcraft() {
  const file = 'mindcraft/src/mindcraft/mindcraft.js';
  if (!fs.existsSync(file)) return console.log('patch: mindcraft.js مش موجود، تخطي');
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes(MARK)) return console.log('patch: mindcraft.js متعدّل قبل كده ✅');
  const needle = 'settings.minecraft_version = server.version;';
  if (!s.includes(needle)) return console.log('⚠️ patch: مش لاقي المكان المناسب في mindcraft.js (Mindcraft اتغيّر؟)');
  s = s.replace(
    needle,
    `${needle}\n            ${MARK}\n            // لازم نعيد تسجيل الإعدادات في MindServer، لأن البوت بيقراها من هناك مش من النسخة المحلية\n            registerAgent(settings, viewer_port);`,
  );
  fs.writeFileSync(file, s);
  console.log('patch: اتعدّل mindcraft.js (تسجيل الإصدار الصح للبوت) ✅');
}

// ---------------------------------------------------------------
// 3) mcdata.js — ⭐ السبب الحقيقي لخطأ "Server version '26.1.2' is not supported" ⭐
//    في Mindcraft الأصلي: `let mc_version = settings.minecraft_version;` بتتنفّذ وقت تحميل الملف،
//    ووقتها settings لسه فاضية (بتتملي بعد الاتصال بـ MindServer) => mc_version = undefined
//    => initBot بيمسح options.version => minecraft-protocol autoVersion بيعمل ping ويقرأ 26.1.2 ويقع.
//    الحل: نقرأ الإصدار من settings وقت initBot، ولو لسه auto نستخدم إصدار ثابت (مش autoVersion أبدًا).
// ---------------------------------------------------------------
const MARK3 = '// AIBOT2-PATCH-3';

function patchMcdata() {
  const file = 'mindcraft/src/utils/mcdata.js';
  if (!fs.existsSync(file)) return console.log('patch: mcdata.js مش موجود، تخطي');
  let s = fs.readFileSync(file, 'utf8');
  if (s.includes(MARK3)) return console.log('patch: mcdata.js متعدّل قبل كده ✅');
  const needle = 'export function initBot(username) {';
  if (!s.includes(needle)) return console.log('⚠️ patch: مش لاقي initBot في mcdata.js (Mindcraft اتغيّر؟)');
  s = s.replace(
    needle,
    `${needle}
    ${MARK3}
    // الإعدادات بتوصل بعد تحميل الملف، فلازم نقراها هنا مش وقت الاستيراد
    {
        const v = settings.minecraft_version;
        if (v && v !== 'auto') mc_version = String(v);
        else if (!mc_version || mc_version === 'auto')
            mc_version = process.env.MC_DEFAULT_VERSION || '1.21.1'; // ما نسيبش autoVersion يعمل ping (بيفشل مع 26.x)
        console.log(\`[aibot2] initBot → client version \${mc_version}\`);
    }`,
  );
  fs.writeFileSync(file, s);
  console.log('patch: اتعدّل mcdata.js (إصلاح الإصدار الفاضي → autoVersion) ✅');
}

patchOllama();
patchMcServer();
patchMindcraft();
patchMcdata();
