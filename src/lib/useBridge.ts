import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type {
  AgentState,
  AgentStatus,
  BridgeInfo,
  ChatMsg,
  ConnState,
  JoinOptions,
  LogEntry,
  OllamaStatus,
  PullProgress,
} from "./types";

export const DEFAULT_JOIN: JoinOptions = {
  host: "",
  port: 25565,
  name: "Andy",
  model: "",
  mode: "assistant",
  version: "auto",
  auth: "offline",
  coding: false,
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function guessRepo(): string {
  const { hostname, pathname } = window.location;
  if (hostname.endsWith(".github.io")) {
    const owner = hostname.replace(".github.io", "");
    const repo = pathname.split("/").filter(Boolean)[0];
    return repo ? `${owner}/${repo}` : "";
  }
  return "";
}

export function defaultBridgeUrl(): string {
  const { hostname, origin, protocol } = window.location;
  if (hostname.endsWith(".github.io") || protocol === "file:") return "";
  if (hostname.endsWith(".app.github.dev") || ["localhost", "127.0.0.1"].includes(hostname)) return origin;
  return "";
}

export function useBridge() {
  const [settings, setSettings] = useState(() =>
    load("mc-conn", { url: defaultBridgeUrl(), token: "", repo: guessRepo(), me: "Steve" }),
  );
  const [join, setJoin] = useState<JoinOptions>(() => load("mc-join", DEFAULT_JOIN));
  const [conn, setConn] = useState<ConnState>("idle");
  const [error, setError] = useState("");
  const [info, setInfo] = useState<BridgeInfo | null>(null);
  const [agents, setAgents] = useState<AgentStatus[]>([]);
  const [states, setStates] = useState<Record<string, AgentState>>({});
  const [ollama, setOllama] = useState<OllamaStatus | null>(null);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [pulls, setPulls] = useState<Record<string, PullProgress>>({});
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => localStorage.setItem("mc-conn", JSON.stringify(settings)), [settings]);
  useEffect(() => localStorage.setItem("mc-join", JSON.stringify(join)), [join]);

  const disconnect = useCallback(() => {
    socketRef.current?.removeAllListeners();
    socketRef.current?.disconnect();
    socketRef.current = null;
    setConn("idle");
    setAgents([]);
    setStates({});
  }, []);

  const connect = useCallback(
    (url: string, token: string) => {
      disconnect();
      const clean = url.trim().replace(/\/+$/, "");
      if (!clean || !token.trim()) {
        setError("اكتب رابط الجسر والتوكن");
        setConn("error");
        return;
      }
      setError("");
      setConn("connecting");
      const s = io(clean, {
        auth: { token: token.trim() },
        transports: ["websocket", "polling"],
        reconnectionDelay: 1500,
        timeout: 15000,
      });
      socketRef.current = s;

      s.on("connect", () => {
        setConn("connected");
        setError("");
      });
      s.on("connect_error", (e) => {
        setConn("error");
        setError(e.message === "unauthorized" ? "التوكن غلط" : `مقدرتش أوصل للجسر (${e.message})`);
      });
      s.on("disconnect", () => setConn("connecting"));
      s.on("snapshot", (d) => {
        setInfo(d.info);
        setAgents(d.agents);
        setStates(d.states);
        setOllama(d.ollama);
        setLogs(d.logs);
        setChat(d.chat);
        setJoin((j) => (j.model ? j : { ...j, model: d.info.defaultModel }));
      });
      s.on("bridge:info", (i) => setInfo(i));
      s.on("agents", (a) => setAgents(a));
      s.on("states", (st) => setStates(st));
      s.on("ollama", (o) => setOllama(o));
      s.on("chat", (m: ChatMsg) => setChat((c) => [...c.slice(-299), m]));
      s.on("chat:cleared", () => setChat([]));
      s.on("log", (l: LogEntry) => setLogs((x) => [...x.slice(-399), l]));
      s.on("ollama:pull", (p: PullProgress) => {
        setPulls((prev) => ({ ...prev, [p.model]: p }));
        if (p.done) {
          setTimeout(
            () =>
              setPulls((prev) => {
                const n = { ...prev };
                delete n[p.model];
                return n;
              }),
            p.error ? 8000 : 2500,
          );
        }
      });
    },
    [disconnect],
  );

  // اتصال تلقائي لو فيه بيانات محفوظة
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    if (settings.url && settings.token) connect(settings.url, settings.token);
    return () => {
      /* لا نفصل في StrictMode */
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = useCallback(<T = unknown>(event: string, payload?: unknown) => {
    return new Promise<{ ok: boolean; error?: string } & T>((resolve) => {
      const s = socketRef.current;
      if (!s?.connected) return resolve({ ok: false, error: "مش متوصل" } as { ok: boolean; error?: string } & T);
      s.emit(event, payload, (r: { ok: boolean; error?: string } & T) => resolve(r));
    });
  }, []);

  const discover = useCallback(async (repo: string) => {
    const r = repo.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(r)) throw new Error("اكتب اسم الريبو بالشكل owner/repo");
    const res = await fetch(`https://raw.githubusercontent.com/${r}/bridge-status/tunnel.json?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error("مفيش بوت شغّال دلوقتي (شغّل الـ Workflow الأول)");
    const j = (await res.json()) as { url: string | null };
    if (!j.url) throw new Error("البوت واقف حالياً — شغّل الـ Workflow من جديد");
    return j.url;
  }, []);

  return {
    settings,
    setSettings,
    join,
    setJoin,
    conn,
    error,
    info,
    agents,
    states,
    ollama,
    chat,
    logs,
    pulls,
    connect,
    disconnect,
    discover,
    emit,
  };
}

export type Bridge = ReturnType<typeof useBridge>;
