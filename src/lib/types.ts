export interface CatalogModel {
  id: string;
  label: string;
  note: string;
  ram: number;
}

export interface BridgeInfo {
  version: string;
  uptime: number;
  ramGb: number;
  cpus: number;
  recommended: string;
  defaultModel: string;
  embedModel: string;
  catalog: CatalogModel[];
  mindserver: boolean;
  env: 'codespaces' | 'actions' | 'local';
}

export interface AgentStatus {
  name: string;
  in_game: boolean;
  socket_connected: boolean;
  viewerPort?: number;
}

export interface AgentState {
  name: string;
  error?: string;
  gameplay?: {
    position: { x: number; y: number; z: number };
    dimension: string;
    gamemode: string;
    health: number;
    hunger: number;
    biome: string;
    weather: string;
    timeOfDay: number;
    timeLabel: string;
  };
  action?: { current: string; kind: string; isIdle: boolean };
  inventory?: {
    counts: Record<string, number>;
    stacksUsed: number;
    totalSlots: number;
    equipment: Record<string, string | null>;
  };
  nearby?: { humanPlayers: string[]; botPlayers: string[]; entityTypes: string[] };
}

export interface OllamaStatus {
  running: boolean;
  version: string | null;
  models: { name: string; size: number }[];
  loaded: { name: string; size: number; vram?: number }[];
}

export interface PullProgress {
  model: string;
  status: string;
  completed: number;
  total: number;
  done?: boolean;
  error?: string;
}

export interface ChatMsg {
  id: number;
  ts: number;
  role: 'user' | 'bot' | 'system';
  text: string;
  agent?: string;
  from?: string;
}

export interface LogEntry {
  ts: number;
  source: string;
  text: string;
}

export interface JoinOptions {
  host: string;
  port: number;
  name: string;
  model: string;
  mode: 'assistant' | 'survival' | 'creative' | 'god_mode';
  version: string;
  auth: 'offline' | 'microsoft';
  coding: boolean;
}

export type ConnState = 'idle' | 'connecting' | 'connected' | 'error';
