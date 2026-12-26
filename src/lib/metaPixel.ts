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

interface VerifiedEventRecord {
  pixelId: string;
  eventID: string;
  ready: true;
  dispatchedAt: number;
}

interface PendingEvent {
  eventName: JvcEventName;
  params: EventParams;
  eventID: string;
}

declare global {
  interface Window {
    fbq?: FbqFunction;
    _fbq?: FbqFunction;
    __jvcMetaPixelInitialized?: boolean;
    __jvcMetaPixelId?: string;
    __jvcMetaPixelReady?: boolean;
  }
}

const META_PIXEL_SCRIPT_ID = 'meta-pixel-script';
const META_PIXEL_SCRIPT_SRC = 'https://connect.facebook.net/en_US/fbevents.js';
const PIXEL_ID_PATTERN = /^\d{5,25}$/;
const DEFAULT_META_PIXEL_ID = '29159766070361419';

export const UNQUALIFIED_STORAGE_KEY = 'jvc_visitor_unqualified_v1';
const LEGACY_EVENT_STORAGE_PREFIX = 'jvc_event_fired_v1_';
const EVENT_STORAGE_PREFIX = 'jvc_event_v2_';

const ALL_JVC_EVENTS: JvcEventName[] = [
  'JVC_PageView',
  'JVC_Brochure50Percent',
  'JVC_Brochure100Percent',
  'JVC_ViewChargesClick',
  'JVC_WhatsAppConfirmed',
  'JVC_CallConfirmed',
  'JVC_Unqualified',
  'JVC_PropertyInterest',
];

const PROPERTY_INTEREST_TRIGGERS = new Set<JvcEventName>([
  'JVC_ViewChargesClick',
  'JVC_Brochure100Percent',
  'JVC_WhatsAppConfirmed',
  'JVC_CallConfirmed',
]);

const READY_POLL_INTERVAL_MS = 100;
const READY_POLL_MAX_DURATION_MS = 15000;

// In-memory state mirrors persistent storage and prevents simultaneous duplicate dispatches
const recordedEventsMemory = new Set<JvcEventName>();
const pendingEvents: PendingEvent[] = [];
const pendingEventNames = new Set<JvcEventName>();
let unqualifiedMemory = false;
let legacyMigrationCompleted = false;
let readyPollTimer: number | null = null;
let readyPollStartedAt = 0;
let pixelLoadFailed = false;
let isFlushingQueue = false;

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
    // Ignore storage quota/privacy restrictions; in-memory mirror protects the active page load
  }
}

function safeRemoveItem(key: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function getConfiguredPixelId(): string | null {
  const raw = (
    import.meta.env?.VITE_META_PIXEL_ID || DEFAULT_META_PIXEL_ID
  ).trim();
  return PIXEL_ID_PATTERN.test(raw) ? raw : null;
}

function getEventStorageKey(eventName: JvcEventName): string {
  return `${EVENT_STORAGE_PREFIX}${eventName}`;
}

function getLegacyEventStorageKey(eventName: JvcEventName): string {
  return `${LEGACY_EVENT_STORAGE_PREFIX}${eventName}`;
}

function readVerifiedRecord(
  eventName: JvcEventName,
  pixelId: string,
): VerifiedEventRecord | null {
  const raw = safeGetItem(getEventStorageKey(eventName));
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<VerifiedEventRecord>;
    if (
      parsed &&
      parsed.ready === true &&
      parsed.pixelId === pixelId &&
      typeof parsed.eventID === 'string' &&
      parsed.eventID.length > 0 &&
      typeof parsed.dispatchedAt === 'number'
    ) {
      return parsed as VerifiedEventRecord;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Removes legacy v1 flags written before Pixel readiness/ID verification existed,
 * strictly leaving valid v2 event records and the permanent unqualified status untouched.
 */
function migrateLegacyEventFlags(pixelId: string): void {
  if (legacyMigrationCompleted || typeof window === 'undefined') {
    return;
  }
  legacyMigrationCompleted = true;

  for (const eventName of ALL_JVC_EVENTS) {
    const legacyKey = getLegacyEventStorageKey(eventName);
    const legacyValue = safeGetItem(legacyKey);
    if (legacyValue === null) {
      continue;
    }

    // Never touch valid verified v2 records or unqualified status (stored under UNQUALIFIED_STORAGE_KEY).
    const existingV2 = readVerifiedRecord(eventName, pixelId);
    if (existingV2) {
      safeRemoveItem(legacyKey);
      continue;
    }

    // Legacy v1 flags stored only '1' with no Pixel ID or readiness check — migrate away so events can send reliably.
    safeRemoveItem(legacyKey);
  }
}

export function hasEventBeenRecorded(eventName: JvcEventName): boolean {
  if (recordedEventsMemory.has(eventName)) {
    return true;
  }
  const pixelId = getConfiguredPixelId();
  if (!pixelId) {
    return false;
  }
  const record = readVerifiedRecord(eventName, pixelId);
  if (record) {
    recordedEventsMemory.add(eventName);
    return true;
  }
  return false;
}

function hasEventBeenQueuedOrRecorded(eventName: JvcEventName): boolean {
  return pendingEventNames.has(eventName) || hasEventBeenRecorded(eventName);
}

function markEventRecorded(
  eventName: JvcEventName,
  pixelId: string,
  eventID: string,
): void {
  recordedEventsMemory.add(eventName);
  const record: VerifiedEventRecord = {
    pixelId,
    eventID,
    ready: true,
    dispatchedAt: Date.now(),
  };
  safeSetItem(getEventStorageKey(eventName), JSON.stringify(record));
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

function isPixelReady(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.fbq === 'function' &&
    typeof window.fbq.callMethod === 'function' &&
    window.__jvcMetaPixelInitialized === true
  );
}

function stopReadyPoll(): void {
  if (readyPollTimer !== null) {
    window.clearInterval(readyPollTimer);
    readyPollTimer = null;
  }
}

function flushPendingEvents(): void {
  if (isFlushingQueue || !isPixelReady()) {
    return;
  }

  const pixelId = getConfiguredPixelId();
  if (!pixelId || typeof window.fbq !== 'function') {
    return;
  }

  isFlushingQueue = true;
  window.__jvcMetaPixelReady = true;
  stopReadyPoll();

  try {
    // Process FIFO so JVC_Brochure50Percent always precedes JVC_Brochure100Percent
    while (pendingEvents.length > 0) {
      const next = pendingEvents.shift()!;
      pendingEventNames.delete(next.eventName);

      // Never discard JVC_Unqualified even if unqualified flag was already persisted
      if (next.eventName !== 'JVC_Unqualified' && isVisitorUnqualified()) {
        // Still allow events that were genuinely triggered before rejection? Only unqualified is required after rejection.
        continue;
      }

      if (hasEventBeenRecorded(next.eventName)) {
        continue;
      }

      // Enforce mandatory dependency right before dispatching 100%
      if (
        next.eventName === 'JVC_Brochure100Percent' &&
        !hasEventBeenRecorded('JVC_Brochure50Percent')
      ) {
        continue;
      }

      window.fbq('trackCustom', next.eventName, next.params, {
        eventID: next.eventID,
      });
      markEventRecorded(next.eventName, pixelId, next.eventID);
    }
  } finally {
    isFlushingQueue = false;
  }
}

function startReadyPoll(): void {
  if (readyPollTimer !== null || pixelLoadFailed || typeof window === 'undefined') {
    return;
  }
  readyPollStartedAt = Date.now();
  readyPollTimer = window.setInterval(() => {
    if (isPixelReady()) {
      flushPendingEvents();
      return;
    }
    if (
      pixelLoadFailed ||
      Date.now() - readyPollStartedAt >= READY_POLL_MAX_DURATION_MS
    ) {
      stopReadyPoll();
    }
  }, READY_POLL_INTERVAL_MS);
}

function ensurePixelInitialized(): void {
  if (typeof window === 'undefined') {
    return;
  }

  const pixelId = getConfiguredPixelId();
  if (!pixelId) {
    return;
  }

  migrateLegacyEventFlags(pixelId);

  if (window.__jvcMetaPixelInitialized && window.__jvcMetaPixelId === pixelId) {
    if (isPixelReady()) {
      flushPendingEvents();
    } else if (!pixelLoadFailed) {
      startReadyPoll();
    }
    return;
  }

  window.__jvcMetaPixelInitialized = true;
  window.__jvcMetaPixelId = pixelId;
  pixelLoadFailed = false;

  if (!window.fbq) {
    // Match Meta's official fbevents.js stub using the exact arguments object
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

  // Disable automatic button/event detection (e.g. SubscribedButtonClick) before initializing Pixel
  window.fbq('set', 'autoConfig', false, pixelId);
  // Initialize dataset strictly once — intentionally do NOT call fbq('track', 'PageView')
  window.fbq('init', pixelId);

  const existingScript = document.getElementById(
    META_PIXEL_SCRIPT_ID,
  ) as HTMLScriptElement | null;

  if (!existingScript) {
    const script = document.createElement('script');
    script.id = META_PIXEL_SCRIPT_ID;
    script.async = true;
    script.src = META_PIXEL_SCRIPT_SRC;
    script.onload = () => {
      if (isPixelReady()) {
        flushPendingEvents();
      } else {
        startReadyPoll();
      }
    };
    script.onerror = () => {
      pixelLoadFailed = true;
      stopReadyPoll();
    };
    document.head.appendChild(script);
  }

  if (isPixelReady()) {
    flushPendingEvents();
  } else {
    startReadyPoll();
  }
}

function enqueueOrDispatchOnce(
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

  migrateLegacyEventFlags(pixelId);

  if (hasEventBeenQueuedOrRecorded(eventName)) {
    return false;
  }

  ensurePixelInitialized();

  const eventID = generateEventId(eventName);

  // If fbevents.js is fully ready, hand off synchronously and record persistent v2 flag immediately
  if (isPixelReady() && typeof window.fbq === 'function') {
    window.__jvcMetaPixelReady = true;
    window.fbq('trackCustom', eventName, params, { eventID });
    markEventRecorded(eventName, pixelId, eventID);
    return true;
  }

  // Otherwise hold in memory until fbevents.js attaches callMethod — NEVER mark localStorage prematurely
  pendingEventNames.add(eventName);
  pendingEvents.push({ eventName, params, eventID });
  if (!pixelLoadFailed) {
    startReadyPoll();
  }
  return true;
}

/**
 * Initializes Meta Pixel strictly once per page load (skipped for already-unqualified visitors)
 * and dispatches/queues JVC_PageView only once persistently per visitor/browser.
 */
export function initMetaPixel(): void {
  if (typeof window === 'undefined' || isVisitorUnqualified()) {
    return;
  }

  ensurePixelInitialized();

  enqueueOrDispatchOnce('JVC_PageView', {
    content_name: 'Kensington Manor JVC Studio',
  });
}

export function hasFiredBrochure50(): boolean {
  return hasEventBeenQueuedOrRecorded('JVC_Brochure50Percent');
}

export function hasFiredBrochure100(): boolean {
  return hasEventBeenQueuedOrRecorded('JVC_Brochure100Percent');
}

export function markAndTrackBrochure50(): boolean {
  return enqueueOrDispatchOnce('JVC_Brochure50Percent', {
    content_name: 'Kensington Manor JVC Studio',
    scroll_depth: 50,
  });
}

export function markAndTrackBrochure100(): boolean {
  if (!hasFiredBrochure50()) {
    return false;
  }
  const fired = enqueueOrDispatchOnce('JVC_Brochure100Percent', {
    content_name: 'Kensington Manor JVC Studio',
    scroll_depth: 100,
  });
  triggerPropertyInterest('JVC_Brochure100Percent');
  return fired;
}

function triggerPropertyInterest(sourceEvent: JvcEventName): void {
  if (!PROPERTY_INTEREST_TRIGGERS.has(sourceEvent)) {
    return;
  }
  enqueueOrDispatchOnce('JVC_PropertyInterest', {
    content_name: 'Kensington Manor JVC Studio',
    trigger_event: sourceEvent,
  });
}

/**
 * Fires a custom JVC_ Meta Pixel event strictly once per visitor (persisted in localStorage
 * only after handing off to the initialized, ready Meta Pixel) with a unique eventID.
 * Also fires JVC_PropertyInterest once when invoked with a qualifying event.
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
  const fired = enqueueOrDispatchOnce(eventName, {
    content_name: 'Kensington Manor JVC Studio',
    ...params,
  });
  if (PROPERTY_INTEREST_TRIGGERS.has(eventName)) {
    triggerPropertyInterest(eventName);
  }
  return fired;
}

/**
 * Dispatches or queues JVC_Unqualified once (never suppressed by marking unqualified)
 * and permanently persists the visitor rejection flag.
 */
export function rejectVisitor(contactMethod: 'whatsapp' | 'call'): void {
  if (!isVisitorUnqualified()) {
    enqueueOrDispatchOnce('JVC_Unqualified', {
      content_name: 'Kensington Manor JVC Studio',
      contact_method: contactMethod,
    });
    markVisitorUnqualified();
  }
}

export function getMetaPixelDebugState() {
  return {
    pixelId: getConfiguredPixelId(),
    initialized: Boolean(window.__jvcMetaPixelInitialized),
    ready: isPixelReady(),
    loadFailed: pixelLoadFailed,
    pendingEvents: pendingEvents.map((e) => e.eventName),
    unqualified: isVisitorUnqualified(),
  };
}
