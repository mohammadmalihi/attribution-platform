import { beforeEach, describe, expect, it } from 'vitest';
import { resolveSession } from '../src/session.js';

beforeEach(() => {
  window.sessionStorage.clear();
});

describe('session', () => {
  it('creates a new session on first resolution', () => {
    const result = resolveSession(30 * 60 * 1000, 1_000_000);
    expect(result.isNew).toBe(true);
    expect(result.sessionId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('reuses the session while activity stays within the timeout', () => {
    const first = resolveSession(30 * 60 * 1000, 1_000_000);
    const second = resolveSession(30 * 60 * 1000, 1_000_000 + 5000);
    expect(second.isNew).toBe(false);
    expect(second.sessionId).toBe(first.sessionId);
  });

  it('starts a new session after the timeout elapses', () => {
    const first = resolveSession(1000, 1_000_000);
    const second = resolveSession(1000, 1_000_000 + 5000);
    expect(second.isNew).toBe(true);
    expect(second.sessionId).not.toBe(first.sessionId);
  });
});
