import { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { ResilientImage } from './ResilientImage';

export interface FullscreenImageTarget {
  images: string[];
  initialIndex: number;
  alt: string;
}

interface FullscreenImageViewerProps {
  target: FullscreenImageTarget | null;
  onClose: () => void;
}

export function FullscreenImageViewer({
  target,
  onClose,
}: FullscreenImageViewerProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (target) {
      setIndex(
        Math.max(0, Math.min(target.initialIndex, target.images.length - 1))
      );
    }
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && target.images.length > 1) {
        setIndex((prev) => (prev + 1) % target.images.length);
      } else if (e.key === 'ArrowLeft' && target.images.length > 1) {
        setIndex((prev) => (prev - 1 + target.images.length) % target.images.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [target, onClose]);

  if (!target || target.images.length === 0) return null;

  const currentSrc = target.images[index] || target.images[0];
  const hasMultiple = target.images.length > 1;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${target.alt} फुल स्क्रीन इमेज`}
      onClick={onClose}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="fixed top-4 right-4 z-10 min-w-[48px] min-h-[48px] rounded-full bg-black/70 text-white border border-white/25 flex items-center justify-center hover:bg-black/90 transition-colors"
        aria-label="फुल स्क्रीन बंद करें"
      >
        <X className="w-6 h-6" />
      </button>

      {hasMultiple && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIndex(
                (prev) => (prev - 1 + target.images.length) % target.images.length
              );
            }}
            className="fixed left-3 sm:left-5 top-1/2 -translate-y-1/2 z-10 min-w-[44px] min-h-[44px] rounded-full bg-black/65 text-white border border-white/20 flex items-center justify-center hover:bg-black/90 transition-colors"
            aria-label="पिछली इमेज"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIndex((prev) => (prev + 1) % target.images.length);
            }}
            className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-10 min-w-[44px] min-h-[44px] rounded-full bg-black/65 text-white border border-white/20 flex items-center justify-center hover:bg-black/90 transition-colors"
            aria-label="अगली इमेज"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}

      <div
        className="w-full h-full flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <ResilientImage
          src={currentSrc}
          alt={target.alt}
          fallbackTitle={target.alt}
          className="max-w-full max-h-full w-auto h-auto object-contain select-none"
        />
      </div>
    </div>
  );
}
