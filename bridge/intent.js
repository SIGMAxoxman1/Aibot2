// فهم الأوامر الطبيعية (عربي / إنجليزي) اللي ليها علاقة بالدخول والخروج من السيرفر
// أي رسالة تانية بتتبعت للبوت (Ollama) عشان يفهمها هو.

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeDigits(text) {
  return String(text).replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

const JOIN_RE = /(ادخل|إدخل|دخل|ادخلي|اتصل|اتصلي|انضم|تعال|روح|join|connect|enter|go to)/i;
const LEAVE_RE = /(اخرج|اطلع|اخرجي|افصل|اقفل|سيب|leave|disconnect|quit|exit)/i;
const SERVER_WORD_RE = /(السيرفر|سيرفر|الخادم|server)/i;
const HOST_RE =
  /((?:\d{1,3}\.){3}\d{1,3}|localhost|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,})(?::(\d{2,5}))?/i;
const PORT_RE = /(?:port|بورت|البورت|المنفذ)\s*[:=]?\s*(\d{2,5})/i;

/**
 * @returns {{type:'join', host:string, port:number} | {type:'leave'} | null}
 */
export function parseIntent(raw) {
  const text = normalizeDigits(raw || '').trim();
  if (!text || text.startsWith('!')) return null;

  const hostMatch = text.match(HOST_RE);
  if (hostMatch && JOIN_RE.test(text)) {
    let port = hostMatch[2] ? Number(hostMatch[2]) : null;
    if (!port) {
      const p = text.match(PORT_RE);
      if (p) port = Number(p[1]);
    }
    if (!port) port = 25565;
    if (port > 0 && port < 65536) {
      return { type: 'join', host: hostMatch[1].toLowerCase(), port };
    }
  }

  if (LEAVE_RE.test(text) && SERVER_WORD_RE.test(text) && text.length < 60) {
    return { type: 'leave' };
  }
  return null;
}
