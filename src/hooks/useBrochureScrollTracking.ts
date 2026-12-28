import { type RefObject, useCallback, useEffect, useRef } from 'react';
import {
  hasFiredBrochure100,
  hasFiredBrochure50,
  markAndTrackBrochure100,
  markAndTrackBrochure50,
} from '../lib/metaPixel';

const MANUAL_DOWNWARD_INTENT_WINDOW_MS = 2500;
const MOMENTUM_CONTINUATION_GAP_MS = 500;
const MOMENTUM_MAX_DURATION_MS = 6000;
const RESIZE_SETTLE_MS = 300;
const PROGRAMMATIC_DEBOUNCE_MS = 300;
const PROGRAMMATIC_MAX_DURATION_MS = 3500;
const PROGRAMMATIC_MANUAL_OVERRIDE_GRACE_MS = 150;
const VIEWPORT_WIDTH_CHANGE_THRESHOLD_PX = 2;

function getBrochureProgressPercent(brochureEl: HTMLElement): number {
  const rect = brochureEl.getBoundingClientRect();
  const brochureHeight = rect.height;
  if (brochureHeight <= 0) {
    return 0;
  }

  // Distance from top of the brochure to the bottom edge of the visible viewport.
  // Excludes anything below brochureEl (such as the ContactSection).
  const seenPx = window.innerHeight - rect.top;
  const rawPercent = (seenPx / brochureHeight) * 100;
  return Math.max(0, Math.min(100, rawPercent));
}

export function useBrochureScrollTracking(
  brochureRef: RefObject<HTMLElement | null>,
  isScrollLocked = false,
  enabled = true,
) {
  const isProgrammaticRef = useRef(false);
  const wasScrollLockedRef = useRef(false);
  const scrollRestoreSuppressUntilRef = useRef(0);
  const programmaticStartedAtRef = useRef(0);
  const programmaticDebounceTimerRef = useRef<number | null>(null);
  const programmaticMaxTimerRef = useRef<number | null>(null);

  const lastUserDownwardIntentAtRef = useRef(0);
  const lastManualGestureAtRef = useRef(0);
  const lastDownwardScrollAtRef = useRef(0);
  const lastResizeAtRef = useRef(0);
  const lastViewportWidthRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const lastPercentRef = useRef(0);
  const lastTouchYRef = useRef<number | null>(null);
  const scrollbarPointerDownRef = useRef(false);

  const clearProgrammaticTimers = useCallback(() => {
    if (programmaticDebounceTimerRef.current !== null) {
      window.clearTimeout(programmaticDebounceTimerRef.current);
      programmaticDebounceTimerRef.current = null;
    }
    if (programmaticMaxTimerRef.current !== null) {
      window.clearTimeout(programmaticMaxTimerRef.current);
      programmaticMaxTimerRef.current = null;
    }
  }, []);

  const clearManualIntent = useCallback(() => {
    lastUserDownwardIntentAtRef.current = 0;
    lastManualGestureAtRef.current = 0;
    lastDownwardScrollAtRef.current = 0;
  }, []);

  const syncBaseline = useCallback(() => {
    lastViewportWidthRef.current = window.innerWidth;
    lastScrollYRef.current = window.scrollY;
    if (brochureRef.current) {
      lastPercentRef.current = getBrochureProgressPercent(brochureRef.current);
    }
  }, [brochureRef]);

  const endProgrammaticScroll = useCallback(() => {
    clearProgrammaticTimers();
    isProgrammaticRef.current = false;
    clearManualIntent();
    syncBaseline();
  }, [clearManualIntent, clearProgrammaticTimers, syncBaseline]);

  const beginProgrammaticScroll = useCallback(() => {
    if (!enabled) {
      return;
    }
    clearProgrammaticTimers();
    isProgrammaticRef.current = true;
    programmaticStartedAtRef.current = Date.now();
    clearManualIntent();

    programmaticDebounceTimerRef.current = window.setTimeout(
      endProgrammaticScroll,
      PROGRAMMATIC_DEBOUNCE_MS,
    );
    programmaticMaxTimerRef.current = window.setTimeout(
      endProgrammaticScroll,
      PROGRAMMATIC_MAX_DURATION_MS,
    );
  }, [clearProgrammaticTimers, enabled, endProgrammaticScroll]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    if (isScrollLocked) {
      wasScrollLockedRef.current = true;
      clearManualIntent();
      scrollbarPointerDownRef.current = false;
    } else if (wasScrollLockedRef.current) {
      wasScrollLockedRef.current = false;
      scrollRestoreSuppressUntilRef.current = Date.now() + 300;
      clearManualIntent();
      syncBaseline();
    }
  }, [clearManualIntent, enabled, isScrollLocked, syncBaseline]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    syncBaseline();

    const recordManualDownwardIntent = () => {
      if (isScrollLocked || document.body.style.position === 'fixed') {
        return;
      }
      const now = Date.now();
      if (isProgrammaticRef.current) {
        if (
          now - programmaticStartedAtRef.current <
          PROGRAMMATIC_MANUAL_OVERRIDE_GRACE_MS
        ) {
          return;
        }
        // User actively took over scrolling during smooth scroll
        endProgrammaticScroll();
      }
      lastManualGestureAtRef.current = now;
      lastUserDownwardIntentAtRef.current = now;
    };

    const handleWheel = (event: WheelEvent) => {
      if (event.deltaY > 0) {
        recordManualDownwardIntent();
      } else if (event.deltaY < 0) {
        clearManualIntent();
      }
    };

    const handleTouchStart = (event: TouchEvent) => {
      lastTouchYRef.current = event.touches[0]?.clientY ?? null;
    };

    const handleTouchMove = (event: TouchEvent) => {
      const currentY = event.touches[0]?.clientY;
      if (currentY === undefined || lastTouchYRef.current === null) {
        return;
      }
      const delta = lastTouchYRef.current - currentY;
      lastTouchYRef.current = currentY;
      if (delta > 2) {
        // Finger moved upward => user is scrolling downward
        recordManualDownwardIntent();
      } else if (delta < -2) {
        // Finger moved downward => user is scrolling upward
        clearManualIntent();
      }
    };

    const handleTouchEnd = () => {
      lastTouchYRef.current = null;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        return;
      }

      if (
        event.key === 'ArrowDown' ||
        event.key === 'PageDown' ||
        event.key === 'End' ||
        (event.key === ' ' && !event.shiftKey)
      ) {
        recordManualDownwardIntent();
      } else if (
        event.key === 'ArrowUp' ||
        event.key === 'PageUp' ||
        event.key === 'Home' ||
        (event.key === ' ' && event.shiftKey)
      ) {
        clearManualIntent();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      // Detect mouse/pointer drags on the native vertical scrollbar
      if (
        event.pointerType === 'mouse' &&
        event.clientX >= document.documentElement.clientWidth - 20
      ) {
        scrollbarPointerDownRef.current = true;
      }
    };

    const handlePointerUp = () => {
      scrollbarPointerDownRef.current = false;
    };

    const handleOrientationChange = () => {
      lastResizeAtRef.current = Date.now();
      clearManualIntent();
      syncBaseline();
    };

    const handleResize = () => {
      const currentWidth = window.innerWidth;
      const widthChanged =
        Math.abs(currentWidth - lastViewportWidthRef.current) >=
        VIEWPORT_WIDTH_CHANGE_THRESHOLD_PX;

      // Mobile browsers (Instagram/Facebook IAB, Chrome, Safari) collapse/expand
      // their address bar while scrolling, firing height-only resize events.
      // Ignore height-only changes so valid manual downward scroll intent is preserved.
      if (!widthChanged) {
        return;
      }

      lastResizeAtRef.current = Date.now();
      clearManualIntent();
      syncBaseline();
    };

    const handleScrollEnd = () => {
      if (isProgrammaticRef.current) {
        endProgrammaticScroll();
      }
    };

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const prevScrollY = lastScrollYRef.current;
      const brochureEl = brochureRef.current;

      if (!brochureEl) {
        lastScrollYRef.current = currentScrollY;
        return;
      }

      if (
        isScrollLocked ||
        document.body.style.position === 'fixed' ||
        Date.now() < scrollRestoreSuppressUntilRef.current
      ) {
        lastScrollYRef.current = currentScrollY;
        lastPercentRef.current = getBrochureProgressPercent(brochureEl);
        return;
      }

      // While programmatic scrolling is active, absorb every scroll event and keep resetting the settle timer
      if (isProgrammaticRef.current) {
        if (programmaticDebounceTimerRef.current !== null) {
          window.clearTimeout(programmaticDebounceTimerRef.current);
        }
        programmaticDebounceTimerRef.current = window.setTimeout(
          endProgrammaticScroll,
          PROGRAMMATIC_DEBOUNCE_MS,
        );
        lastScrollYRef.current = currentScrollY;
        lastPercentRef.current = getBrochureProgressPercent(brochureEl);
        return;
      }

      const now = Date.now();
      const currentPercent = getBrochureProgressPercent(brochureEl);
      const prevPercent = lastPercentRef.current;

      // Always update baseline pointers
      lastScrollYRef.current = currentScrollY;
      lastPercentRef.current = currentPercent;

      // Skip if both scroll-depth events have already fired
      if (hasFiredBrochure50() && hasFiredBrochure100()) {
        return;
      }

      // Strictly require downward movement; upward movement clears manual intent
      if (currentScrollY < prevScrollY) {
        clearManualIntent();
        return;
      }
      if (currentScrollY === prevScrollY) {
        return;
      }

      // Ignore scroll shifts caused immediately by real layout/orientation changes
      if (now - lastResizeAtRef.current < RESIZE_SETTLE_MS) {
        return;
      }

      // Require recent manual downward user intent (or active scrollbar drag)
      if (scrollbarPointerDownRef.current) {
        lastManualGestureAtRef.current = now;
        lastUserDownwardIntentAtRef.current = now;
      }

      const withinInitialWindow =
        lastUserDownwardIntentAtRef.current > 0 &&
        now - lastUserDownwardIntentAtRef.current <=
          MANUAL_DOWNWARD_INTENT_WINDOW_MS;
      const withinMomentumChain =
        lastManualGestureAtRef.current > 0 &&
        lastDownwardScrollAtRef.current > 0 &&
        now - lastDownwardScrollAtRef.current <= MOMENTUM_CONTINUATION_GAP_MS &&
        now - lastManualGestureAtRef.current <= MOMENTUM_MAX_DURATION_MS;

      if (!withinInitialWindow && !withinMomentumChain) {
        return;
      }

      // Track continuous downward scroll timestamp so touch momentum stays valid
      lastDownwardScrollAtRef.current = now;

      // Trigger JVC_Brochure50Percent only on genuine downward crossing of 50%
      if (!hasFiredBrochure50() && prevPercent < 50 && currentPercent >= 50) {
        markAndTrackBrochure50();
        return;
      }

      // Trigger JVC_Brochure100Percent ONLY if JVC_Brochure50Percent already triggered in this page load
      if (
        hasFiredBrochure50() &&
        !hasFiredBrochure100() &&
        currentPercent >= 98
      ) {
        markAndTrackBrochure100();
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    window.addEventListener('keydown', handleKeyDown, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerUp, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleOrientationChange, {
      passive: true,
    });
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('scrollend', handleScrollEnd, { passive: true });

    return () => {
      clearProgrammaticTimers();
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationChange);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('scrollend', handleScrollEnd);
    };
  }, [
    brochureRef,
    clearManualIntent,
    clearProgrammaticTimers,
    enabled,
    endProgrammaticScroll,
    isScrollLocked,
    syncBaseline,
  ]);

  return { beginProgrammaticScroll };
}
