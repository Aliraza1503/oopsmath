import { io, type Socket } from 'socket.io-client';
import type { DuelFormat, MathCategory, MathProblem } from '../types';

export interface RemoteRoomState {
  code: string;
  format: DuelFormat;
  category: MathCategory;
  players: Array<{ id: string; name: string; avatar: string; elo: number; score: number; ready: boolean }>;
  status: 'waiting' | 'countdown' | 'playing' | 'finished';
  startTime?: number;
  problems?: MathProblem[];
}

let socket: Socket | null = null;
let currentUrl = '';

const DEFAULT_ENV_SERVER = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim() || '';

export function getSocket(serverUrl?: string): Socket {
  const target =
    serverUrl && serverUrl.trim().length > 0
      ? serverUrl.trim()
      : DEFAULT_ENV_SERVER || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:4000');

  if (socket && currentUrl === target) {
    return socket;
  }

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  currentUrl = target;
  socket = io(target, {
    autoConnect: false,
    reconnectionAttempts: 2,
    timeout: 3000,
    transports: ['websocket', 'polling'],
  });
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
    currentUrl = '';
  }
}

export function hasConfiguredBackend(serverUrl?: string): boolean {
  if (serverUrl && serverUrl.trim().length > 0) return true;
  if (DEFAULT_ENV_SERVER.length > 0) return true;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1';
  }
  return false;
}

export function checkServerHealth(serverUrl?: string): Promise<boolean> {
  if (!hasConfiguredBackend(serverUrl)) {
    return Promise.resolve(false);
  }
  const raw =
    serverUrl && serverUrl.trim().length > 0
      ? serverUrl.trim()
      : DEFAULT_ENV_SERVER;
  const base = raw ? raw.replace(/\/$/, '') : '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1600);
  return fetch(`${base}/api/health`, { signal: controller.signal })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => clearTimeout(timer));
}
