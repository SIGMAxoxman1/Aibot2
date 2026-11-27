# 🤖 بوت ماين كرافت — Mindcraft + Ollama

بوت ماين كرافت بيفهمك بالعربي ويعمل اللي تطلبه، شغّال على **[Mindcraft](https://github.com/mindcraft-bots/mindcraft)** مع **Ollama** (ذكاء اصطناعي محلي بالكامل — **مفيش أي API خارجي ولا مفاتيح**).

```
لوحة التحكم (GitHub Pages)  ──►  Bridge (Socket.IO + Token)  ──►  Mindcraft  ──►  سيرفر ماين كرافت
                                         │
                                         └──────────────────────►  Ollama (محلي)
```

## الملفات

| المسار | الوظيفة |
|---|---|
| `src/` | لوحة التحكم (React) اللي بتتنشر على GitHub Pages |
| `bridge/` | الجسر: بيشغّل Mindcraft ويربطه باللوحة (محمي بتوكن) |
| `scripts/setup.sh` | بيثبّت Mindcraft + آخر Ollama + كل الحزم |
| `scripts/start.sh` | بيشغّل Ollama ويحمّل الموديل ويشغّل الجسر |
| `.devcontainer/` | إعداد Codespace (تشغيل تلقائي) |
| `.github/workflows/bot.yml` | تشغيل البوت على GitHub Actions + نفق عام |
| `.github/workflows/pages.yml` | نشر اللوحة على GitHub Pages |

## 1) نشر اللوحة (GitHub Pages)

1. ارفع المشروع على ريبو **Public** على GitHub (فرع `main`).
2. `Settings ← Pages ← Source: GitHub Actions`.
3. بعد أول push هتلاقي اللوحة على: `https://USERNAME.github.io/REPO/`

## 2) تشغيل البوت

### أ) على Codespace (الأسهل)
1. `Code ← Codespaces ← Create codespace` (اختار **4-core** أو أكبر؛ **8-core/32GB** يشغّل الموديل الأقوى).
2. استنى `scripts/setup.sh` يخلص (أول مرة بياخد كام دقيقة). البوت والجسر بيشتغلوا تلقائيًا بعدها.
3. التوكن: `cat .bridge-token` (أو عرّف Codespaces Secret اسمه `BRIDGE_TOKEN`).
4. من تبويب **PORTS** تأكد إن بورت `8787` **Public** وانسخ رابطه.
5. افتح اللوحة، حط الرابط والتوكن ← **اتصال**.

لو وقف: `bash scripts/start.sh`

### ب) على GitHub Workflow
1. `Settings ← Secrets and variables ← Actions ← New secret` اسمه `BRIDGE_TOKEN` (أي كلمة سر طويلة).
2. `Actions ← Run Minecraft Bot ← Run workflow` (IP السيرفر اختياري).
3. الـ Workflow بيعمل نفق Cloudflare مجاني وبينشر رابطه تلقائيًا في فرع `bridge-status`.
4. في اللوحة: اكتب `owner/repo` ← **اكتشاف** ← التوكن ← **اتصال**.

> الـ Workflow بيشتغل لحد ~6 ساعات، وبعدها شغّله تاني.

## 3) إزاي تكلّمه

- **من اللوحة:** اكتب في الشات بالعربي أو الإنجليزي.
- **قوله يدخل سيرفر:** اكتب في الشات «`ادخل السيرفر mc.example.com:25565`» (أو `join 1.2.3.4`) أو استخدم كارت «دخول سيرفر».
- **قوله يخرج:** «`اخرج من السيرفر`».
- **جوه اللعبة:** اكتب في شات ماين كرافت عادي، البوت بيرد.
  - لازم **اسمك في اللعبة** في اللوحة يطابق اسمك الحقيقي عشان أوامر زي «تعال عندي» تشتغل.

## 4) الموديلات (Ollama)

الاختيار تلقائي حسب الرام، وتقدر تغيّره من اللوحة:

| الرام | الموديل |
|---|---|
| 32GB+ | `qwen3:30b` (الأقوى — MoE سريع على CPU) |
| 16GB | `qwen3:8b` |
| أقل | `qwen3:4b` |

متاح كمان: `gpt-oss:20b`، `qwen3:14b`، و`sweaterdog/andy-4` (متدرّب خصيصًا لـ Mindcraft)، أو أي موديل من مكتبة Ollama.

⚠️ Codespaces/Actions **مفيهمش GPU**، فالموديلات بتشتغل على CPU. الموديلات الكبيرة أبطأ في الرد.

## 5) أمان

- الجسر محمي بتوكن؛ **ماتشاركوش**. لو الريبو عام، خلّي التوكن في Secret مش في الكود.
- «السماح بكتابة كود» **مقفول افتراضيًا**. ماتفعّلوش على سيرفرات عامة.
- Mindcraft بيدعم ماين كرافت Java فقط (لحد 1.21.x).
- الترجمة التلقائية متقفولة (`language: en`) عشان مفيش أي خدمة خارجية؛ الموديل نفسه بيفهم العربي.

## تطوير محلي

```bash
npm install && npm run dev        # اللوحة
bash scripts/setup.sh && bash scripts/start.sh   # البوت
```
