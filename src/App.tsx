import { useCallback, useEffect, useRef, useState } from 'react';
import { BrochureSlide } from './components/BrochureSlide';
import {
  type ContactChannel,
  ConfirmContactModal,
} from './components/ConfirmContactModal';
import { ContactSection } from './components/ContactSection';
import { StickyTopBar } from './components/StickyTopBar';
import { UnqualifiedScreen } from './components/UnqualifiedScreen';
import { BROCHURE_SLIDES, CTA_TIMINGS_MS } from './data/brochure';
import { useBrochureScrollTracking } from './hooks/useBrochureScrollTracking';
import {
  initMetaPixel,
  isVisitorUnqualified,
  trackJvcEvent,
  UNQUALIFIED_STORAGE_KEY,
} from './lib/metaPixel';

export default function App() {
  const [isUnqualified, setIsUnqualified] = useState(() =>
    isVisitorUnqualified(),
  );
  const [showViewCharges, setShowViewCharges] = useState(false);
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const [showCallNow, setShowCallNow] = useState(false);
  const [eagerCostSection, setEagerCostSection] = useState(false);
  const [pendingChannel, setPendingChannel] = useState<ContactChannel | null>(
    null,
  );
  const [pendingScrollToCall, setPendingScrollToCall] = useState(false);
  const topBarRef = useRef<HTMLElement | null>(null);
  const brochureRef = useRef<HTMLDivElement | null>(null);

  const { beginProgrammaticScroll } = useBrochureScrollTracking(
    brochureRef,
    pendingChannel !== null,
    !isUnqualified,
  );

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === UNQUALIFIED_STORAGE_KEY && event.newValue === '1') {
        setPendingChannel(null);
        setPendingScrollToCall(false);
        setIsUnqualified(true);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  useEffect(() => {
    if (isUnqualified) {
      return;
    }

    initMetaPixel();

    const viewChargesTimer = window.setTimeout(
      () => setShowViewCharges(true),
      CTA_TIMINGS_MS.viewCharges,
    );
    const whatsappTimer = window.setTimeout(
      () => setShowWhatsApp(true),
      CTA_TIMINGS_MS.whatsapp,
    );
    const callNowTimer = window.setTimeout(
      () => setShowCallNow(true),
      CTA_TIMINGS_MS.callNow,
    );

    return () => {
      window.clearTimeout(viewChargesTimer);
      window.clearTimeout(whatsappTimer);
      window.clearTimeout(callNowTimer);
    };
  }, [isUnqualified]);

  // Smoothly scroll to the bottom Call Now section once the popup closes AND the 18s section is mounted
  useEffect(() => {
    if (isUnqualified || !pendingScrollToCall || pendingChannel !== null || !showCallNow) {
      return;
    }

    const scrollTimer = window.setTimeout(() => {
      const contactEl = document.getElementById('contact-call-section');
      if (!contactEl) {
        return;
      }

      beginProgrammaticScroll();
      const targetTop = Math.max(
        0,
        contactEl.getBoundingClientRect().bottom +
          window.scrollY -
          window.innerHeight,
      );
      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;

      window.scrollTo({
        top: targetTop,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
      setPendingScrollToCall(false);
    }, 80);

    return () => window.clearTimeout(scrollTimer);
  }, [beginProgrammaticScroll, isUnqualified, pendingChannel, pendingScrollToCall, showCallNow]);

  const handleViewCharges = useCallback(() => {
    if (isUnqualified) {
      return;
    }
    trackJvcEvent('JVC_ViewChargesClick');
    beginProgrammaticScroll();
    setEagerCostSection(true);
    const target = document.getElementById('cost-breakdown');
    if (!target) {
      return;
    }

    const headerHeight = topBarRef.current?.getBoundingClientRect().height ?? 56;
    const targetTop = Math.max(
      0,
      target.getBoundingClientRect().top + window.scrollY - headerHeight - 4,
    );

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    window.scrollTo({
      top: targetTop,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [beginProgrammaticScroll, isUnqualified]);

  const handleOpenWhatsAppModal = useCallback(() => {
    if (!isUnqualified) {
      setPendingChannel('whatsapp');
    }
  }, [isUnqualified]);

  const handleOpenCallModal = useCallback(() => {
    if (!isUnqualified) {
      setPendingChannel('call');
    }
  }, [isUnqualified]);

  const handleCloseModal = useCallback(() => {
    setPendingChannel(null);
  }, []);

  const handleUrgentEnquiryClick = useCallback(() => {
    if (isUnqualified) {
      return;
    }
    setPendingChannel(null);
    setPendingScrollToCall(true);
  }, [isUnqualified]);

  const handleUnqualified = useCallback(() => {
    setPendingChannel(null);
    setPendingScrollToCall(false);
    setShowViewCharges(false);
    setShowWhatsApp(false);
    setShowCallNow(false);
    setIsUnqualified(true);
  }, []);

  if (isUnqualified) {
    return <UnqualifiedScreen />;
  }

  return (
    <div className="min-h-screen min-h-dvh w-full bg-white">
      <StickyTopBar
        barRef={topBarRef}
        showViewCharges={showViewCharges}
        showWhatsApp={showWhatsApp}
        onViewCharges={handleViewCharges}
        onWhatsAppClick={handleOpenWhatsAppModal}
      />

      <main
        className="w-full bg-white"
        aria-label="Kensington Manor JVC Studio Property Brochure"
      >
        <div
          ref={brochureRef}
          className="flex w-full flex-col gap-[5px] bg-white"
        >
          {BROCHURE_SLIDES.map((slide) => (
            <BrochureSlide
              key={slide.number}
              slide={slide}
              forceEager={eagerCostSection && slide.number >= 16}
            />
          ))}
        </div>
        {showCallNow && <ContactSection onCallClick={handleOpenCallModal} />}
      </main>

      <ConfirmContactModal
        channel={pendingChannel}
        onClose={handleCloseModal}
        onUnqualified={handleUnqualified}
        onUrgentEnquiryClick={handleUrgentEnquiryClick}
      />
    </div>
  );
}
