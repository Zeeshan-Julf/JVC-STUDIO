import { Check, Phone, X } from 'lucide-react';
import { type MouseEvent, useEffect, useRef } from 'react';
import { PROPERTY_CONTACT, WHATSAPP_HREF } from '../data/brochure';
import { rejectVisitor, trackJvcEvent } from '../lib/metaPixel';

export type ContactChannel = 'whatsapp' | 'call';

interface ConfirmContactModalProps {
  channel: ContactChannel | null;
  onClose: () => void;
  onUnqualified: () => void;
  onUrgentEnquiryClick: () => void;
}

export function ConfirmContactModal({
  channel,
  onClose,
  onUnqualified,
  onUrgentEnquiryClick,
}: ConfirmContactModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const confirmCloseTimerRef = useRef<number | null>(null);
  const actionHandledRef = useRef(false);

  useEffect(() => {
    actionHandledRef.current = false;
  }, [channel]);

  useEffect(() => {
    return () => {
      if (confirmCloseTimerRef.current !== null) {
        window.clearTimeout(confirmCloseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!channel) {
      return;
    }

    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    const scrollY = window.scrollY;
    const { body, documentElement: html } = document;

    const prevBodyOverflow = body.style.overflow;
    const prevBodyPosition = body.style.position;
    const prevBodyTop = body.style.top;
    const prevBodyLeft = body.style.left;
    const prevBodyRight = body.style.right;
    const prevBodyWidth = body.style.width;
    const prevHtmlScrollBehavior = html.style.scrollBehavior;

    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';

    closeBtnRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      html.style.scrollBehavior = 'auto';
      body.style.overflow = prevBodyOverflow;
      body.style.position = prevBodyPosition;
      body.style.top = prevBodyTop;
      body.style.left = prevBodyLeft;
      body.style.right = prevBodyRight;
      body.style.width = prevBodyWidth;
      window.scrollTo(0, scrollY);
      html.style.scrollBehavior = prevHtmlScrollBehavior;
      lastFocusedRef.current?.focus?.({ preventScroll: true });
    };
  }, [channel, onClose]);

  if (!channel) {
    return null;
  }

  const isWhatsApp = channel === 'whatsapp';
  const confirmHref = isWhatsApp ? WHATSAPP_HREF : PROPERTY_CONTACT.phoneHref;

  const scheduleClose = () => {
    if (confirmCloseTimerRef.current !== null) {
      window.clearTimeout(confirmCloseTimerRef.current);
    }
    confirmCloseTimerRef.current = window.setTimeout(() => {
      confirmCloseTimerRef.current = null;
      onClose();
    }, 150);
  };

  const handleConfirmClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (actionHandledRef.current) {
      event.preventDefault();
      return;
    }

    actionHandledRef.current = true;
    const eventName = isWhatsApp ? 'JVC_WhatsAppConfirmed' : 'JVC_CallConfirmed';
    // Invokes tracking synchronously (plus JVC_PropertyInterest once) before anchor navigation; max once per page load
    trackJvcEvent(eventName, { contact_method: channel });
    scheduleClose();
  };

  const handleUrgentEnquiryClick = () => {
    if (actionHandledRef.current) {
      return;
    }
    actionHandledRef.current = true;
    // Intentionally triggers NO tracking events and does NOT open the phone dialer
    onUrgentEnquiryClick();
  };

  const handleUnqualifiedClick = () => {
    if (actionHandledRef.current) {
      return;
    }
    actionHandledRef.current = true;
    rejectVisitor(channel);
    onUnqualified();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-contact-heading"
      aria-describedby="confirm-contact-description"
      onClick={onClose}
      className="modal-backdrop-fade safe-modal-overlay fixed inset-0 z-[100] flex items-center justify-center bg-black/55"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="modal-card-enter relative w-full max-w-[420px] rounded-lg bg-white px-5 pt-9 pb-6 text-center shadow-xl min-[375px]:px-6 sm:px-7 sm:pt-10 sm:pb-7"
      >
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-2.5 right-2.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-[#6b7280] transition-colors hover:bg-[#f3f4f6] hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
        >
          <X className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
        </button>

        <h2
          id="confirm-contact-heading"
          className="text-[19px] leading-snug font-bold tracking-tight text-navy min-[375px]:text-xl sm:text-[22px]"
          style={{ textWrap: 'balance' }}
        >
          Before You Contact Us
        </h2>

        <p
          id="confirm-contact-description"
          className="mx-auto mt-3 max-w-[340px] text-[13.5px] leading-relaxed font-normal text-[#4b5563] min-[375px]:text-sm sm:text-[15px]"
        >
          This is our <strong className="font-bold no-underline">only available studio</strong> in JVC. Please ensure your inquiry is about this particular property only.
        </p>

        {isWhatsApp && (
          <button
            type="button"
            onClick={handleUrgentEnquiryClick}
            className="mt-5 flex w-full cursor-pointer items-center gap-3 rounded-md border border-[#e6c453] bg-[#fdf9eb] px-3.5 py-3 text-left transition-colors hover:bg-[#faf2d4] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold"
              aria-hidden="true"
            >
              <Phone className="h-[18px] w-[18px] text-navy" strokeWidth={2.2} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] leading-snug font-bold text-navy sm:text-sm">
                Have an urgent enquiry?
              </span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-[#4b5563] sm:text-[13px]">
                For immediate assistance, feel free to call us directly.
              </span>
            </span>
          </button>
        )}

        <div className="mt-5 flex flex-col gap-3 sm:mt-6">
          <a
            href={confirmHref}
            target={isWhatsApp ? '_blank' : undefined}
            rel={isWhatsApp ? 'noopener noreferrer' : undefined}
            onClick={handleConfirmClick}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-[#15803d] px-4 py-2.5 text-[13.5px] leading-snug font-semibold text-white transition-colors hover:bg-[#166534] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803d] sm:text-sm"
          >
            <Check
              className="h-[18px] w-[18px] shrink-0 text-white"
              strokeWidth={2.5}
              aria-hidden="true"
            />
            <span>Yes, I&apos;m interested in this one.</span>
          </a>

          <button
            type="button"
            onClick={handleUnqualifiedClick}
            className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#dc2626] px-4 py-2.5 text-[13.5px] leading-snug font-semibold text-white transition-colors hover:bg-[#b91c1c] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc2626] sm:text-sm"
          >
            <X
              className="h-[18px] w-[18px] shrink-0 text-white"
              strokeWidth={2.5}
              aria-hidden="true"
            />
            <span>No, I&apos;m looking for something else.</span>
          </button>
        </div>
      </div>
    </div>
  );
}
