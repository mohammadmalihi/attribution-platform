import { eventEnvelopeDefaults } from '@attribution/event-schema';
import { getOrCreateVisitorId, getStoredUserId, persistUserId, clearIdentity } from './identity.js';
import { evaluateConsent, getStoredConsent, persistConsent, type ConsentState } from './consent.js';
import {
  captureMarketingParams,
  persistMarketingParams,
  readPersistedMarketingParams,
  type MarketingParams,
} from './urlParams.js';
import { collectClientInfo, collectPageInfo } from './pageInfo.js';
import { resolveSession } from './session.js';
import { EventQueue } from './queue.js';

const STANDARD_EVENT_NAMES = new Set([
  'page_view',
  'session_start',
  'signup',
  'purchase',
  'custom_event',
]);

export interface AttributionInitOptions {
  apiUrl: string;
  cookieDomain?: string;
  visitorCookieMaxAgeSeconds?: number;
  sessionTimeoutMs?: number;
  autoPageView?: boolean;
  autoSession?: boolean;
  requireConsent?: boolean;
  respectDoNotTrack?: boolean;
  batchSize?: number;
  flushIntervalMs?: number;
  maxRetries?: number;
  baseBackoffMs?: number;
  sdkVersion?: string;
}

type ResolvedOptions = Required<AttributionInitOptions>;

const DEFAULTS: Omit<ResolvedOptions, 'apiUrl'> = {
  cookieDomain: '',
  visitorCookieMaxAgeSeconds: 400 * 24 * 3600,
  sessionTimeoutMs: 30 * 60 * 1000,
  autoPageView: true,
  autoSession: true,
  requireConsent: false,
  respectDoNotTrack: true,
  batchSize: 10,
  flushIntervalMs: 3000,
  maxRetries: 5,
  baseBackoffMs: 1000,
  sdkVersion: 'web-0.1.0',
};

export class AttributionSDK {
  private appKey: string | undefined;
  private options: ResolvedOptions | undefined;
  private queue: EventQueue | undefined;
  private visitorId: string | undefined;
  private userId: string | undefined;
  private sessionId: string | undefined;
  private marketingParams: MarketingParams | undefined;
  private consent: ConsentState = 'unset';
  private unloadHandlersRegistered = false;

  init(appKey: string, options: AttributionInitOptions): void {
    this.appKey = appKey;
    this.options = { ...DEFAULTS, ...options };
    this.consent = getStoredConsent();
    this.visitorId = getOrCreateVisitorId({
      cookieDomain: this.options.cookieDomain || undefined,
      visitorCookieMaxAgeSeconds: this.options.visitorCookieMaxAgeSeconds,
    });
    this.userId = getStoredUserId();
    this.queue = new EventQueue({
      apiUrl: this.options.apiUrl,
      appKey,
      batchSize: this.options.batchSize,
      flushIntervalMs: this.options.flushIntervalMs,
      maxRetries: this.options.maxRetries,
      baseBackoffMs: this.options.baseBackoffMs,
    });

    const fromUrl = captureMarketingParams(window.location.href);
    if (fromUrl) {
      this.marketingParams = fromUrl;
      persistMarketingParams(fromUrl, window.sessionStorage);
    } else {
      this.marketingParams = readPersistedMarketingParams(window.sessionStorage);
    }

    const session = resolveSession(this.options.sessionTimeoutMs);
    this.sessionId = session.sessionId;

    if (this.options.autoSession && session.isNew) {
      this.track('session_start', {});
    }
    if (this.options.autoPageView) {
      this.trackPageView();
    }

    this.registerUnloadFlush();
  }

  track(eventName: string, properties: Record<string, unknown> = {}): void {
    if (!this.appKey || !this.options || !this.queue) {
      return;
    }
    const decision = evaluateConsent({
      requireConsent: this.options.requireConsent,
      respectDoNotTrack: this.options.respectDoNotTrack,
      consent: this.consent,
    });
    if (!decision.allowed) {
      return;
    }
    this.queue.enqueue(this.buildEvent(eventName, properties));
  }

  trackPageView(properties: Record<string, unknown> = {}): void {
    this.track('page_view', properties);
  }

  identify(userId: string, traits: Record<string, unknown> = {}): void {
    this.userId = userId;
    persistUserId(userId);
    if (Object.keys(traits).length > 0) {
      this.track('identify', traits);
    }
  }

  setConsent(granted: boolean): void {
    this.consent = granted ? 'granted' : 'denied';
    persistConsent(this.consent);
  }

  reset(): void {
    clearIdentity();
    this.userId = undefined;
    if (this.options) {
      this.visitorId = getOrCreateVisitorId({
        cookieDomain: this.options.cookieDomain || undefined,
        visitorCookieMaxAgeSeconds: this.options.visitorCookieMaxAgeSeconds,
      });
    }
  }

  flush(): Promise<void> {
    return this.queue ? this.queue.flush() : Promise.resolve();
  }

  queueSize(): number {
    return this.queue ? this.queue.size() : 0;
  }

  private buildEvent(
    eventName: string,
    properties: Record<string, unknown>,
  ): Record<string, unknown> {
    const envelope = eventEnvelopeDefaults();
    const isStandard = STANDARD_EVENT_NAMES.has(eventName);
    const finalEventName = isStandard ? eventName : 'custom_event';
    const finalProperties = isStandard ? properties : { name: eventName, ...properties };

    return {
      ...envelope,
      event_name: finalEventName,
      app_id: this.appKey,
      visitor_id: this.visitorId,
      user_id: this.userId,
      session_id: this.sessionId,
      sdk_version: this.options?.sdkVersion,
      page: collectPageInfo(),
      client: collectClientInfo(),
      marketing: this.marketingParams,
      properties: finalProperties,
    };
  }

  private registerUnloadFlush(): void {
    if (this.unloadHandlersRegistered || typeof document === 'undefined') {
      return;
    }
    this.unloadHandlersRegistered = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.queue?.flushWithBeacon();
      }
    });
    window.addEventListener('pagehide', () => {
      this.queue?.flushWithBeacon();
    });
  }
}
