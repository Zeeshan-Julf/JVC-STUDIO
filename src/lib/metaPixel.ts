export type JvcEventName =
  | 'JVC_PageView'
  | 'JVC_Brochure50Percent'
  | 'JVC_Brochure100Percent'
  | 'JVC_ViewChargesClick'
  | 'JVC_WhatsAppConfirmed'
  | 'JVC_CallConfirmed'
  | 'JVC_Unqualified';

type FbqFunction = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  loaded: boolean;
  version: string;
  push: FbqFunction;
};

declare global {
  interface Window {
    fbq?: FbqFunction;
    _fbq?: FbqFunction;
    __jvcMetaPixelInitialized?: boolean;
  }
}

const META_PIXEL_SCRIPT_ID = 'meta-pixel-script';
const META_PIXEL_SCRIPT_SRC = 'https://connect.facebook.net/en_US/fbevents.js';
const PIXEL_ID_PATTERN = /^\d{5,25}$/;
const DEFAULT_META_PIXEL_ID = '29159766070361419';

export const UNQUALIFIED_STORAGE_KEY = 'jvc_visitor_unqualified_v1';
const EVENT_STORAGE_PREFIX = 'jvc_event_fired_v1_';

// In-memory mirrors ensure deduplication holds even if localStorage is restricted
const recordedEventsMemory = new Set<JvcEventName>();
let unqualifiedMemory = false;

function safeGetItem(key: string): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota/privacy mode failures; in-memory mirror still protects the current page load
  }
}

function getEventStorageKey(eventName: JvcEventName): string {
  return `${EVENT_STORAGE_PREFIX}${eventName}`;
}

export function hasEventBeenRecorded(eventName: JvcEventName): boolean {
  if (recordedEventsMemory.has(eventName)) {
    return true;
  }
  if (safeGetItem(getEventStorageKey(eventName)) === '1') {
    recordedEventsMemory.add(eventName);
    return true;
  }
  return false;
}

function markEventRecorded(eventName: JvcEventName): void {
  recordedEventsMemory.add(eventName);
  safeSetItem(getEventStorageKey(eventName), '1');
}

export function isVisitorUnqualified(): boolean {
  if (unqualifiedMemory) {
    return true;
  }
  if (safeGetItem(UNQUALIFIED_STORAGE_KEY) === '1') {
    unqualifiedMemory = true;
    return true;
  }
  return false;
}

export function markVisitorUnqualified(): void {
  unqualifiedMemory = true;
  safeSetItem(UNQUALIFIED_STORAGE_KEY, '1');
}

function getConfiguredPixelId(): string | null {
  const raw = (
    import.meta.env?.VITE_META_PIXEL_ID || DEFAULT_META_PIXEL_ID
  ).trim();
  return PIXEL_ID_PATTERN.test(raw) ? raw : null;
}

function generateEventId(eventName: JvcEventName): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `${eventName}_${crypto.randomUUID()}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${eventName}_${Date.now()}_${randomPart}`;
}

function ensurePixelInitialized(): void {
  if (typeof window === 'undefined' || window.__jvcMetaPixelInitialized) {
    return;
  }

  const pixelId = getConfiguredPixelId();
  if (!pixelId) {
    return;
  }

  window.__jvcMetaPixelInitialized = true;

  if (!window.fbq) {
    const fbqFn = function (...args: unknown[]) {
      if (fbqFn.callMethod) {
        fbqFn.callMethod(...args);
      } else {
        fbqFn.queue.push(args);
      }
    } as FbqFunction;

    fbqFn.queue = [];
    fbqFn.loaded = true;
    fbqFn.version = '2.0';
    fbqFn.push = fbqFn;

    window.fbq = fbqFn;
    if (!window._fbq) {
      window._fbq = fbqFn;
    }

    if (!document.getElementById(META_PIXEL_SCRIPT_ID)) {
      const script = document.createElement('script');
      script.id = META_PIXEL_SCRIPT_ID;
      script.async = true;
      script.src = META_PIXEL_SCRIPT_SRC;
      document.head.appendChild(script);
    }
  }

  // Initialize only — intentionally do NOT call fbq('track', 'PageView')
  window.fbq('init', pixelId);
}

function dispatchOnce(
  eventName: JvcEventName,
  params: Record<string, string | number | boolean>,
): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  // Block all further events once visitor is marked unqualified
  if (eventName !== 'JVC_Unqualified' && isVisitorUnqualified()) {
    return false;
  }

  // Strict persistent once-per-visitor deduplication across refreshes/revisits
  if (hasEventBeenRecorded(eventName)) {
    return false;
  }

  ensurePixelInitialized();

  if (typeof window.fbq !== 'function') {
    return false;
  }

  const eventID = generateEventId(eventName);
  window.fbq('trackCustom', eventName, params, { eventID });
  markEventRecorded(eventName);
  return true;
}

/**
 * Initializes Meta Pixel strictly once per page load (skipped for already-unqualified visitors)
 * and fires JVC_PageView only once persistently per visitor/browser.
 */
export function initMetaPixel(): void {
  if (typeof window === 'undefined' || isVisitorUnqualified()) {
    return;
  }

  ensurePixelInitialized();

  dispatchOnce('JVC_PageView', {
    content_name: 'Kensington Manor JVC Studio',
  });
}

export function hasFiredBrochure50(): boolean {
  return hasEventBeenRecorded('JVC_Brochure50Percent');
}

export function hasFiredBrochure100(): boolean {
  return hasEventBeenRecorded('JVC_Brochure100Percent');
}

export function markAndTrackBrochure50(): boolean {
  return dispatchOnce('JVC_Brochure50Percent', {
    content_name: 'Kensington Manor JVC Studio',
    scroll_depth: 50,
  });
}

export function markAndTrackBrochure100(): boolean {
  if (!hasFiredBrochure50()) {
    return false;
  }
  return dispatchOnce('JVC_Brochure100Percent', {
    content_name: 'Kensington Manor JVC Studio',
    scroll_depth: 100,
  });
}

/**
 * Fires a custom JVC_ Meta Pixel event strictly once per visitor (persisted in localStorage)
 * with a unique eventID. Returns true if the event was newly queued, false if suppressed.
 */
export function trackJvcEvent(
  eventName: Exclude<
    JvcEventName,
    'JVC_PageView' | 'JVC_Brochure50Percent' | 'JVC_Brochure100Percent'
  >,
  params: Record<string, string | number | boolean> = {},
): boolean {
  return dispatchOnce(eventName, {
    content_name: 'Kensington Manor JVC Studio',
    ...params,
  });
}

/**
 * Tracks JVC_Unqualified once (if not already sent) and permanently marks the visitor as unqualified.
 */
export function rejectVisitor(contactMethod: 'whatsapp' | 'call'): void {
  if (!isVisitorUnqualified()) {
    trackJvcEvent('JVC_Unqualified', { contact_method: contactMethod });
    markVisitorUnqualified();
  }
}
