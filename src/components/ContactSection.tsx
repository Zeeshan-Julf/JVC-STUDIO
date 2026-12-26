import { Phone } from 'lucide-react';

interface ContactSectionProps {
  onCallClick: () => void;
}

export function ContactSection({ onCallClick }: ContactSectionProps) {
  return (
    <section
      id="contact-call-section"
      aria-labelledby="contact-section-heading"
      className="contact-fade-in safe-contact-section w-full bg-white text-center"
    >
      <div className="mx-auto max-w-lg">
        <h2
          id="contact-section-heading"
          className="text-[19px] leading-snug font-bold tracking-tight text-navy min-[375px]:text-xl sm:text-2xl"
          style={{ textWrap: 'balance' }}
        >
          Interested in This Furnished Studio?
        </h2>
        <p className="mx-auto mt-2.5 max-w-md text-[13.5px] leading-relaxed text-[#4b5563] min-[375px]:text-sm sm:mt-3 sm:text-[15px]">
          Speak with our team to learn more about this studio in JVC or to arrange a viewing.
        </p>
        <div className="mt-5 flex justify-center sm:mt-6">
          <button
            type="button"
            onClick={onCallClick}
            className="inline-flex h-11 w-full max-w-[280px] cursor-pointer items-center justify-center gap-2 rounded-md bg-[#15803d] px-6 text-sm font-semibold tracking-[0.01em] whitespace-nowrap text-white transition-colors hover:bg-[#166534] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803d] min-[430px]:w-auto min-[430px]:min-w-[184px] sm:h-12 sm:px-7"
          >
            <Phone
              className="h-[18px] w-[18px] shrink-0 text-white"
              strokeWidth={2.2}
              aria-hidden="true"
            />
            <span>Call Now</span>
          </button>
        </div>
      </div>
    </section>
  );
}
