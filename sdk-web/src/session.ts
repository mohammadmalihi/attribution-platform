import { newSessionId } from '@attribution/event-schema';
import { getSessionStorage, setSessionStorage } from './storage.js';

const SESSION_ID_KEY = 'attribution:session_id';
const SESSION_LAST_ACTIVITY_KEY = 'attribution:session_last_activity';

export interface SessionResult {
  sessionId: string;
  isNew: boolean;
}

export const resolveSession = (timeoutMs: number, now: number = Date.now()): SessionResult => {
  const existingId = getSessionStorage(SESSION_ID_KEY);
  const lastActivityRaw = getSessionStorage(SESSION_LAST_ACTIVITY_KEY);
  const lastActivity = lastActivityRaw ? Number(lastActivityRaw) : undefined;

  const expired = lastActivity === undefined || now - lastActivity > timeoutMs;

  if (existingId && !expired) {
    setSessionStorage(SESSION_LAST_ACTIVITY_KEY, String(now));
    return { sessionId: existingId, isNew: false };
  }

  const sessionId = newSessionId();
  setSessionStorage(SESSION_ID_KEY, sessionId);
  setSessionStorage(SESSION_LAST_ACTIVITY_KEY, String(now));
  return { sessionId, isNew: true };
};
