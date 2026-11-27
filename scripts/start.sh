#!/usr/bin/env bash
# تشغيل Ollama + تحميل الموديل + تشغيل الجسر (وبالتالي Mindcraft)
cd "$(dirname "$0")/.."

export OLLAMA_HOST="${OLLAMA_HOST:-127.0.0.1:11434}"
export OLLAMA_KEEP_ALIVE="${OLLAMA_KEEP_ALIVE:-60m}"
export OLLAMA_CONTEXT_LENGTH="${OLLAMA_CONTEXT_LENGTH:-8192}"
export OLLAMA_NUM_PARALLEL="${OLLAMA_NUM_PARALLEL:-1}"
export OLLAMA_MAX_LOADED_MODELS="${OLLAMA_MAX_LOADED_MODELS:-2}"
EMBED_MODEL="${EMBED_MODEL:-nomic-embed-text}"
export EMBED_MODEL

# اختيار الموديل حسب الرام (إلا لو انت حددته بـ MODEL)
if [ -z "${MODEL:-}" ]; then
  RAM_GB=$(awk '/MemTotal/ {print int($2/1024/1024)}' /proc/meminfo 2>/dev/null || echo 8)
  if   [ "$RAM_GB" -ge 28 ]; then MODEL="qwen3:30b"
  elif [ "$RAM_GB" -ge 14 ]; then MODEL="qwen3:8b"
  else MODEL="qwen3:4b"; fi
  echo "🧠 الرام ${RAM_GB}GB → الموديل: $MODEL"
fi
export MODEL

# 1) Ollama
if ! curl -sf "http://${OLLAMA_HOST}/api/version" >/dev/null 2>&1; then
  echo "▶ تشغيل Ollama..."
  nohup ollama serve > ollama.log 2>&1 &
  for _ in $(seq 1 40); do
    curl -sf "http://${OLLAMA_HOST}/api/version" >/dev/null 2>&1 && break
    sleep 1
  done
fi
echo "✅ Ollama: $(curl -s "http://${OLLAMA_HOST}/api/version")"

# 2) تحميل الموديلات (مرة واحدة)
if [ -z "${SKIP_PULL:-}" ]; then
  ollama pull "$MODEL" || echo "⚠️ فشل تحميل $MODEL — تقدر تحمّله من اللوحة"
  ollama pull "$EMBED_MODEL" || echo "⚠️ فشل تحميل $EMBED_MODEL"
fi

# 3) في Codespaces: خلي البورت عام عشان لوحة GitHub Pages توصله (محمي بالتوكن)
if [ -n "${CODESPACE_NAME:-}" ] && command -v gh >/dev/null 2>&1; then
  ( sleep 10; gh codespace ports visibility "${BRIDGE_PORT:-8787}:public" -c "$CODESPACE_NAME" >/dev/null 2>&1 \
      && echo "🌍 البورت بقى Public" || echo "⚠️ خلّي البورت 8787 Public يدوي من تبويب PORTS" ) &
fi

# 4) الجسر (بيشغّل Mindcraft بنفسه)
exec node bridge/server.js
