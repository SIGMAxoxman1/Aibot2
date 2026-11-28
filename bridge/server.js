// Mindcraft Bridge
// ----------------
// - بيشغّل Mindcraft (بدون أي بوت في الأول)
// - بيكلم Ollama المحلي (مفيش API خارجي)
// - بيفتح Socket.IO محمي بـ Token عشان لوحة GitHub Pages تتحكم في البوت
import express from 'express';
import http from 'http';
import os from 'os';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import net from 'net';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { io as ioClient } from 'socket.io-client';
import { parseIntent } from './intent.js';
import { createBrain } from './brain.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const PORT = Number(process.env.BRIDGE_PORT || 8787);
const MS_PORT = Number(process.env.MINDSERVER_PORT || 8080);
const MC_DIR = path.resolve(ROOT, process.env.MINDCRAFT_DIR || 'mindcraft');
const OLLAMA_URL = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
const EMBED_MODEL = process.env.EMBED_MODEL || 'nomic-embed-text';
const START_TS = Date.now();

// ---------- النماذج المقترحة (كلها محلية على Ollama) ----------
const CATALOG = [
  { id: 'qwen3:30b', label: 'Qwen3 30B-A3B', note: 'الأقوى — MoE سريع على CPU — محتاج رام 32GB', ram: 24 },
  { id: 'gpt-oss:20b', label: 'GPT-OSS 20B', note: 'تفكير قوي — محتاج رام 16GB+', ram: 16 },
  { id: 'qwen3:14b', label: 'Qwen3 14B', note: 'قوي ومتوازن — رام 16GB+', ram: 16 },
  { id: 'qwen3:8b', label: 'Qwen3 8B', note: 'الافتراضي — ذكي وسريع نسبياً', ram: 8 },
  { id: 'sweaterdog/andy-4:micro-q8_0', label: 'Andy-4 (مخصص لـ Mindcraft)', note: 'متدرّب على ماين كرافت', ram: 10 },
  { id: 'qwen3:4b', label: 'Qwen3 4B', note: 'خفيف — الأنسب لـ GitHub Actions (بدون GPU)', ram: 4 },
  { id: 'qwen3:1.7b', label: 'Qwen3 1.7B', note: 'سريع جداً — للأجهزة الضعيفة', ram: 2 },
];

function hasGpu() {
  try {
    return fs.existsSync('/proc/driver/nvidia/version') || fs.existsSync('/dev/nvidiactl');
  } catch {
    return false;
  }
}

// Actions/Codespaces مفيهمش GPU: الموديل الكبير على 4 أنوية بياخد دقايق في الرد
// وساعتها Ollama بيعدّي مهلة الطلب (5 دقايق) والبوت بيقول "My brain disconnected".
// عشان كده الاختيار بيعتمد على الرام + عدد الأنوية + وجود GPU.
function recommendModel() {
  const gb = os.totalmem() / 1024 ** 3;
  const cpus = os.cpus().length;
  const gpu = hasGpu();
  if (gpu) {
    if (gb >= 28) return 'qwen3:14b';
    if (gb >= 14) return 'qwen3:8b';
    return 'qwen3:4b';
  }
  if (cpus >= 8 && gb >= 28) return 'qwen3:30b';
  if (cpus >= 8 && gb >= 14) return 'qwen3:8b';
  if (gb >= 6) return 'qwen3:4b';
  return 'qwen3:1.7b';
}
const DEFAULT_MODEL = process.env.MODEL || recommendModel();

// إصدارات بروتوكول بديلة نجرّبها تلقائيًا لو السيرفر رفض الإصدار (مثلاً سيرفر 26.2 والمكتبة بتدعم لحد 26.1)
const VERSION_CHAIN = (process.env.MC_FALLBACK_VERSIONS || '1.21.8,1.21.4,1.21.1,1.20.4,1.19.4')
  .split(',')
  .map((v) => v.trim())
  .filter(Boolean);
const VERSION_FAIL_RE =
  /Version Mismatch|No data available for version|outdated (client|server)|multiplayer\.disconnect\.(outdated|incompatible)|unsupported protocol|incompatible client|Server version .* is not supported|Unsupported protocol version/i;

// "العقل": شات مع الذكاء الاصطناعي من غير ما يدخل سيرفر
const brain = createBrain({
  ollamaUrl: OLLAMA_URL,
  historyFile: path.join(ROOT, '.brain-history.json'),
  log: (t) => pushLog('brain', t),
});
const BRAIN_NAME = 'AI';

// ---------- Token ----------
const tokenFile = path.join(ROOT, '.bridge-token');
let TOKEN = process.env.BRIDGE_TOKEN;
if (!TOKEN) {
  if (fs.existsSync(tokenFile)) TOKEN = fs.readFileSync(tokenFile, 'utf8').trim();
  if (!TOKEN) {
    TOKEN = crypto.randomBytes(9).toString('hex');
    try {
      fs.writeFileSync(tokenFile, TOKEN, { mode: 0o600 });
    } catch {
      /* ignore */
    }
  }
}

// ---------- الحالة ----------
const logs = [];
const chat = [];
let agents = [];
let states = {};
let ollama = { running: false, version: null, models: [], loaded: [] };
const pulls = new Map();
let msConnected = false;
let mcProc = null;
let shuttingDown = false;
let chatId = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stripAnsi = (s) => s.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');

// ---------- Express + Socket.IO ----------
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  maxHttpBufferSize: 1e6,
});

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.get('/health', (_req, res) =>
  res.json({
    ok: true,
    name: 'mindcraft-bridge',
    uptime: Math.round((Date.now() - START_TS) / 1000),
    mindserver: msConnected,
    ollama: ollama.running,
    agents: agents.map((a) => ({ name: a.name, in_game: a.in_game })),
  }),
);
// جاهز فعلاً = MindServer متوصل + Ollama شغال (الـ Workflow بيستنى ده)
app.get('/ready', (_req, res) => {
  const ready = msConnected && ollama.running;
  res.status(ready ? 200 : 503).json({ ready, mindserver: msConnected, ollama: ollama.running });
});
const distDir = path.join(ROOT, 'dist');
if (fs.existsSync(distDir)) app.use(express.static(distDir));

io.use((socket, next) => {
  const t = String(socket.handshake.auth?.token || '');
  const a = Buffer.from(t);
  const b = Buffer.from(TOKEN);
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return next();
  next(new Error('unauthorized'));
});

function pushLog(source, text) {
  for (const line of stripAnsi(String(text)).split(/\r?\n/)) {
    if (!line.trim()) continue;
    const entry = { ts: Date.now(), source, text: line.slice(0, 600) };
    logs.push(entry);
    if (logs.length > 400) logs.shift();
    console.log(`[${source}] ${entry.text}`); // يظهر في bridge.log عشان تشخيص الـ Workflow
    io.emit('log', entry);
    if (source === 'mindcraft') onMindcraftLine(entry.text);
  }
}

function pushChat(role, text, extra = {}) {
  const msg = { id: ++chatId, ts: Date.now(), role, text: String(text), ...extra };
  chat.push(msg);
  if (chat.length > 300) chat.shift();
  io.emit('chat', msg);
  return msg;
}

function bridgeInfo() {
  return {
    version: '1.0.0',
    uptime: Math.round((Date.now() - START_TS) / 1000),
    ramGb: Math.round(os.totalmem() / 1024 ** 3),
    cpus: os.cpus().length,
    recommended: recommendModel(),
    defaultModel: DEFAULT_MODEL,
    embedModel: EMBED_MODEL,
    catalog: CATALOG,
    mindserver: msConnected,
    brain: { ready: brainReady, model: brainModel },
    env: process.env.CODESPACES ? 'codespaces' : process.env.GITHUB_ACTIONS ? 'actions' : 'local',
  };
}

// ---------- Mindcraft (عملية فرعية) ----------
// ⚠️ MindServer بيعمل listen على 'localhost' بس. في Node 18+ ده بيتحول غالباً لـ ::1 (IPv6)
// والاتصال بـ 127.0.0.1 بيترفض => "MindServer لسه مش جاهز" للأبد.
// الحل: (1) نشغّل Mindcraft بـ ipv4first عشان يربط على 127.0.0.1
//       (2) والجسر نفسه بيجرب IPv4 و IPv6 ويتصل بالعنوان اللي شغال فعلاً.
let mcStartedAt = 0;
let mcRestarts = 0;

function startMindcraft() {
  if (!fs.existsSync(path.join(MC_DIR, 'main.js'))) {
    pushLog('bridge', `⚠️ مجلد mindcraft مش موجود في ${MC_DIR} — شغّل scripts/setup.sh الأول`);
    return;
  }
  pushLog('bridge', 'تشغيل Mindcraft...');
  mcStartedAt = Date.now();
  const nodeOpts = `${process.env.NODE_OPTIONS || ''} --dns-result-order=ipv4first`.trim();
  mcProc = spawn(process.execPath, ['main.js'], {
    cwd: MC_DIR,
    env: {
      ...process.env,
      NODE_OPTIONS: nodeOpts,
      SETTINGS_JSON: JSON.stringify({ auto_open_ui: false, profiles: [], mindserver_port: MS_PORT }),
    },
  });
  mcProc.stdout.on('data', (d) => pushLog('mindcraft', d));
  mcProc.stderr.on('data', (d) => pushLog('mindcraft', d));
  mcProc.on('error', (e) => pushLog('bridge', `❌ فشل تشغيل Mindcraft: ${e.message}`));
  mcProc.on('exit', (code) => {
    pushLog('bridge', `Mindcraft وقف (code ${code})`);
    mcProc = null;
    if (Date.now() - mcStartedAt < 15000) mcRestarts++;
    else mcRestarts = 0;
    if (!shuttingDown) setTimeout(startMindcraft, Math.min(3000 * (mcRestarts + 1), 30000));
  });
}

// ---------- الاتصال بـ MindServer ----------
let ms = null;
let msHost = null;

function probePort(host, port, timeout = 1500) {
  return new Promise((resolve) => {
    const sock = net.connect({ host, port });
    const done = (ok) => {
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(timeout, () => done(false));
    sock.once('connect', () => done(true));
    sock.once('error', () => done(false));
  });
}

async function findMindServerHost() {
  for (const h of ['127.0.0.1', '::1']) {
    if (await probePort(h, MS_PORT)) return h;
  }
  return null;
}

function attachMindServer(host) {
  const url = `http://${host.includes(':') ? `[${host}]` : host}:${MS_PORT}`;
  pushLog('bridge', `بتصل بـ MindServer على ${url}`);
  ms = ioClient(url, { reconnection: true, reconnectionDelay: 1500, reconnectionDelayMax: 5000 });
  ms.on('connect', () => {
    msConnected = true;
    ms.emit('listen-to-agents');
    io.emit('bridge:info', bridgeInfo());
    pushLog('bridge', 'اتوصلت بـ MindServer ✅');
    maybeAutoJoin();
  });
  ms.on('disconnect', () => {
    msConnected = false;
    agents = [];
    states = {};
    io.emit('agents', agents);
    io.emit('bridge:info', bridgeInfo());
  });
  ms.on('agents-status', (list) => {
    agents = list || [];
    if (agents.some((a) => a.in_game)) joinCtx = null; // دخل بنجاح
    io.emit('agents', agents);
  });
  ms.on('state-update', (s) => {
    states = s || {};
    io.emit('states', states);
  });
  ms.on('bot-output', (agent, message) => {
    pushChat('bot', message, { agent });
  });
}

async function connectMindServer() {
  let warned = 0;
  while (!shuttingDown) {
    const host = await findMindServerHost();
    if (host) {
      msHost = host;
      attachMindServer(host);
      return;
    }
    if (warned++ % 10 === 0) pushLog('bridge', `مستني MindServer على بورت ${MS_PORT} ...`);
    await sleep(1500);
  }
}

async function waitForMindServer(timeoutMs = 90000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (ms?.connected) return true;
    await sleep(500);
  }
  return false;
}

// ---------- Ollama ----------
async function ollamaFetch(p, opts) {
  const res = await fetch(OLLAMA_URL + p, opts);
  if (!res.ok) throw new Error(`Ollama ${p} → ${res.status}`);
  return res;
}

async function refreshOllama() {
  try {
    const [v, tags, ps] = await Promise.all([
      ollamaFetch('/api/version').then((r) => r.json()),
      ollamaFetch('/api/tags').then((r) => r.json()),
      ollamaFetch('/api/ps').then((r) => r.json()),
    ]);
    ollama = {
      running: true,
      version: v.version,
      models: (tags.models || []).map((m) => ({ name: m.name, size: m.size })),
      loaded: (ps.models || []).map((m) => ({ name: m.name, size: m.size, vram: m.size_vram })),
    };
  } catch {
    ollama = { running: false, version: null, models: [], loaded: [] };
  }
  io.emit('ollama', ollama);
  return ollama;
}
setInterval(refreshOllama, 8000);
refreshOllama();

const norm = (m) => (m.includes(':') ? m : `${m}:latest`);
const hasModel = (m) => ollama.models.some((x) => norm(x.name) === norm(m));

function pullModel(model) {
  if (pulls.has(model)) return pulls.get(model);
  const p = (async () => {
    pushLog('ollama', `تحميل الموديل ${model} ...`);
    pushChat('system', `⬇️ بحمّل الموديل ${model} (أول مرة بس)...`);
    const res = await ollamaFetch('/api/pull', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, stream: true }),
    });
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let lastEmit = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        try {
          const j = JSON.parse(line);
          if (j.error) throw new Error(j.error);
          const now = Date.now();
          if (now - lastEmit > 400 || j.status === 'success') {
            lastEmit = now;
            io.emit('ollama:pull', { model, status: j.status, completed: j.completed || 0, total: j.total || 0 });
          }
        } catch (e) {
          if (e.message && !(e instanceof SyntaxError)) throw e;
        }
      }
    }
    io.emit('ollama:pull', { model, status: 'success', completed: 1, total: 1, done: true });
    pushLog('ollama', `✅ الموديل ${model} جاهز`);
    await refreshOllama();
  })()
    .catch((e) => {
      io.emit('ollama:pull', { model, status: 'error', error: e.message, done: true });
      pushLog('ollama', `❌ فشل تحميل ${model}: ${e.message}`);
      throw e;
    })
    .finally(() => pulls.delete(model));
  pulls.set(model, p);
  return p;
}

// تحميل الموديل في الرام قبل أول رسالة (أول تحميل على CPU بياخد وقت)
async function warmModel(model) {
  try {
    pushLog('ollama', `تسخين الموديل ${model} ...`);
    const t0 = Date.now();
    await ollamaFetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt: 'hi', stream: false, keep_alive: '60m', think: false, options: { num_predict: 1 } }),
      signal: AbortSignal.timeout(5 * 60 * 1000),
    });
    pushLog('ollama', `✅ الموديل ${model} اتحمّل في الرام (${Math.round((Date.now() - t0) / 1000)}s)`);
  } catch (e) {
    pushLog('ollama', `⚠️ تسخين ${model} فشل: ${e.message}`);
  }
}

async function ensureModel(model) {
  await refreshOllama();
  if (!ollama.running) throw new Error('Ollama مش شغال — شغّله بـ: ollama serve');
  if (!hasModel(model)) await pullModel(model);
}

// ---------- إنشاء / حذف البوت ----------
const cleanName = (n) => (String(n || 'Andy').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) || 'Andy');
const THINKING_RE = /qwen3|deepseek-r1|deepseek-v3\.1/i;

function buildProfile(name, model) {
  // num_predict بيمنع الرد الطويل جداً (على CPU كل توكن غالي)
  const params = { keep_alive: '60m', options: { num_ctx: 8192, temperature: 0.6, num_predict: 768 } };
  if (THINKING_RE.test(model)) params.think = false; // أسرع بكتير على CPU
  return {
    name,
    model: { api: 'ollama', model, url: OLLAMA_URL, params },
    embedding: { api: 'ollama', model: EMBED_MODEL, url: OLLAMA_URL },
  };
}

function emitCreate(settings) {
  return new Promise((resolve) => {
    if (!ms) return resolve({ success: false, error: 'MindServer مش متوصل' });
    const t = setTimeout(() => resolve({ success: false, error: 'انتهى الوقت وانا مستني MindServer' }), 60000);
    ms.emit('create-agent', settings, (r) => {
      clearTimeout(t);
      resolve(r || { success: false, error: 'مفيش رد' });
    });
  });
}

// ---------- اكتشاف رفض الإصدار وتجربة إصدار بديل تلقائيًا ----------
let joinCtx = null; // { o, tried:Set, retrying, lastRetryAt }
let brainReady = false;
let brainModel = null;

function onMindcraftLine(line) {
  if (!joinCtx) return;
  const m = line.match(/\[aibot2\] client-version=(\S+)/);
  if (m) {
    joinCtx.tried.add(m[1]);
    return;
  }
  if (VERSION_FAIL_RE.test(line)) tryNextVersion(line).catch((e) => pushLog('bridge', `⚠️ إعادة المحاولة فشلت: ${e.message}`));
}

async function tryNextVersion(reason) {
  const ctx = joinCtx;
  if (!ctx || ctx.retrying || Date.now() - ctx.lastRetryAt < 8000) return;
  ctx.retrying = true;
  ctx.lastRetryAt = Date.now();
  try {
    const next = VERSION_CHAIN.find((v) => !ctx.tried.has(v));
    const name = ctx.o.name;
    if (!next) {
      leaveBot(name);
      joinCtx = null;
      pushChat(
        'system',
        `❌ السيرفر ${ctx.o.host} رفض كل إصدارات البروتوكول اللي جرّبتها (${[...ctx.tried].join(', ')}). غالباً السيرفر على إصدار جديد جداً ومفيهوش ViaVersion. وقفت المحاولات — تقدر تكلّم الذكاء الاصطناعي عادي في الشات من غير سيرفر.`,
      );
      pushLog('bridge', `كل الإصدارات اتجرّبت وفشلت: ${reason}`);
      return;
    }
    ctx.tried.add(next);
    pushChat('system', `🔁 السيرفر رفض الإصدار — بجرّب بروتوكول ${next} ...`);
    pushLog('bridge', `retry join with version ${next} (${reason.slice(0, 120)})`);
    ms?.emit('destroy-agent', name);
    await sleep(3000);
    await joinBot({ ...ctx.o, version: next, _retry: true });
  } finally {
    ctx.retrying = false;
  }
}

async function joinBot(o = {}) {
  if (!ms?.connected) {
    pushChat('system', '⏳ MindServer بيجهز، بستناه...');
    const ok = await waitForMindServer(90000);
    if (!ok) {
      throw new Error(
        'MindServer مش بيرد بعد 90 ثانية. شوف تبويب السجلات (mindcraft) — غالباً Mindcraft مش متثبت أو بيقع أول ما يشتغل.',
      );
    }
  }
  const name = cleanName(o.name);
  const host = String(o.host || '').trim();
  const port = Number(o.port || 25565);
  if (!host) throw new Error('لازم تكتب IP أو عنوان السيرفر');
  const model = String(o.model || DEFAULT_MODEL).trim();

  await ensureModel(model);
  await ensureModel(EMBED_MODEL).catch((e) => pushLog('bridge', `تحذير: الـ embedding مش متاح (${e.message})`));

  warmModel(model).catch(() => {});

  if (agents.some((a) => a.name === name)) {
    ms?.emit('destroy-agent', name);
    await sleep(2500);
  }

  // سياق الدخول: بنفتكر الإصدارات اللي جرّبناها عشان نجرّب غيرها لو السيرفر رفض
  if (!o._retry) joinCtx = { o: { ...o, name, host, port, model }, tried: new Set(), retrying: false, lastRetryAt: 0 };
  if (joinCtx && o.version && o.version !== 'auto') joinCtx.tried.add(String(o.version));

  const settings = {
    profile: buildProfile(name, model),
    minecraft_version: o.version && o.version !== 'auto' ? String(o.version) : 'auto',
    host,
    port,
    auth: o.auth === 'microsoft' ? 'microsoft' : 'offline',
    base_profile: ['survival', 'assistant', 'creative', 'god_mode'].includes(o.mode) ? o.mode : 'assistant',
    load_memory: true,
    init_message: 'Say a very short hello (Arabic is fine) and tell me your name.',
    language: 'en',
    chat_ingame: true,
    allow_insecure_coding: !!o.coding,
    max_messages: 20,
    spawn_timeout: 90,
  };

  pushChat('system', `🚪 ${name} بيدخل ${host}:${port} بموديل ${model} ...`);
  pushLog('bridge', `join ${name} → ${host}:${port} (${model})`);
  const res = await emitCreate(settings);
  if (!res.success) throw new Error(res.error || 'فشل إنشاء البوت');
  return { name, host, port, model };
}

function leaveBot(name) {
  const targets = name ? [cleanName(name)] : agents.map((a) => a.name);
  for (const n of targets) ms?.emit('destroy-agent', n);
  return targets;
}

function pickAgent(name) {
  if (name && agents.some((a) => a.name === name)) return name;
  return (agents.find((a) => a.in_game) || agents[0])?.name || null;
}

// رسالة تبدأ بـ ai: أو /ai أو @ai تروح للعقل حتى لو البوت جوه اللعبة
const FORCE_BRAIN_RE = /^\s*(?:\/?ai|\/?brain|@ai)\s*[:：,،]?\s+/i;

async function askBrain({ text, from, model, inGame }) {
  const useModel = String(model || DEFAULT_MODEL).trim();
  let slow = setTimeout(() => pushChat('system', '💭 بفكر... (الموديل على CPU ممكن ياخد شوية)'), 6000);
  try {
    await ensureModel(useModel);
    const reply = await brain.chat({ text, model: useModel, botName: BRAIN_NAME, inGame, from });
    brainReady = true;
    brainModel = useModel;
    pushChat('bot', reply, { agent: BRAIN_NAME });
    return { ok: true, brain: true };
  } catch (e) {
    const msg = e?.name === 'TimeoutError' ? 'الموديل اتأخر جداً في الرد' : e.message;
    pushChat('system', `❌ العقل مردش: ${msg}`);
    return { ok: false, error: msg };
  } finally {
    clearTimeout(slow);
  }
}

async function handleSay({ name, message, from, opts }) {
  let text = String(message || '').trim().slice(0, 500);
  if (!text) return { ok: false, error: 'رسالة فاضية' };
  const sender = cleanName(from || 'ADMIN');
  pushChat('user', text, { from: sender });

  const forced = FORCE_BRAIN_RE.test(text);
  if (forced) text = text.replace(FORCE_BRAIN_RE, '').trim() || text;

  const intent = forced ? null : parseIntent(text);
  if (intent?.type === 'join') {
    try {
      const r = await joinBot({ ...(opts || {}), host: intent.host, port: intent.port, name: name || opts?.name });
      pushChat('system', `تمام! بحاول ادخل ${r.host}:${r.port} ... (تقدر تكمّل كلامك معايا هنا في الأثناء)`);
      return { ok: true, intent: 'join' };
    } catch (e) {
      pushChat('system', `❌ ${e.message}`);
      return { ok: false, error: e.message };
    }
  }
  if (intent?.type === 'leave') {
    const left = leaveBot(pickAgent(name));
    joinCtx = null;
    pushChat('system', left.length ? `👋 خرّجت ${left.join(', ')} من السيرفر — لسه موجود معاك هنا في الشات` : 'مفيش بوت شغال أصلاً');
    return { ok: true, intent: 'leave' };
  }

  const target = pickAgent(name);
  const agent = agents.find((a) => a.name === target);

  // البوت جوه اللعبة → الرسالة تروح له (إلا لو طلبت العقل صراحةً)
  if (agent?.in_game && !forced) {
    ms?.emit('send-message', target, { from: sender, message: text });
    return { ok: true };
  }

  // غير كده (مفيش بوت / لسه بيدخل / السيرفر رافضه) → الذكاء الاصطناعي بيرد مباشرة
  return askBrain({ text, from: sender, model: opts?.model, inGame: !!agent?.in_game });
}

// ---------- تشغيل العقل تلقائيًا (دايمًا شغال حتى من غير سيرفر) ----------
async function bootBrain() {
  while (!shuttingDown) {
    await refreshOllama();
    if (ollama.running) break;
    await sleep(5000);
  }
  try {
    await ensureModel(DEFAULT_MODEL);
    await warmModel(DEFAULT_MODEL);
    brainModel = DEFAULT_MODEL;
    brainReady = true;
    pushLog('brain', `🧠 العقل جاهز (${DEFAULT_MODEL}) — تقدر تكلّمه من غير سيرفر`);
    io.emit('bridge:info', bridgeInfo());
  } catch (e) {
    pushLog('brain', `⚠️ تجهيز العقل فشل: ${e.message} (هيتجهز أول رسالة)`);
  }
  // إبقاء الموديل في الرام
  setInterval(() => {
    if (ollama.running && brainReady) warmModel(brainModel || DEFAULT_MODEL).catch(() => {});
  }, 20 * 60 * 1000);
}

// ---------- دخول تلقائي (للـ Workflow) ----------
let autoJoined = false;
let autoJoining = false;
async function maybeAutoJoin() {
  if (autoJoined || autoJoining || !process.env.MC_HOST) return;
  autoJoining = true;
  await sleep(1500);
  for (let attempt = 1; attempt <= 5 && !shuttingDown; attempt++) {
    try {
      await joinBot({
        host: process.env.MC_HOST,
        port: process.env.MC_PORT || 25565,
        name: process.env.BOT_NAME || 'Andy',
        model: DEFAULT_MODEL,
        mode: process.env.BOT_MODE || 'assistant',
        version: process.env.MC_VERSION || 'auto',
      });
      autoJoined = true;
      break;
    } catch (e) {
      pushLog('bridge', `auto-join محاولة ${attempt}/5 فشلت: ${e.message}`);
      await sleep(10000 * attempt);
    }
  }
  autoJoining = false;
}

// ---------- أحداث لوحة التحكم ----------
io.on('connection', (socket) => {
  pushLog('bridge', `لوحة تحكم اتوصلت (${socket.handshake.address})`);
  socket.emit('snapshot', {
    info: bridgeInfo(),
    agents,
    states,
    ollama,
    logs: logs.slice(-150),
    chat: chat.slice(-150),
  });

  const wrap = (fn) => async (payload, ack) => {
    try {
      const r = await fn(payload);
      ack?.({ ok: true, ...(r || {}) });
    } catch (e) {
      pushChat('system', `❌ ${e.message}`);
      ack?.({ ok: false, error: e.message });
    }
  };

  socket.on('bot:join', wrap((o) => joinBot(o)));
  socket.on('bot:leave', wrap((name) => ({ left: leaveBot(name) })));
  socket.on('bot:say', wrap((p) => handleSay(p || {})));
  socket.on(
    'bot:stop',
    wrap((name) => {
      const t = pickAgent(name);
      if (t) ms?.emit('send-message', t, { from: 'ADMIN', message: '!stop' });
    }),
  );
  socket.on(
    'bot:restart',
    wrap((name) => {
      const t = pickAgent(name);
      if (t) ms?.emit('restart-agent', t);
    }),
  );
  socket.on('ollama:pull', wrap((model) => pullModel(String(model))));
  socket.on('ollama:refresh', wrap(() => refreshOllama()));
  socket.on(
    'bridge:restart-mindcraft',
    wrap(() => {
      if (mcProc) mcProc.kill('SIGTERM');
    }),
  );
  socket.on('chat:clear', () => {
    chat.length = 0;
    brain.clear();
    io.emit('chat:cleared');
  });
});

// ---------- تشغيل ----------
server.listen(PORT, '0.0.0.0', () => {
  const base =
    process.env.CODESPACE_NAME && process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
      ? `https://${process.env.CODESPACE_NAME}-${PORT}.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`
      : `http://localhost:${PORT}`;
  console.log('\n==============================================');
  console.log(' 🤖 Mindcraft Bridge شغّال');
  console.log(` 🌐 الرابط  : ${base}`);
  console.log(` 🔑 التوكن  : ${TOKEN}`);
  console.log(` 🧠 الموديل : ${DEFAULT_MODEL}`);
  console.log('==============================================\n');
});

startMindcraft();
connectMindServer();
bootBrain();

function shutdown() {
  shuttingDown = true;
  try {
    mcProc?.kill('SIGTERM');
  } catch {
    /* ignore */
  }
  setTimeout(() => process.exit(0), 1500);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
