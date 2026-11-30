import { useState } from 'react';
import { ShoppingBag, Maximize2 } from 'lucide-react';
import { ClothingProduct, formatINR } from '../data/products';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: ClothingProduct;
  onSelect: (product: ClothingProduct) => void;
  onBuy: (product: ClothingProduct, size: string) => void;
  onFullscreenImage?: (imageUrl: string, alt: string) => void;
}

export function ProductCard({
  product,
  onSelect,
  onBuy,
  onFullscreenImage,
}: ProductCardProps) {
  const [selectedSize, setSelectedSize] = useState<string>(
    product.sizes[0] || 'Free Size'
  );

  const handleBuyClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onBuy(product, selectedSize);
  };

  const isFree = product.isFreeProduct || product.price === 0;

  return (
    <article className="group flex flex-col bg-white border border-black/[0.08] rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-black/[0.05]">
      <div className="relative h-[300px] sm:h-[330px] w-full bg-[#F7F6F3] overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="w-full h-full flex items-center justify-center text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413]"
          aria-label={`${product.name} विवरण देखें`}
        >
          <ResilientImage
            src={product.image}
            alt={product.name}
            fallbackTitle={product.name}
            className="w-full h-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.02]"
          />
        </button>
        {onFullscreenImage && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFullscreenImage(product.image, product.name);
            }}
            className="absolute bottom-2.5 right-2.5 min-w-[38px] min-h-[38px] rounded-xl bg-white/90 backdrop-blur-xs border border-black/[0.1] text-[#141413] flex items-center justify-center shadow-xs hover:bg-white transition-colors"
            aria-label={`${product.name} फुल इमेज देखें`}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex flex-col flex-1 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#5C5B57]">
          <span className="truncate">
            {product.categoryLabel} · {product.fabric}
          </span>
          <span className="shrink-0 text-[#9A3412] font-medium">
            {product.stockNote}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-1.5 text-left text-base font-semibold text-[#141413] leading-snug line-clamp-2 hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#141413]"
        >
          {product.name}
        </button>

        <div className="mt-2.5 flex items-baseline gap-2.5 flex-wrap tabular-nums">
          <span
            className={`text-lg font-bold ${
              isFree ? 'text-[#15803D]' : 'text-[#141413]'
            }`}
          >
            {isFree ? 'FREE' : formatINR(product.price)}
          </span>
          {product.mrp > product.price && (
            <span className="text-xs text-[#5C5B57] line-through">
              {formatINR(product.mrp)}
            </span>
          )}
          {isFree && (
            <span className="text-xs font-semibold text-[#15803D]">
              · फॉलोअर्स के लिए ₹0
            </span>
          )}
        </div>

        {product.colors && product.colors.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5">
            <span className="text-[11px] text-[#5C5B57] mr-1">रंग:</span>
            {product.colors.slice(0, 6).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: c.hex }}
              />
            ))}
            {product.colors.length > 6 && (
              <span className="text-[11px] text-[#5C5B57]">
                +{product.colors.length - 6}
              </span>
            )}
          </div>
        )}

        <div className="mt-4 pt-3.5 border-t border-black/[0.06] flex flex-col gap-3 mt-auto">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#5C5B57] shrink-0">साइज:</span>
            <div className="flex items-center gap-1 flex-wrap justify-end">
              {product.sizes.slice(0, 5).map((size) => {
                const active = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-[32px] min-h-[32px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#141413] ${
                      active
                        ? 'bg-[#141413] text-white'
                        : 'bg-[#F2F0EC] text-[#141413] hover:bg-[#E7E4DD]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleBuyClick}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#141413] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2A2A28] active:scale-[0.99] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>Buy</span>
          </button>
        </div>
      </div>
    </article>
  );
}
