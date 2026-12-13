import { useSyncExternalStore } from "react";

export interface AuthSessionSnapshot {
  authenticated: boolean;
  expiresAtMs: number | null;
}

let inMemoryAccessToken: string | null = null;
let inMemoryExpiresAtMs: number | null = null;
let sessionSnapshot: AuthSessionSnapshot = { authenticated: false, expiresAtMs: null };
const sessionListeners = new Set<() => void>();

function emitSession() {
  sessionSnapshot = {
    authenticated: inMemoryAccessToken !== null,
    expiresAtMs: inMemoryExpiresAtMs,
  };
  for (const listener of sessionListeners) listener();
}

export function getAccessToken(): string | null {
  if (inMemoryExpiresAtMs !== null && Date.now() >= inMemoryExpiresAtMs) {
    inMemoryAccessToken = null;
    inMemoryExpiresAtMs = null;
    emitSession();
  }
  return inMemoryAccessToken;
}

export function setAccessToken(token: string, expiresInSeconds = 3600): void {
  inMemoryAccessToken = token;
  inMemoryExpiresAtMs = Date.now() + Math.max(60, expiresInSeconds) * 1000;
  emitSession();
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null;
  inMemoryExpiresAtMs = null;
  emitSession();
}

export function isAuthenticated(): boolean {
  return getAccessToken() !== null;
}

const SERVER_SNAPSHOT: AuthSessionSnapshot = { authenticated: false, expiresAtMs: null };

export function useAuthSession(): AuthSessionSnapshot {
  return useSyncExternalStore(
    (cb) => {
      sessionListeners.add(cb);
      return () => sessionListeners.delete(cb);
    },
    () => sessionSnapshot,
    () => SERVER_SNAPSHOT,
  );
}
