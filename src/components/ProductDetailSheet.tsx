import { useState, useEffect } from 'react';
import { X, ShoppingBag, Truck, ShieldCheck, Maximize2 } from 'lucide-react';
import { ClothingProduct, formatINR } from '../data/products';
import {
  fetchProductMedia,
  type ProductMediaItem,
} from '../lib/productService';
import { ResilientImage } from './ResilientImage';

interface ProductDetailSheetProps {
  product: ClothingProduct | null;
  onClose: () => void;
  onBuy: (product: ClothingProduct, size: string, color?: string) => void;
  onFullscreenImage: (
    images: string[],
    initialIndex: number,
    alt: string
  ) => void;
}

export function ProductDetailSheet({
  product,
  onClose,
  onBuy,
  onFullscreenImage,
}: ProductDetailSheetProps) {
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [activeImageUrl, setActiveImageUrl] = useState<string>('');
  const [mediaItems, setMediaItems] = useState<ProductMediaItem[]>([]);

  useEffect(() => {
    if (!product) {
      setMediaItems([]);
      return;
    }
    setSelectedSize(product.sizes[0] || 'Free Size');
    setSelectedColor(product.colors?.[0]?.name || '');
    setActiveImageUrl(product.image);

    if (product.isFromDatabase) {
      let active = true;
      fetchProductMedia(product.id)
        .then((items) => {
          if (active) setMediaItems(items);
        })
        .catch(() => {
          if (active) setMediaItems([]);
        });
      return () => {
        active = false;
      };
    } else {
      setMediaItems([]);
    }
  }, [product]);

  if (!product) return null;

  const sizeToUse = selectedSize || product.sizes[0];
  const isFree = product.isFreeProduct || product.price === 0;
  const discountPercent =
    product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : 0;

  const galleryPhotos = mediaItems.filter((m) => m.kind === 'gallery');
  const allViewableImages = Array.from(
    new Set(
      [
        product.image,
        ...galleryPhotos.map((p) => p.dataUrl),
        ...mediaItems
          .filter((m) => m.kind === 'color')
          .map((m) => m.dataUrl),
      ].filter(Boolean)
    )
  );

  const handleSelectColor = (colorName: string) => {
    setSelectedColor(colorName);
    const matchingColorMedia = mediaItems.find(
      (m) => m.kind === 'color' && m.label.toLowerCase() === colorName.toLowerCase()
    );
    if (matchingColorMedia?.dataUrl) {
      setActiveImageUrl(matchingColorMedia.dataUrl);
    }
  };

  const currentImage = activeImageUrl || product.image;

  const handleOpenImageFullscreen = () => {
    const idx = allViewableImages.indexOf(currentImage);
    onFullscreenImage(
      allViewableImages.length > 0 ? allViewableImages : [currentImage],
      idx >= 0 ? idx : 0,
      product.name
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-xs p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-2xl bg-[#FAFAF8] rounded-t-3xl md:rounded-2xl border border-black/[0.08] overflow-hidden max-h-[90vh] flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden w-10 h-1.5 bg-black/15 rounded-full mx-auto mt-3 mb-1 shrink-0" />

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-black/[0.06] shrink-0">
          <span className="text-xs font-medium text-[#5C5B57] truncate">
            {product.categoryLabel} · {product.fabric}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#141413] hover:bg-black/[0.05] transition-colors"
            aria-label="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleOpenImageFullscreen}
              className="relative w-full h-[340px] sm:h-[390px] rounded-xl overflow-hidden bg-[#F7F6F3] border border-black/[0.06] flex items-center justify-center group focus-visible:outline-2 focus-visible:outline-[#141413]"
              aria-label="इमेज को फुल स्क्रीन में देखें"
            >
              <ResilientImage
                src={currentImage}
                alt={product.name}
                fallbackTitle={product.name}
                className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-[1.01]"
              />
              <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 rounded-lg bg-black/70 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 backdrop-blur-xs">
                <Maximize2 className="w-3.5 h-3.5" />
                <span>फुल इमेज</span>
              </span>
            </button>

            {galleryPhotos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {galleryPhotos.map((photo, idx) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setActiveImageUrl(photo.dataUrl)}
                    className={`w-14 h-18 rounded-lg overflow-hidden bg-[#F7F6F3] border shrink-0 ${
                      activeImageUrl === photo.dataUrl
                        ? 'border-2 border-[#141413]'
                        : 'border-black/[0.1]'
                    }`}
                  >
                    <img
                      src={photo.dataUrl}
                      alt={`${product.name} ${idx + 1}`}
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}

            {product.videoUrl && (
              <div className="rounded-xl overflow-hidden border border-black/[0.08] bg-black">
                <video
                  src={product.videoUrl}
                  controls
                  className="w-full max-h-48 object-contain"
                />
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <h2
              id="pdp-title"
              className="text-xl font-bold text-[#141413] leading-snug"
            >
              {product.name}
            </h2>

            <div className="mt-2.5 flex items-baseline gap-3 tabular-nums">
              <span
                className={`text-2xl font-bold ${
                  isFree ? 'text-[#15803D]' : 'text-[#141413]'
                }`}
              >
                {isFree ? 'FREE' : formatINR(product.price)}
              </span>
              {product.mrp > product.price && (
                <span className="text-sm text-[#5C5B57] line-through">
                  {formatINR(product.mrp)}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="text-xs font-semibold text-[#9A3412]">
                  {discountPercent}% की बचत
                </span>
              )}
            </div>

            <p className="mt-3 text-sm text-[#5C5B57] leading-relaxed">
              {product.description}
            </p>

            {product.colors && product.colors.length > 0 && (
              <div className="mt-4">
                <span className="block text-xs font-semibold text-[#141413] mb-2">
                  उपलब्ध रंग ({selectedColor || product.colors[0].name}):
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((c) => {
                    const active = selectedColor === c.name;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => handleSelectColor(c.name)}
                        className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 ${
                          active
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-white text-[#141413] border-black/[0.12]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-5">
              <span className="block text-xs font-semibold text-[#141413] mb-2">
                अपना साइज चुनें:
              </span>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => {
                  const active = sizeToUse === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-h-[44px] min-w-[48px] px-3.5 text-sm font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#141413] text-white border-[#141413]'
                          : 'bg-white text-[#141413] border-black/[0.12] hover:border-[#141413]'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-black/[0.06] space-y-2 text-xs text-[#5C5B57]">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#141413] shrink-0" />
                <span>मुफ्त डिलीवरी · कैश ऑन डिलीवरी उपलब्ध</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#141413] shrink-0" />
                <span>7 दिन में आसान साइज एक्सचेंज और वापसी</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 sm:px-6 border-t border-black/[0.06] bg-white shrink-0">
          <button
            type="button"
            onClick={() => {
              onBuy(product, sizeToUse, selectedColor || undefined);
              onClose();
            }}
            className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#141413] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#2A2A28] transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>Buy</span>
          </button>
        </div>
      </div>
    </div>
  );
}
