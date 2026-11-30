import { useState, useMemo, useEffect } from 'react';
import {
  Home,
  Store,
  Instagram,
  Search,
  ArrowDown,
  X,
  CheckCircle2,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from './lib/firebase';
import {
  subscribeToPublishedProducts,
  subscribeToCatalogSeeded,
} from './lib/productService';
import {
  subscribeToSellerOrders,
  type CustomerOrderRecord,
} from './lib/orderService';
import {
  BRAND_LOGO_URL,
  HERO_SHOWROOM_URL,
  CATEGORY_TABS,
  CLOTHING_PRODUCTS,
  ClothingCategory,
  ClothingProduct,
} from './data/products';
import { ResilientImage } from './components/ResilientImage';
import { ProductCard } from './components/ProductCard';
import { ProductDetailSheet } from './components/ProductDetailSheet';
import { BuyOrderSheet, type BuyCheckoutTarget } from './components/BuyOrderSheet';
import { SellerPublishModal } from './components/SellerPublishModal';
import {
  FullscreenImageViewer,
  type FullscreenImageTarget,
} from './components/FullscreenImageViewer';
import {
  PWAInstallButton,
  OfflineIndicator,
} from './components/PWAInstallBar';

export default function App() {
  const [activeTab, setActiveTab] = useState<'home' | 'sell'>('home');
  const [selectedCategory, setSelectedCategory] = useState<ClothingCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<ClothingProduct | null>(null);
  const [buyTarget, setBuyTarget] = useState<BuyCheckoutTarget | null>(null);
  const [fullscreenImage, setFullscreenImage] =
    useState<FullscreenImageTarget | null>(null);
  const [isSellerModalOpen, setIsSellerModalOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [publishedProducts, setPublishedProducts] = useState<ClothingProduct[]>([]);
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [isCatalogSeeded, setIsCatalogSeeded] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string>('');

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    const unsubSeeded = subscribeToCatalogSeeded((seeded) => {
      setIsCatalogSeeded(seeded);
    });
    const unsubProducts = subscribeToPublishedProducts(
      (items) => {
        setPublishedProducts(items);
      },
      (err) => {
        console.error('Products subscription error:', err);
      }
    );
    return () => {
      unsubAuth();
      unsubSeeded();
      unsubProducts();
    };
  }, []);

  useEffect(() => {
    if (!currentUser) {
      setOrders([]);
      return;
    }
    const unsubOrders = subscribeToSellerOrders(
      currentUser,
      (list) => {
        setOrders(list);
      },
      (err) => {
        console.error('Orders subscription error:', err);
      }
    );
    return () => {
      unsubOrders();
    };
  }, [currentUser]);

  const allProducts = useMemo(
    () =>
      isCatalogSeeded
        ? publishedProducts
        : [...publishedProducts, ...CLOTHING_PRODUCTS],
    [publishedProducts, isCatalogSeeded]
  );


  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProducts.filter((item) => {
      const matchesCategory =
        selectedCategory === 'all' ||
        (selectedCategory === 'free'
          ? Boolean(item.isFreeProduct || item.price === 0)
          : item.category === selectedCategory);
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        item.fabric.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.toLowerCase().includes(q)) ||
        (item.productCode && item.productCode.toLowerCase().includes(q))
      );
    });
  }, [allProducts, selectedCategory, searchQuery]);

  const handleStartBuy = (
    product: ClothingProduct,
    size: string,
    color?: string
  ) => {
    setSelectedProduct(null);
    setBuyTarget({ product, size, color });
  };

  const handleGoHome = () => {
    setActiveTab('home');
    setIsSellerModalOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSeller = () => {
    setActiveTab('sell');
    setIsSellerModalOpen(true);
  };

  const handleCloseSeller = () => {
    setActiveTab('home');
    setIsSellerModalOpen(false);
  };

  const handleProductPublished = (message: string) => {
    setIsSellerModalOpen(false);
    setActiveTab('home');
    setSelectedCategory('all');
    setSearchQuery('');
    setPublishNotice(message);
    window.setTimeout(() => setPublishNotice(''), 5000);
    const el = document.getElementById('catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const jumpToCategory = (category: ClothingCategory) => {
    setActiveTab('home');
    setSelectedCategory(category);
    const el = document.getElementById('catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF8] text-[#141413]">
      {/* Top Bar — strictly 1-row, 3-zone contract */}
      <header className="sticky top-0 z-30 h-[54px] bg-[#FAFAF8]/92 backdrop-blur-md border-b border-black/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title + Uploaded Brand Image */}
          <button
            type="button"
            onClick={handleGoHome}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#141413] rounded-lg"
          >
            <span className="w-8 h-8 rounded-full overflow-hidden border border-[#B45309]/50 bg-black shrink-0">
              <ResilientImage
                src={BRAND_LOGO_URL}
                alt="Avyoksh"
                className="w-full h-full object-cover"
              />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0">
              Avyoksh
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links (Desktop) */}
          <nav
            aria-label="मुख्य नेविगेशन"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5C5B57]"
          >
            <button
              type="button"
              onClick={handleGoHome}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#141413] ${
                activeTab === 'home'
                  ? 'text-[#141413] underline underline-offset-4 decoration-2'
                  : ''
              }`}
            >
              होम पेज
            </button>
            <button
              type="button"
              onClick={() => jumpToCategory('all')}
              className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#141413]"
            >
              कपड़े खरीदें
            </button>
            <button
              type="button"
              onClick={() => jumpToCategory('mens')}
              className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#141413]"
            >
              मेन्स वियर
            </button>
            <button
              type="button"
              onClick={() => jumpToCategory('womens')}
              className="whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#141413]"
            >
              वुमेन्स वियर
            </button>
            <button
              type="button"
              onClick={handleOpenSeller}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#141413] ${
                activeTab === 'sell'
                  ? 'text-[#15803D] font-semibold underline underline-offset-4 decoration-2'
                  : ''
              }`}
            >
              सेल करें
            </button>
          </nav>

          {/* Zone 3: Single Primary Action (Open Instagram) */}
          <div className="flex items-center shrink-0">
            <a
              href="https://www.instagram.com/avyoksh?fqnt=bG12aDhubTZtbDF4"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#141413] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#2A2A28] transition-colors whitespace-nowrap shrink-0"
              aria-label="Open Instagram Avyoksh"
            >
              <Instagram className="w-4 h-4 shrink-0" />
              <span>Open Instagram</span>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {publishNotice && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="p-3.5 rounded-xl bg-[#15803D]/10 border border-[#15803D]/25 text-[#166534] text-sm font-semibold flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{publishNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setPublishNotice('')}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[#15803D]/10"
                aria-label="सूचना बंद करें"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Section 1: Storefront Hero — Followers Free Products Showcase */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="flex items-center gap-3.5 mb-4">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-[#B45309]/60 bg-black shrink-0 shadow-sm">
                  <ResilientImage
                    src={BRAND_LOGO_URL}
                    alt="Avyoksh ब्रांड लोगो"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#141413]">
                    Avyoksh फॉलोअर्स फ्री स्टोर
                  </p>
                  <p className="text-xs font-medium text-[#15803D] mt-0.5">
                    Instagram व YouTube फॉलोअर्स के लिए ₹0 (FREE) कपड़े
                  </p>
                </div>
              </div>

              <div className="mb-3.5 border-l-4 border-[#15803D] bg-[#15803D]/[0.07] pl-3.5 pr-4 py-2 rounded-r-lg text-xs sm:text-sm font-semibold text-[#166534]">
                फॉलोअर्स स्पेशल रिवॉर्ड · चुनिंदा ड्रेस बिल्कुल FREE (₹0)
              </div>

              <h1 className="font-display text-[clamp(1.85rem,3.6vw,3rem)] font-bold tracking-tight text-[#141413] leading-[1.18] [text-wrap:balance]">
                Avyoksh फॉलोअर्स के लिए बिल्कुल FREE कपड़े और खास गिफ्ट
              </h1>

              <p className="mt-4 text-[15px] sm:text-base text-[#5C5B57] leading-relaxed max-w-xl">
                यदि आप Avyoksh को Instagram पर फॉलो करते हैं, तो यहां से अपने पसंद की कुर्ती, शर्ट, साड़ी और ट्रेंडिंग कपड़े बिल्कुल ₹0 (FREE) में सीधे घर मंगाएं — मुफ्त डिलीवरी और कैश ऑन डिलीवरी के साथ।
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('free');
                    const el = document.getElementById('catalog');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="min-h-[48px] px-6 py-3 rounded-xl bg-[#15803D] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>फ्री कपड़े देखें (₹0)</span>
                  <ArrowDown className="w-4 h-4 shrink-0" />
                </button>
                <a
                  href="https://www.instagram.com/avyoksh?fqnt=bG12aDhubTZtbDF4"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-5 py-3 rounded-xl border border-black/[0.15] bg-white text-[#141413] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#F2F0EC] transition-colors whitespace-nowrap shrink-0"
                >
                  <Instagram className="w-4 h-4 shrink-0" />
                  <span>Instagram फॉलो करें</span>
                </a>
                <PWAInstallButton />
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative aspect-[16/10] lg:aspect-auto lg:h-full min-h-[240px] rounded-2xl overflow-hidden border border-black/[0.08] bg-[#F2F0EC]">
                <ResilientImage
                  src={HERO_SHOWROOM_URL}
                  alt="Avyoksh फॉलोअर्स फ्री कपड़ा कलेक्शन"
                  fallbackTitle="Avyoksh फॉलोअर्स फ्री कलेक्शन"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 sm:p-6">
                  <p className="text-xs text-[#FDE047] font-semibold">
                    Avyoksh फॉलोअर्स रिवॉर्ड · ₹0 फ्री कलेक्शन
                  </p>
                  <p className="mt-1 text-sm sm:text-lg font-semibold text-white leading-snug">
                    फॉलोअर्स के लिए खास फ्री ड्रेस व शर्ट — सीधे आपके घर तक डिलीवरी
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Clothing Store Catalog */}
        <section
          id="catalog"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 border-t border-black/[0.06]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#141413]">
                फॉलोअर्स के लिए फ्री (₹0) व कपड़ा कलेक्शन
              </h2>
              <p className="mt-1 text-sm text-[#5C5B57]">
                Avyoksh फॉलोअर्स के लिए फ्री प्रोडक्ट्स और खास डील्स — साइज चुनें और तुरंत Buy करें
              </p>
            </div>

            {/* Search bar */}
            <div className="relative w-full md:w-72 shrink-0">
              <Search className="w-4 h-4 text-[#5C5B57] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="शर्ट, साड़ी, कुर्ती खोजें..."
                aria-label="कपड़े खोजें"
                className="w-full min-h-[44px] pl-10 pr-9 rounded-xl bg-white border border-black/[0.12] text-sm text-[#141413] placeholder:text-[#5C5B57] focus:outline-2 focus:outline-[#141413]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#5C5B57] hover:text-[#141413]"
                  aria-label="खोज साफ़ करें"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Interactive Category Filter Buttons */}
          <div
            role="tablist"
            aria-label="कपड़ों की श्रेणियां"
            className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-6"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = selectedCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(tab.id)}
                  className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#141413] text-white'
                      : 'bg-[#F2F0EC] text-[#5C5B57] hover:text-[#141413] hover:bg-[#E7E4DD]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="py-14 text-center bg-white border border-black/[0.08] rounded-2xl">
              <p className="text-base font-semibold text-[#141413]">
                इस खोज से जुड़ा कोई कपड़ा नहीं मिला
              </p>
              <p className="mt-1 text-sm text-[#5C5B57]">
                कृपया दूसरा नाम लिखें या सभी कपड़े देखें।
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#141413] text-white text-sm font-semibold"
              >
                सभी कपड़े दिखाएं
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={(item) => setSelectedProduct(item)}
                  onBuy={(item, size) => handleStartBuy(item, size)}
                  onFullscreenImage={(imageUrl, alt) =>
                    setFullscreenImage({
                      images: [imageUrl],
                      initialIndex: 0,
                      alt,
                    })
                  }
                />
              ))}
            </div>
          )}
        </section>

        {/* Section 3: Store Assurance Strip */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 border-t border-black/[0.06]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            <div>
              <h3 className="text-base font-bold text-[#141413]">
                01. फॉलोअर्स के लिए ₹0 फ्री प्रोडक्ट
              </h3>
              <p className="mt-1.5 text-sm text-[#5C5B57] leading-relaxed">
                Avyoksh के Instagram और YouTube फॉलोअर्स के लिए चुनिंदा कपड़े बिल्कुल FREE (₹0) उपलब्ध कराए जाते हैं।
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold text-[#141413]">
                02. मुफ्त डिलीवरी व कैश ऑन डिलीवरी
              </h3>
              <p className="mt-1.5 text-sm text-[#5C5B57] leading-relaxed">
                ऑर्डर करने पर कोई अतिरिक्त डिलीवरी चार्ज नहीं — घर तक सुरक्षित और तेज़ डिलीवरी।
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold text-[#141413]">
                03. Avyoksh डायरेक्ट क्वालिटी
              </h3>
              <p className="mt-1.5 text-sm text-[#5C5B57] leading-relaxed">
                हर शर्ट, साड़ी, कुर्ती और जैकेट की सिलाई और कपड़े की पूरी जांच के बाद ही डिस्पैच किया जाता है।
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-black/[0.08] bg-white pb-20 md:pb-8 pt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5C5B57]">
          <span>© 2026 Avyoksh · ऑनलाइन कपड़ा शॉपिंग और सेलर ऐप</span>
          <span>मेन्स वियर · वुमेन्स वियर · एथनिक · कैज़ुअल</span>
        </div>
      </footer>

      {/* Mobile Android 2-Button Fixed Bottom Navigation Bar */}
      <nav
        aria-label="ऐप मुख्य बटन"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[56px] bg-white/95 backdrop-blur-md border-t border-black/[0.1] pb-safe"
      >
        <div className="grid grid-cols-2 h-full">
          <button
            type="button"
            onClick={handleGoHome}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
              activeTab === 'home'
                ? 'text-[#141413] font-semibold'
                : 'text-[#5C5B57]'
            }`}
          >
            {activeTab === 'home' && (
              <span className="absolute top-0 inset-x-10 h-0.5 bg-[#141413] rounded-b" />
            )}
            <Home
              className="w-5 h-5"
              strokeWidth={activeTab === 'home' ? 2.4 : 1.75}
            />
            <span className="text-[11px] leading-none whitespace-nowrap">
              होम पेज
            </span>
          </button>

          <button
            type="button"
            onClick={handleOpenSeller}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
              activeTab === 'sell'
                ? 'text-[#15803D] font-semibold'
                : 'text-[#5C5B57]'
            }`}
          >
            {activeTab === 'sell' && (
              <span className="absolute top-0 inset-x-10 h-0.5 bg-[#15803D] rounded-b" />
            )}
            <Store
              className="w-5 h-5"
              strokeWidth={activeTab === 'sell' ? 2.4 : 1.75}
            />
            <span className="text-[11px] leading-none whitespace-nowrap">
              सेल करें
            </span>
          </button>
        </div>
      </nav>

      {/* Modals & Drawers */}
      <ProductDetailSheet
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onBuy={handleStartBuy}
        onFullscreenImage={(images, initialIndex, alt) =>
          setFullscreenImage({ images, initialIndex, alt })
        }
      />

      <BuyOrderSheet
        target={buyTarget}
        onClose={() => setBuyTarget(null)}
      />

      <SellerPublishModal
        isOpen={isSellerModalOpen}
        currentUser={currentUser}
        allProducts={allProducts}
        orders={orders}
        isCatalogSeeded={isCatalogSeeded}
        onClose={handleCloseSeller}
        onPublished={handleProductPublished}
      />

      <FullscreenImageViewer
        target={fullscreenImage}
        onClose={() => setFullscreenImage(null)}
      />

      <OfflineIndicator />
    </div>
  );
}
