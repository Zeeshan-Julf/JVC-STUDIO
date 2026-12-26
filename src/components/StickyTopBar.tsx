import { Calculator } from 'lucide-react';
import type { RefObject } from 'react';
import { WhatsAppIcon } from './WhatsAppIcon';

interface StickyTopBarProps {
  barRef: RefObject<HTMLElement | null>;
  showViewCharges: boolean;
  showWhatsApp: boolean;
  onViewCharges: () => void;
  onWhatsAppClick: () => void;
}

export function StickyTopBar({
  barRef,
  showViewCharges,
  showWhatsApp,
  onViewCharges,
  onWhatsAppClick,
}: StickyTopBarProps) {
  return (
    <header
      ref={barRef}
      aria-label="Quick property actions"
      aria-hidden={!showViewCharges}
      className={`safe-top-bar cta-bar-reveal-top fixed top-0 right-0 left-0 z-50 bg-white ${
        showViewCharges
          ? 'pointer-events-auto translate-y-0 opacity-100'
          : 'pointer-events-none -translate-y-full opacity-0'
      }`}
    >
      <div className="flex w-full items-center">
        <div
          className={`cta-split-item min-w-0 overflow-hidden ${
            showWhatsApp ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          style={{
            flexGrow: showWhatsApp ? 1 : 0,
            flexShrink: 1,
            flexBasis: '0%',
            marginRight: showWhatsApp ? '8px' : '0px',
            opacity: showWhatsApp ? 1 : 0,
            transform: showWhatsApp ? 'translateX(0)' : 'translateX(-20px)',
          }}
          aria-hidden={!showWhatsApp}
        >
          <button
            type="button"
            onClick={onWhatsAppClick}
            tabIndex={showWhatsApp ? 0 : -1}
            className="flex h-11 w-full max-w-full min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-navy px-2 text-[12.5px] font-semibold tracking-[0.01em] whitespace-nowrap text-white transition-colors hover:bg-navy-hover active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy min-[375px]:px-3 min-[375px]:text-[13.5px] sm:gap-2 sm:px-4 sm:text-sm"
          >
            <WhatsAppIcon className="h-4 w-4 shrink-0 text-white min-[375px]:h-[17px] min-[375px]:w-[17px] sm:h-[18px] sm:w-[18px]" />
            <span className="truncate">WhatsApp Now</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onViewCharges}
          tabIndex={showViewCharges ? 0 : -1}
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: '0%' }}
          className="cta-split-item flex h-11 max-w-full min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-gold px-2 text-[12.5px] font-semibold tracking-[0.01em] whitespace-nowrap text-navy transition-colors hover:bg-gold-hover active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy min-[375px]:px-3 min-[375px]:text-[13.5px] sm:gap-2 sm:px-4 sm:text-sm"
        >
          <Calculator
            className="h-4 w-4 shrink-0 text-navy min-[375px]:h-[17px] min-[375px]:w-[17px] sm:h-[18px] sm:w-[18px]"
            strokeWidth={2.2}
            aria-hidden="true"
          />
          <span className="truncate">View Charges</span>
        </button>
      </div>
    </header>
  );
}
