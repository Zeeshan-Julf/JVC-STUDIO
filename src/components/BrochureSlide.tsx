import { useState } from 'react';
import type { BrochureSlideData } from '../data/brochure';

interface BrochureSlideProps {
  slide: BrochureSlideData;
  forceEager?: boolean;
}

export function BrochureSlide({ slide, forceEager = false }: BrochureSlideProps) {
  const [hasError, setHasError] = useState(false);

  return (
    <div
      id={slide.sectionId}
      className="relative w-full overflow-hidden bg-white leading-none"
      style={{ aspectRatio: `${slide.width} / ${slide.height}` }}
    >
      {hasError ? (
        <div className="flex h-full w-full flex-col items-center justify-center bg-white px-4 text-center sm:px-6">
          <p className="text-sm font-semibold text-navy">Kensington Manor, JVC</p>
          <p className="mt-2 max-w-md text-xs text-navy/70">{slide.alt}</p>
        </div>
      ) : (
        <img
          src={slide.src}
          alt={slide.alt}
          width={slide.width}
          height={slide.height}
          loading={slide.priority || forceEager ? 'eager' : 'lazy'}
          decoding={slide.priority ? 'sync' : 'async'}
          fetchPriority={slide.priority ? 'high' : 'auto'}
          draggable={false}
          onError={() => setHasError(true)}
          style={{ aspectRatio: `${slide.width} / ${slide.height}` }}
          className="block h-auto w-full max-w-full select-none"
        />
      )}
    </div>
  );
}
