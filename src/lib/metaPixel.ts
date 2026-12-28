export type JvcEventName =
  | 'JVC_PageView'
  | 'JVC_Brochure50Percent'
  | 'JVC_Brochure100Percent'
  | 'JVC_ViewChargesClick'
  | 'JVC_WhatsAppConfirmed'
  | 'JVC_CallConfirmed'
  | 'JVC_Unqualified'
  | 'JVC_PropertyInterest';

type EventParams = Record<string, string | number | boolean>;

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
    __jvcMetaPixelId?: string;
    __jvcPageEventsInvoked?: Partial<Record<JvcEventName, boolean>>;
    __jvcRejectedSession?: boolean;
  }
}

const META_PIXEL_SCRIPT_ID = 'meta-pixel-script';
const META_PIXEL_SCRIPT_SRC = 'https://connect.facebook.net/en_US/fbevents.js';
const PIXEL_ID_PATTERN = /^\d{5,25}$/;
const DEFAULT_META_PIXEL_ID = '29159766070361419';
const CONTENT_NAME = 'Kensington Manor JVC Studio';

export const REJECTED_SESSION_STORAGE_KEY = 'jvc_rejected_session';
const SESSION_EVENT_STORAGE_PREFIX = 'jvc_event_session_';

const PROPERTY_INTEREST_TRIGGERS = new Set<JvcEventName>([
  'JVC_ViewChargesClick',
  'JVC_Brochure100Percent',
  'JVC_WhatsAppConfirmed',
  'JVC_CallConfirmed',
]);

// In-memory mirror backs sessionStorage when storage is blocked or unavailable.
const invokedEventsMemory = new Set<JvcEventName>();
let unqualifiedMemory = false;

function safeSessionGet(key: string): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.sessionStorage ? window.sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (window.sessionStorage) {
      window.sessionStorage.setItem(key, value);
    }
  } catch {
    // Ignore sessionStorage restrictions; in-memory guard protects the active page load
  }
}

function getEventSessionKey(eventName: JvcEventName): string {
  return `${SESSION_EVENT_STORAGE_PREFIX}${eventName}`;
}

function getConfiguredPixelId(): string | null {
  const raw = (
    import.meta.env?.VITE_META_PIXEL_ID || DEFAULT_META_PIXEL_ID
  ).trim();
  return PIXEL_ID_PATTERN.test(raw) ? raw : null;
}

function getPageEventsMap(): Partial<Record<JvcEventName, boolean>> {
  if (typeof window === 'undefined') {
    return {};
  }
  if (!window.__jvcPageEventsInvoked) {
    window.__jvcPageEventsInvoked = {};
  }
  return window.__jvcPageEventsInvoked;
}

function hasEventBeenInvoked(eventName: JvcEventName): boolean {
  if (invokedEventsMemory.has(eventName)) {
    return true;
  }
  const pageMap = getPageEventsMap();
  if (pageMap[eventName] === true) {
    invokedEventsMemory.add(eventName);
    return true;
  }
  if (safeSessionGet(getEventSessionKey(eventName)) === '1') {
    invokedEventsMemory.add(eventName);
    pageMap[eventName] = true;
    return true;
  }
  return false;
}

function markEventInvoked(eventName: JvcEventName): void {
  // Records that fbq('trackCustom', ...) was invoked in this browser-tab session
  // to prevent duplicate calls — does NOT assert confirmed network delivery.
  invokedEventsMemory.add(eventName);
  const pageMap = getPageEventsMap();
  pageMap[eventName] = true;
  safeSessionSet(getEventSessionKey(eventName), '1');
}

export function isVisitorUnqualified(): boolean {
  if (unqualifiedMemory) {
    return true;
  }
  if (typeof window !== 'undefined' && window.__jvcRejectedSession === true) {
    unqualifiedMemory = true;
    return true;
  }
  if (safeSessionGet(REJECTED_SESSION_STORAGE_KEY) === '1') {
    unqualifiedMemory = true;
    if (typeof window !== 'undefined') {
      window.__jvcRejectedSession = true;
    }
    return true;
  }
  return false;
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

/**
 * Ensures the Meta Pixel stub, autoConfig=false, init, and single fbevents.js loader
 * exist. When index.html has already bootstrapped the Pixel, this is a safe no-op.
 */
function ensurePixelInitialized(): void {
  if (typeof window === 'undefined') {
    return;
  }

  const pixelId = getConfiguredPixelId();
  if (!pixelId) {
    return;
  }

  if (!window.fbq) {
    const fbqFn = function (this: unknown) {
      if (fbqFn.callMethod) {
        // eslint-disable-next-line prefer-rest-params
        fbqFn.callMethod.apply(fbqFn, arguments as unknown as unknown[]);
      } else {
        // eslint-disable-next-line prefer-rest-params
        fbqFn.queue.push(arguments as unknown as unknown[]);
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
  }

  if (!window.__jvcMetaPixelInitialized || window.__jvcMetaPixelId !== pixelId) {
    window.__jvcMetaPixelInitialized = true;
    window.__jvcMetaPixelId = pixelId;
    window.fbq('set', 'autoConfig', false, pixelId);
    // Intentionally do NOT call fbq('track', 'PageView')
    window.fbq('init', pixelId);
  }

  if (
    typeof document !== 'undefined' &&
    !document.getElementById(META_PIXEL_SCRIPT_ID)
  ) {
    const script = document.createElement('script');
    script.id = META_PIXEL_SCRIPT_ID;
    script.async = true;
    script.src = META_PIXEL_SCRIPT_SRC;
    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript && firstScript.parentNode) {
      firstScript.parentNode.insertBefore(script, firstScript);
    } else {
      document.head.appendChild(script);
    }
  }
}

/**
 * Invokes fbq('trackCustom', ...) directly (using Meta's native fbq queue when
 * fbevents.js is still loading) at most once per browser-tab session with a unique eventID.
 */
function dispatchCustomOnce(
  eventName: JvcEventName,
  params: EventParams,
): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  if (eventName !== 'JVC_Unqualified' && isVisitorUnqualified()) {
    return false;
  }

  const pixelId = getConfiguredPixelId();
  if (!pixelId) {
    return false;
  }

  if (hasEventBeenInvoked(eventName)) {
    return false;
  }

  ensurePixelInitialized();

  if (typeof window.fbq !== 'function') {
    return false;
  }

  const eventID = generateEventId(eventName);
  markEventInvoked(eventName);
  window.fbq('trackCustom', eventName, params, { eventID });
  return true;
}

function triggerPropertyInterest(sourceEvent: JvcEventName): void {
  if (!PROPERTY_INTEREST_TRIGGERS.has(sourceEvent)) {
    return;
  }
  dispatchCustomOnce('JVC_PropertyInterest', {
    content_name: CONTENT_NAME,
    trigger_event: sourceEvent,
  });
}

/**
 * Safe fallback called on React mount: ensures Pixel is initialized and
 * invokes JVC_PageView only if not already invoked in this browser-tab session.
 */
export function initMetaPixel(): void {
  if (typeof window === 'undefined' || isVisitorUnqualified()) {
    return;
  }

  ensurePixelInitialized();
  dispatchCustomOnce('JVC_PageView', {
    content_name: CONTENT_NAME,
  });
}

export function hasFiredBrochure50(): boolean {
  return hasEventBeenInvoked('JVC_Brochure50Percent');
}

export function hasFiredBrochure100(): boolean {
  return hasEventBeenInvoked('JVC_Brochure100Percent');
}

export function markAndTrackBrochure50(): boolean {
  return dispatchCustomOnce('JVC_Brochure50Percent', {
    content_name: CONTENT_NAME,
    scroll_depth: 50,
  });
}

export function markAndTrackBrochure100(): boolean {
  if (!hasFiredBrochure50()) {
    return false;
  }
  const invoked = dispatchCustomOnce('JVC_Brochure100Percent', {
    content_name: CONTENT_NAME,
    scroll_depth: 100,
  });
  if (invoked || hasEventBeenInvoked('JVC_Brochure100Percent')) {
    triggerPropertyInterest('JVC_Brochure100Percent');
  }
  return invoked;
}

/**
 * Synchronously invokes a custom JVC_ event at most once per browser-tab session
 * (before any external WhatsApp/dialer navigation) and invokes
 * JVC_PropertyInterest once per session when triggered by a qualifying event.
 */
export function trackJvcEvent(
  eventName: Exclude<
    JvcEventName,
    | 'JVC_PageView'
    | 'JVC_Brochure50Percent'
    | 'JVC_Brochure100Percent'
    | 'JVC_PropertyInterest'
  >,
  params: EventParams = {},
): boolean {
  const invoked = dispatchCustomOnce(eventName, {
    content_name: CONTENT_NAME,
    ...params,
  });
  if (
    PROPERTY_INTEREST_TRIGGERS.has(eventName) &&
    (invoked || hasEventBeenInvoked(eventName))
  ) {
    triggerPropertyInterest(eventName);
  }
  return invoked;
}

/**
 * Invokes JVC_Unqualified once per browser-tab session and stores the rejection
 * state under jvc_rejected_session in sessionStorage (never localStorage).
 */
export function rejectVisitor(contactMethod: 'whatsapp' | 'call'): void {
  if (!isVisitorUnqualified()) {
    dispatchCustomOnce('JVC_Unqualified', {
      content_name: CONTENT_NAME,
      contact_method: contactMethod,
    });
    unqualifiedMemory = true;
    if (typeof window !== 'undefined') {
      window.__jvcRejectedSession = true;
    }
    safeSessionSet(REJECTED_SESSION_STORAGE_KEY, '1');
  }
}

export function getMetaPixelDebugState() {
  return {
    pixelId: getConfiguredPixelId(),
    initialized: Boolean(window.__jvcMetaPixelInitialized),
    fbeventsLoaded: typeof window.fbq?.callMethod === 'function',
    invokedEvents: Object.keys(getPageEventsMap()).filter(
      (key) => getPageEventsMap()[key as JvcEventName] === true,
    ),
    unqualified: isVisitorUnqualified(),
  };
}
