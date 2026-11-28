// Brain — شات مباشر مع الذكاء الاصطناعي (Ollama) من غير ما البوت يدخل أي سيرفر ماين كرافت.
// - بيحتفظ بذاكرة المحادثة (بتتحفظ في .brain-history.json)
// - الطلبات بتتنفّذ واحد ورا التاني (عشان CPU)
// - بيشيل <think>...</think> من الرد
import fs from 'fs';

const THINKING_RE = /qwen3|deepseek-r1|deepseek-v3\.1/i;
const MAX_HISTORY = 24; // عدد الرسائل المحفوظة (سؤال + رد)

export function createBrain({ ollamaUrl, historyFile, log = () => {} }) {
  let history = [];
  try {
    if (historyFile && fs.existsSync(historyFile)) {
      const j = JSON.parse(fs.readFileSync(historyFile, 'utf8'));
      if (Array.isArray(j)) history = j.slice(-MAX_HISTORY);
    }
  } catch {
    history = [];
  }

  const save = () => {
    if (!historyFile) return;
    try {
      fs.writeFileSync(historyFile, JSON.stringify(history.slice(-MAX_HISTORY)));
    } catch {
      /* ignore */
    }
  };

  let queue = Promise.resolve();

  function systemPrompt({ botName, inGame }) {
    return [
      `You are ${botName}, a friendly AI companion and Minecraft expert, running locally on Ollama.`,
      'Reply in the SAME language and dialect the user writes in (Arabic, Egyptian Arabic, English, ...). Keep answers short and useful.',
      'You can answer any question: Minecraft (crafting, redstone, mobs, commands, building, survival tips) and general topics.',
      inGame
        ? 'You are currently connected to a Minecraft server as a bot.'
        : 'You are NOT inside a Minecraft server right now, so you cannot perform in-game actions. If the user wants you to act in the game, tell them to write: «ادخل السيرفر IP:PORT» (for example: ادخل السيرفر mc.example.com:25565).',
      'Never invent that you did something in the game. Do not use markdown headings.',
    ].join('\n');
  }

  async function ask({ text, model, botName = 'Andy', inGame = false, from = 'Player' }) {
    const messages = [
      { role: 'system', content: systemPrompt({ botName, inGame }) },
      ...history.slice(-MAX_HISTORY),
      { role: 'user', content: `${from}: ${text}` },
    ];
    const body = {
      model,
      messages,
      stream: false,
      keep_alive: '60m',
      options: { num_ctx: 4096, temperature: 0.7, num_predict: 700 },
    };
    if (THINKING_RE.test(model)) body.think = false;

    const t0 = Date.now();
    const res = await fetch(`${ollamaUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10 * 60 * 1000),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      throw new Error(`Ollama /api/chat → ${res.status} ${t.slice(0, 160)}`);
    }
    const j = await res.json();
    let reply = String(j?.message?.content || '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/<think>[\s\S]*$/i, '')
      .trim();
    if (!reply) reply = '…';
    log(`brain رد في ${Math.round((Date.now() - t0) / 1000)}s (${model})`);

    history.push({ role: 'user', content: `${from}: ${text}` }, { role: 'assistant', content: reply });
    history = history.slice(-MAX_HISTORY);
    save();
    return reply;
  }

  return {
    /** بيرجّع الرد (بيتنفّذ بالدور) */
    chat(opts) {
      const run = queue.then(() => ask(opts));
      queue = run.catch(() => {});
      return run;
    },
    clear() {
      history = [];
      save();
    },
    get size() {
      return history.length;
    },
  };
}
