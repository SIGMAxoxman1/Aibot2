#!/usr/bin/env bash
# تجهيز مكتبات النظام + Mindcraft + الجسر + Ollama + لوحة التحكم
set -euo pipefail

cd "$(dirname "$0")/.."

SUDO=""
if [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
  SUDO="sudo"
fi

echo "▶ [1/6] مكتبات النظام"
if command -v apt-get >/dev/null 2>&1; then
  $SUDO apt-get update -y -qq || true
  $SUDO DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends \
    build-essential python3 curl git zstd ca-certificates \
    libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev \
    libgl1-mesa-dev libgles2-mesa-dev libosmesa6-dev libxi-dev \
    libxinerama-dev libxrandr-dev xvfb xauth \
    >/dev/null || echo "⚠️ بعض مكتبات النظام ما اتثبتتش — هكمل"
fi

echo "▶ [2/6] تحميل Mindcraft الأصلي"
if [ ! -d mindcraft/.git ]; then
  git clone --depth 1 https://github.com/mindcraft-bots/mindcraft.git mindcraft
else
  # الباتشات القديمة بتعمل تعارض مع pull → نرجّع الملفات الأصلية ونعيد تطبيق الباتش بعد كده
  git -C mindcraft reset --hard -q || true
  git -C mindcraft pull --ff-only || true
fi

echo "▶ [3/6] تثبيت حزم Mindcraft"
cd mindcraft

# يوجد patch في Mindcraft مخصص لـ mineflayer 4.33.0.
# تثبيت إصدار أحدث مثل 4.39.0 يجعل patch-package يفشل.
npm pkg set "dependencies.mineflayer=4.33.0"

npm install --omit=optional --no-audit --no-fund

cd ..
node scripts/patch-mindcraft.mjs

echo "▶ [4/6] تثبيت حزم الجسر (Bridge)"
(
  cd bridge
  npm install --no-audit --no-fund
)

echo "▶ [5/6] تثبيت Ollama (آخر إصدار)"
if ! command -v ollama >/dev/null 2>&1; then
  curl -fsSL https://ollama.com/install.sh | $SUDO sh \
    || curl -fsSL https://ollama.com/install.sh | sh
else
  echo "Ollama موجود: $(ollama --version 2>&1 | tail -n1)"
  curl -fsSL https://ollama.com/install.sh | $SUDO sh >/dev/null 2>&1 || true
fi

echo "▶ [6/6] بناء لوحة التحكم (اختياري)"
if [ ! -d dist ]; then
  npm install --no-audit --no-fund \
    && npm run build \
    || echo "⚠️ بناء اللوحة فشل — مش مشكلة، تقدر تستخدم GitHub Pages"
fi

echo "✅ التجهيز خلص. شغّل: bash scripts/start.sh"