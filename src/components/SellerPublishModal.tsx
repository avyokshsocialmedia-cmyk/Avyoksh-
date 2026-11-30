import { useState, useRef, useEffect, useMemo } from 'react';
import {
  X,
  Camera,
  Plus,
  Video,
  Upload,
  Check,
  Trash2,
  Star,
  LogIn,
  LogOut,
  Loader2,
  Pencil,
  Search,
  Package,
  ClipboardList,
  MapPin,
  Phone,
  MessageCircle,
  Banknote,
  User as UserIcon,
  Download,
  Copy,
  CheckCircle2,
  Smartphone,
  MoreVertical,
  ExternalLink,
  Share2,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  compressImageFile,
  validateVideoFile,
  uploadProductVideo,
} from '../lib/mediaUtils';
import {
  publishProductToFirestore,
  updateProductInFirestore,
  deletePublishedProduct,
  fetchProductMedia,
  ensureStarterCatalogSeeded,
  type GalleryPhotoInput,
  type ColorVariantInput,
} from '../lib/productService';
import {
  updateOrderStatus,
  deleteOrderRecord,
  type CustomerOrderRecord,
  type OrderStatus,
} from '../lib/orderService';
import {
  SELLER_CATEGORY_OPTIONS,
  POPULAR_COLORS,
  PRESET_SIZES,
  formatINR,
  type ClothingProduct,
} from '../data/products';
import {
  copyTextReliable,
  getShareableAppUrl,
  usePWAInstall,
} from '../hooks/usePWAInstall';
import { ResilientImage } from './ResilientImage';

interface SellerPublishModalProps {
  isOpen: boolean;
  currentUser: User | null;
  allProducts: ClothingProduct[];
  orders: CustomerOrderRecord[];
  isCatalogSeeded: boolean;
  onClose: () => void;
  onPublished: (message: string) => void;
}

const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; textClass: string; bgClass: string }
> = {
  pending: {
    label: 'नया ऑर्डर (Pending)',
    textClass: 'text-[#B45309]',
    bgClass: 'bg-[#FEF3C7]',
  },
  confirmed: {
    label: 'कन्फर्म (Confirmed)',
    textClass: 'text-[#1D4ED8]',
    bgClass: 'bg-[#DBEAFE]',
  },
  shipped: {
    label: 'शिप्ड (Shipped)',
    textClass: 'text-[#7C3AED]',
    bgClass: 'bg-[#EDE9FE]',
  },
  delivered: {
    label: 'डिलीवर्ड (Delivered)',
    textClass: 'text-[#15803D]',
    bgClass: 'bg-[#DCFCE7]',
  },
  cancelled: {
    label: 'रद्द (Cancelled)',
    textClass: 'text-[#991B1B]',
    bgClass: 'bg-[#FEE2E2]',
  },
};

export function SellerPublishModal({
  isOpen,
  currentUser,
  allProducts,
  orders,
  isCatalogSeeded,
  onClose,
  onPublished,
}: SellerPublishModalProps) {
  const [modalTab, setModalTab] = useState<
    'form' | 'manage' | 'orders' | 'download'
  >('form');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [manageSearch, setManageSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareCheckState, setShareCheckState] = useState<
    'idle' | 'checking' | 'live' | 'not_deployed'
  >('idle');

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const checkShareUrlStatus = async () => {
    if (typeof window === 'undefined') return;
    if (!window.location.hostname.startsWith('ais-dev-')) {
      setShareCheckState('live');
      return;
    }
    const shareUrl = getShareableAppUrl();
    setShareCheckState('checking');
    try {
      const res = await fetch(
        `/api/share-status?url=${encodeURIComponent(shareUrl)}`
      );
      const data = (await res.json()) as { live?: boolean };
      setShareCheckState(data.live ? 'live' : 'not_deployed');
    } catch {
      setShareCheckState('not_deployed');
    }
  };

  useEffect(() => {
    if (isOpen && modalTab === 'download') {
      void checkShareUrlStatus();
    }
  }, [isOpen, modalTab]);

  const [name, setName] = useState('');
  const [selectedCategoryLabel, setSelectedCategoryLabel] = useState(
    SELLER_CATEGORY_OPTIONS[0].label
  );
  const [productCode, setProductCode] = useState('');
  const [isFreeProduct, setIsFreeProduct] = useState(false);
  const [mrp, setMrp] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [keywords, setKeywords] = useState('');
  const [sizes, setSizes] = useState<string[]>(['M', 'L', 'XL']);
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [description, setDescription] = useState('');

  const [photos, setPhotos] = useState<GalleryPhotoInput[]>([]);
  const [colors, setColors] = useState<ColorVariantInput[]>([]);
  const [colorHex, setColorHex] = useState('#16A34A');
  const [colorNameInput, setColorNameInput] = useState('');
  const [colorPhotoDataUrl, setColorPhotoDataUrl] = useState<string | undefined>(
    undefined
  );

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [existingVideoUrl, setExistingVideoUrl] = useState<string>('');
  const [existingVideoName, setExistingVideoName] = useState<string>('');

  const [isPublishing, setIsPublishing] = useState(false);
  const [isProcessingMedia, setIsProcessingMedia] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const photoInputRef = useRef<HTMLInputElement>(null);
  const colorPhotoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && currentUser && !isCatalogSeeded) {
      void ensureStarterCatalogSeeded().catch(() => {});
    }
  }, [isOpen, currentUser, isCatalogSeeded]);

  const filteredManageProducts = useMemo(() => {
    const q = manageSearch.trim().toLowerCase();
    if (!q) return allProducts;
    return allProducts.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        (item.productCode && item.productCode.toLowerCase().includes(q))
    );
  }, [allProducts, manageSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (ord) =>
        ord.orderCode.toLowerCase().includes(q) ||
        ord.productName.toLowerCase().includes(q) ||
        ord.fullName.toLowerCase().includes(q) ||
        ord.mobile.toLowerCase().includes(q) ||
        ord.city.toLowerCase().includes(q) ||
        ord.pincode.toLowerCase().includes(q)
    );
  }, [orders, orderSearch]);

  if (!isOpen) return null;

  const mrpNum = Number(mrp) || 0;
  const effectivePrice = isFreeProduct ? 0 : Number(sellingPrice) || 0;

  let discountText = 'No Discount (MRP = Selling Price)';
  if (isFreeProduct) {
    discountText = 'FREE Product (₹0 · 100% OFF)';
  } else if (mrpNum > 0 && effectivePrice > 0 && effectivePrice < mrpNum) {
    const pct = Math.round(((mrpNum - effectivePrice) / mrpNum) * 100);
    const saved = mrpNum - effectivePrice;
    discountText = `${pct}% OFF (₹${saved.toLocaleString('en-IN')} की बचत)`;
  } else if (mrpNum > 0 && effectivePrice > mrpNum) {
    discountText = 'ध्यान दें: सेलिंग प्राइस MRP से अधिक है';
  }

  const togglePresetSize = (size: string) => {
    setSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const handleAddCustomSize = () => {
    const cleaned = customSizeInput.trim();
    if (!cleaned) return;
    if (!sizes.includes(cleaned) && sizes.length < 20) {
      setSizes((prev) => [...prev, cleaned]);
    }
    setCustomSizeInput('');
  };

  const handlePhotoFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setErrorMsg('');
    setIsProcessingMedia(true);
    try {
      const remaining = 5 - photos.length;
      const files = Array.from(fileList).slice(0, remaining);
      const compressed: GalleryPhotoInput[] = [];
      for (const file of files) {
        const dataUrl = await compressImageFile(file);
        compressed.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          isMain: false,
        });
      }
      setPhotos((prev) => {
        const combined = [...prev, ...compressed].slice(0, 5);
        if (combined.length > 0 && !combined.some((p) => p.isMain)) {
          combined[0] = { ...combined[0], isMain: true };
        }
        return combined;
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'फोटो अपलोड करने में समस्या आई।'
      );
    } finally {
      setIsProcessingMedia(false);
      e.target.value = '';
    }
  };

  const handleSetMainPhoto = (id: string) => {
    setPhotos((prev) =>
      prev.map((p) => ({
        ...p,
        isMain: p.id === id,
      }))
    );
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const filtered = prev.filter((p) => p.id !== id);
      if (filtered.length > 0 && !filtered.some((p) => p.isMain)) {
        filtered[0] = { ...filtered[0], isMain: true };
      }
      return filtered;
    });
  };

  const handleColorPhotoSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setIsProcessingMedia(true);
    try {
      const dataUrl = await compressImageFile(file);
      setColorPhotoDataUrl(dataUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'कलर फोटो अपलोड नहीं हो सकी।'
      );
    } finally {
      setIsProcessingMedia(false);
      e.target.value = '';
    }
  };

  const handleAddColorVariant = () => {
    const cleanName = colorNameInput.trim();
    if (!cleanName) {
      setErrorMsg('कृपया रंग का नाम लिखें (जैसे: Red, लाल, Sky Blue)।');
      return;
    }
    setErrorMsg('');
    setColors((prev) => {
      if (prev.length >= 15) return prev;
      const existingIdx = prev.findIndex(
        (c) => c.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = {
          name: cleanName,
          hex: colorHex,
          photoDataUrl: colorPhotoDataUrl ?? updated[existingIdx].photoDataUrl,
        };
        return updated;
      }
      return [
        ...prev,
        {
          name: cleanName,
          hex: colorHex,
          photoDataUrl: colorPhotoDataUrl,
        },
      ];
    });
    setColorNameInput('');
    setColorPhotoDataUrl(undefined);
  };

  const handleTogglePopularColor = (popular: { name: string; hex: string }) => {
    setColors((prev) => {
      const exists = prev.some(
        (c) => c.name.toLowerCase() === popular.name.toLowerCase()
      );
      if (exists) {
        return prev.filter(
          (c) => c.name.toLowerCase() !== popular.name.toLowerCase()
        );
      }
      if (prev.length >= 15) return prev;
      return [...prev, { name: popular.name, hex: popular.hex }];
    });
  };

  const handleVideoSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setIsProcessingMedia(true);
    try {
      await validateVideoFile(file);
      if (videoPreviewUrl) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
      setVideoFile(file);
      setVideoPreviewUrl(URL.createObjectURL(file));
      setExistingVideoUrl('');
      setExistingVideoName('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'वीडियो मान्य नहीं है।'
      );
    } finally {
      setIsProcessingMedia(false);
      e.target.value = '';
    }
  };

  const handleRemoveVideo = () => {
    if (videoPreviewUrl) {
      URL.revokeObjectURL(videoPreviewUrl);
    }
    setVideoFile(null);
    setVideoPreviewUrl(null);
    setExistingVideoUrl('');
    setExistingVideoName('');
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    try {
      await signInWithPopup(auth, googleProvider);
      await ensureStarterCatalogSeeded();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Google साइन-इन पूरा नहीं हो सका।'
      );
    }
  };

  const resetForm = () => {
    setEditingProductId(null);
    setName('');
    setSelectedCategoryLabel(SELLER_CATEGORY_OPTIONS[0].label);
    setProductCode('');
    setIsFreeProduct(false);
    setMrp('');
    setSellingPrice('');
    setStock('10');
    setKeywords('');
    setSizes(['M', 'L', 'XL']);
    setCustomSizeInput('');
    setDescription('');
    setPhotos([]);
    setColors([]);
    setColorNameInput('');
    setColorPhotoDataUrl(undefined);
    handleRemoveVideo();
    setErrorMsg('');
  };

  const handleStartEdit = async (product: ClothingProduct) => {
    setErrorMsg('');
    setBusyProductId(product.id);
    try {
      if (!auth.currentUser) {
        await signInWithPopup(auth, googleProvider);
      }
      if (!auth.currentUser) {
        setErrorMsg('प्रोडक्ट एडिट करने के लिए कृपया Google से साइन इन करें।');
        return;
      }
      if (!isCatalogSeeded) {
        await ensureStarterCatalogSeeded();
      }

      let galleryPhotos: GalleryPhotoInput[] = [
        { id: 'main-0', dataUrl: product.image, isMain: true },
      ];
      let colorVariants: ColorVariantInput[] = (product.colors || []).map(
        (c) => ({
          name: c.name,
          hex: c.hex,
        })
      );

      if (product.isFromDatabase) {
        const media = await fetchProductMedia(product.id).catch(() => []);
        const dbGallery = media.filter((m) => m.kind === 'gallery');
        if (dbGallery.length > 0) {
          galleryPhotos = dbGallery.map((m) => ({
            id: m.id,
            dataUrl: m.dataUrl,
            isMain: m.isMain,
          }));
          if (!galleryPhotos.some((p) => p.isMain)) {
            galleryPhotos[0].isMain = true;
          }
        }
        const dbColors = media.filter((m) => m.kind === 'color');
        if (dbColors.length > 0) {
          colorVariants = colorVariants.map((c) => {
            const match = dbColors.find(
              (m) => m.label.toLowerCase() === c.name.toLowerCase()
            );
            return match ? { ...c, photoDataUrl: match.dataUrl } : c;
          });
        }
      }

      setEditingProductId(product.id);
      setName(product.name);
      const knownOption = SELLER_CATEGORY_OPTIONS.find(
        (opt) => opt.label === product.categoryLabel
      );
      setSelectedCategoryLabel(
        knownOption ? knownOption.label : SELLER_CATEGORY_OPTIONS[0].label
      );
      setProductCode(product.productCode || '');
      setIsFreeProduct(Boolean(product.isFreeProduct || product.price === 0));
      setMrp(String(product.mrp ?? 0));
      setSellingPrice(String(product.price ?? 0));
      setStock(String(product.stock ?? 10));
      setKeywords(product.keywords || '');
      setSizes(product.sizes.length > 0 ? product.sizes : ['Free Size']);
      setDescription(product.description || '');
      setPhotos(galleryPhotos);
      setColors(colorVariants);
      setVideoFile(null);
      setVideoPreviewUrl(null);
      setExistingVideoUrl(product.videoUrl || '');
      setExistingVideoName(product.videoName || '');
      setModalTab('form');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setErrorMsg(
        raw.startsWith('{')
          ? 'प्रोडक्ट लोड करने की अनुमति नहीं मिली।'
          : raw || 'प्रोडक्ट लोड करने में समस्या आई।'
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handlePermanentDelete = async (product: ClothingProduct) => {
    setErrorMsg('');
    setBusyProductId(product.id);
    try {
      if (!auth.currentUser) {
        await signInWithPopup(auth, googleProvider);
      }
      if (!auth.currentUser) {
        setErrorMsg('प्रोडक्ट डिलीट करने के लिए कृपया Google से साइन इन करें।');
        return;
      }
      if (!isCatalogSeeded) {
        await ensureStarterCatalogSeeded();
      }
      await deletePublishedProduct(product.id);
      if (editingProductId === product.id) {
        resetForm();
      }
      setConfirmDeleteId(null);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setErrorMsg(
        raw.startsWith('{')
          ? 'इस प्रोडक्ट को डिलीट करने की अनुमति नहीं है। कृपया स्टोर के एडमिन अकाउंट से लॉगिन करें।'
          : raw || 'प्रोडक्ट डिलीट नहीं हो सका।'
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleOrderStatusChange = async (
    orderId: string,
    nextStatus: OrderStatus
  ) => {
    setErrorMsg('');
    setBusyOrderId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setErrorMsg(
        raw.startsWith('{')
          ? 'ऑर्डर स्टेटस अपडेट करने की अनुमति नहीं मिली।'
          : raw || 'ऑर्डर स्टेटस अपडेट नहीं हो सका।'
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setErrorMsg('');
    setBusyOrderId(orderId);
    try {
      await deleteOrderRecord(orderId);
      setConfirmDeleteOrderId(null);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setErrorMsg(
        raw.startsWith('{')
          ? 'ऑर्डर डिलीट करने की अनुमति नहीं मिली।'
          : raw || 'ऑर्डर डिलीट नहीं हो सका।'
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (name.trim().length < 2) {
      setErrorMsg('कृपया प्रोडक्ट का नाम लिखें।');
      return;
    }
    if (!isFreeProduct && (!mrp || !sellingPrice)) {
      setErrorMsg('कृपया MRP और Selling Price दोनों दर्ज करें।');
      return;
    }
    if (!stock || Number(stock) < 0) {
      setErrorMsg('कृपया सही Available Stock दर्ज करें।');
      return;
    }
    if (sizes.length === 0) {
      setErrorMsg('कृपया कम से कम 1 साइज चुनें।');
      return;
    }
    if (photos.length === 0) {
      setErrorMsg('कृपया कम से कम 1 प्रोडक्ट फोटो अपलोड करें।');
      return;
    }

    setIsPublishing(true);
    try {
      if (!auth.currentUser) {
        await signInWithPopup(auth, googleProvider);
      }

      if (!auth.currentUser) {
        setErrorMsg('प्रोडक्ट सेव करने के लिए कृपया Google से साइन इन करें।');
        setIsPublishing(false);
        return;
      }

      if (!isCatalogSeeded) {
        await ensureStarterCatalogSeeded();
      }

      let finalVideoUrl = existingVideoUrl;
      let finalVideoName = existingVideoName;
      if (videoFile) {
        const uploadedVideo = await uploadProductVideo(videoFile);
        finalVideoUrl = uploadedVideo.url;
        finalVideoName = uploadedVideo.fileName;
      }

      const matchedCat =
        SELLER_CATEGORY_OPTIONS.find(
          (c) => c.label === selectedCategoryLabel
        ) || SELLER_CATEGORY_OPTIONS[0];

      const cleanName = name.trim();
      const payload = {
        name: cleanName,
        category: matchedCat.storeCategory,
        categoryLabel: matchedCat.label,
        productCode: productCode.trim(),
        isFreeProduct,
        mrp: mrpNum,
        price: effectivePrice,
        stock: Number(stock) || 0,
        keywords: keywords.trim(),
        sizes,
        description:
          description.trim() ||
          `${cleanName} · ${matchedCat.label} · Avyoksh सेलर द्वारा लिस्ट किया गया।`,
        photos,
        colors,
        videoUrl: finalVideoUrl || undefined,
        videoName: finalVideoName || undefined,
      };

      if (editingProductId) {
        await updateProductInFirestore(editingProductId, payload);
        resetForm();
        onPublished(`"${cleanName}" सफलतापूर्वक अपडेट व सेव हो गया!`);
      } else {
        await publishProductToFirestore(payload);
        resetForm();
        onPublished(`"${cleanName}" सफलतापूर्वक होम पेज पर सेव व पब्लिश हो गया!`);
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      if (rawMsg.startsWith('{')) {
        setErrorMsg(
          'प्रोडक्ट सेव करने की अनुमति नहीं मिली। कृपया पुनः साइन इन करें या फिर से प्रयास करें।'
        );
      } else {
        setErrorMsg(
          rawMsg || 'प्रोडक्ट सेव करने में समस्या आई। कृपया पुनः प्रयास करें।'
        );
      }
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/55 backdrop-blur-xs p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-publish-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-2xl bg-[#FAFAF8] rounded-t-3xl md:rounded-2xl border border-black/[0.08] max-h-[94vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden w-10 h-1.5 bg-black/15 rounded-full mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-white border-b border-black/[0.08] shrink-0">
          <div>
            <h2
              id="seller-publish-title"
              className="text-base sm:text-lg font-bold text-[#141413]"
            >
              {editingProductId && modalTab === 'form'
                ? 'प्रोडक्ट एडिट करें (Edit Product)'
                : 'Avyoksh सेलर पैनल'}
            </h2>
            <p className="text-xs text-[#5C5B57]">
              प्रोडक्ट जोड़ें या सभी प्रोडक्ट को हमेशा के लिए एडिट व डिलीट करें
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#141413] hover:bg-black/[0.05]"
            aria-label="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4-Tab Switcher: Sell | All Products | Orders | App APK */}
        <div className="px-2.5 sm:px-6 pt-3 pb-2 bg-white border-b border-black/[0.08] shrink-0">
          <div className="grid grid-cols-4 gap-1 p-1 bg-[#F2F0EC] rounded-xl">
            <button
              type="button"
              onClick={() => setModalTab('form')}
              className={`min-h-[40px] px-1.5 sm:px-2 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                modalTab === 'form'
                  ? 'bg-white text-[#141413] shadow-xs'
                  : 'text-[#5C5B57] hover:text-[#141413]'
              }`}
            >
              {editingProductId ? 'एडिट' : '+ सेल'}
            </button>
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setModalTab('manage');
              }}
              className={`min-h-[40px] px-1.5 sm:px-2 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 ${
                modalTab === 'manage'
                  ? 'bg-white text-[#141413] shadow-xs'
                  : 'text-[#5C5B57] hover:text-[#141413]'
              }`}
            >
              <Package className="w-3.5 h-3.5 shrink-0 hidden sm:block" />
              <span className="tabular-nums truncate">
                सभी ({allProducts.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setModalTab('orders');
              }}
              className={`min-h-[40px] px-1.5 sm:px-2 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 ${
                modalTab === 'orders'
                  ? 'bg-white text-[#141413] shadow-xs'
                  : 'text-[#5C5B57] hover:text-[#141413]'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5 shrink-0 hidden sm:block" />
              <span className="tabular-nums truncate">
                ऑर्डर्स ({orders.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setModalTab('download');
              }}
              className={`min-h-[40px] px-1.5 sm:px-2 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 ${
                modalTab === 'download'
                  ? 'bg-white text-[#15803D] shadow-xs'
                  : 'text-[#5C5B57] hover:text-[#141413]'
              }`}
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">ऐप APK</span>
            </button>
          </div>
        </div>

        {modalTab === 'download' ? (
          /* APP APK DOWNLOAD & COPY LINK TAB */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Live / Deploy Status Card when inside AI Studio preview */}
            {typeof window !== 'undefined' &&
              window.location.hostname.startsWith('ais-dev-') &&
              shareCheckState !== 'live' && (
                <div className="bg-[#FEF3C7]/85 border border-[#B45309]/35 rounded-2xl p-4 space-y-2.5 text-[#78350F]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-[#78350F]">
                          {shareCheckState === 'checking'
                            ? 'पब्लिक ऐप लिंक चेक किया जा रहा है...'
                            : 'अभी ऐप पब्लिक (Share / Deploy) नहीं हुआ है — इसलिए 404 आ रहा है'}
                        </p>
                        <p className="text-xs mt-1 leading-relaxed">
                          <code>ais-dev-...</code> सिर्फ प्राइवेट प्रीव्यू है (Chrome में 403 देता है) और{' '}
                          <code>ais-pre-...</code> लिंक जब तक आप AI Studio से{' '}
                          <strong>Share / Deploy</strong> नहीं करते, तब तक{' '}
                          <strong>Error: Page not found (404)</strong> दिखाता है — इसी वजह से Chrome में{' '}
                          <em>&quot;This app cannot be installed&quot;</em> दिख रहा है।
                        </p>
                      </div>
                    </div>
                  </div>

                  <ol className="list-decimal pl-5 text-xs space-y-1.5 leading-relaxed">
                    <li>
                      <strong>Google Cloud Billing (AI Studio Publish):</strong> AI Studio के <strong>Publish</strong> टैब में <em>&quot;No billing setup&quot;</em> दिखने पर <strong>Set up billing</strong> पूरा करके <strong>Refresh</strong> दबाएं — तभी वहाँ Deploy/Publish बटन खुलेगा।
                    </li>
                    <li>
                      <strong>बिना Billing फ्री विकल्प (GitHub):</strong> AI Studio के ऊपर वाले बार में <strong>GitHub</strong> टैब से कोड सेव करके <strong>Vercel / Render</strong> पर बिल्कुल फ्री में लाइव कर सकते हैं (वहाँ से सभी Android मोबाइल में Chrome → <strong>Install app</strong> से डाउनलोड होगा)।
                    </li>
                    <li>
                      पब्लिश होने के बाद नीचे <strong>&quot;लिंक लाइव चेक करें&quot;</strong> दबाएं — हरा होते ही सीधे Chrome में खोलकर ऐप इंस्टॉल करें।
                    </li>
                  </ol>

                  <button
                    type="button"
                    onClick={() => void checkShareUrlStatus()}
                    disabled={shareCheckState === 'checking'}
                    className="w-full min-h-[42px] px-4 rounded-xl bg-[#141413] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#2A2A28] disabled:opacity-60 transition-colors"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${shareCheckState === 'checking' ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {shareCheckState === 'checking'
                        ? 'चेक हो रहा है...'
                        : 'पब्लिक लिंक लाइव चेक करें (Check Live)'}
                    </span>
                  </button>
                </div>
              )}

            {/* Copy App Link Card */}
            <div className="bg-white border border-black/[0.08] rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#141413] text-white flex items-center justify-center shrink-0">
                  <Copy className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-[#141413]">
                      ऐप लिंक कॉपी करें (Copy Link)
                    </h3>
                    {shareCheckState === 'live' && (
                      <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                        LIVE ✓
                      </span>
                    )}
                    {shareCheckState === 'not_deployed' && (
                      <span className="px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#991B1B] text-[10px] font-bold">
                        NOT DEPLOYED (404)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5C5B57] mt-0.5 leading-relaxed">
                    {shareCheckState === 'live'
                      ? 'यह पब्लिक लिंक लाइव है! इसे कॉपी करके Google Chrome में खोलें या फॉलोअर्स को भेजें — सभी मोबाइल में ऐप इंस्टॉल हो जाएगा।'
                      : 'AI Studio से Share / Deploy करने के बाद यही पब्लिक लिंक लाइव हो जाएगा। इसे कॉपी करके Google Chrome में खोलें।'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-[#FAFAF8] border border-black/[0.12] rounded-xl p-2">
                <input
                  type="text"
                  readOnly
                  value={getShareableAppUrl()}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="Avyoksh ऐप शेयर लिंक"
                  className="flex-1 min-w-0 bg-transparent px-2 text-xs sm:text-sm font-medium text-[#141413] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const url = getShareableAppUrl();
                    const ok = await copyTextReliable(url);
                    if (ok) {
                      setLinkCopied(true);
                      window.setTimeout(() => setLinkCopied(false), 3500);
                    }
                  }}
                  className={`min-h-[42px] px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                    linkCopied
                      ? 'bg-[#15803D] text-white'
                      : 'bg-[#141413] text-white hover:bg-[#2A2A28]'
                  }`}
                >
                  {linkCopied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>कॉपी हो गया!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const url = getShareableAppUrl();
                    if (typeof navigator !== 'undefined' && navigator.share) {
                      try {
                        await navigator.share({
                          title: 'Avyoksh — फॉलोअर्स फ्री स्टोर',
                          text: 'Avyoksh से फॉलोअर्स के लिए फ्री (₹0) कपड़े देखें:',
                          url,
                        });
                        return;
                      } catch {
                        // Ignore cancel and fall back to copy
                      }
                    }
                    const ok = await copyTextReliable(url);
                    if (ok) {
                      setLinkCopied(true);
                      window.setTimeout(() => setLinkCopied(false), 3500);
                    }
                  }}
                  className="flex-1 min-h-[42px] px-4 rounded-xl bg-[#F2F0EC] hover:bg-[#E7E4DD] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  <span>फॉलोअर्स को शेयर करें</span>
                </button>
              </div>

              {linkCopied && (
                <p className="text-xs font-semibold text-[#15803D] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    लिंक कॉपी हो गया!{shareCheckState !== 'live' ? ' (खोलने से पहले AI Studio से Share/Deploy ज़रूर करें)।' : ''}
                  </span>
                </p>
              )}
            </div>

            {/* Direct Install / APK Button */}
            <div className="bg-white border border-black/[0.08] rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#15803D]/10 text-[#15803D] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#141413]">
                    मोबाइल में Avyoksh ऐप (APK) डाउनलोड करें
                  </h3>
                  <p className="text-xs text-[#5C5B57] mt-0.5 leading-relaxed">
                    सभी Android और iPhone मोबाइल के लिए 100% इंस्टॉलेबल PWA ऐप।
                  </p>
                </div>
              </div>

              {isInstalled ? (
                <div className="p-3.5 rounded-xl bg-[#15803D]/10 border border-[#15803D]/25 text-xs sm:text-sm font-semibold text-[#166534] flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>Avyoksh ऐप आपके डिवाइस में पहले से इंस्टॉल है!</span>
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Install Avyoksh App (APK डाउनलोड करें)</span>
                </button>
              ) : (
                <div className="space-y-3">
                  {shareCheckState === 'live' ? (
                    <a
                      href={getShareableAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span>Chrome में खोलें व Android ऐप डाउनलोड करें</span>
                    </a>
                  ) : (
                    <div className="p-3 rounded-xl bg-[#F2F0EC] text-xs text-[#5C5B57] font-medium">
                      पब्लिक लिंक लाइव होते ही यहाँ <strong>Chrome में खोलें व डाउनलोड करें</strong> बटन चालू हो जाएगा।
                    </div>
                  )}

                  <div className="p-3.5 rounded-xl bg-[#FAFAF8] border border-black/[0.08] text-xs text-[#141413] space-y-2.5">
                    <p className="font-bold text-xs sm:text-sm flex items-center gap-1.5">
                      <MoreVertical className="w-4 h-4 text-[#15803D] shrink-0" />
                      <span>Google Chrome से ऐप डाउनलोड करने का आसान तरीका:</span>
                    </p>
                    <ol className="list-decimal pl-5 space-y-1.5 text-[#5C5B57] leading-relaxed">
                      <li>
                        AI Studio से <strong className="text-[#141413]">Share / Deploy</strong> करके पब्लिक लिंक लाइव करें।
                      </li>
                      <li>
                        ऊपर <strong className="text-[#141413]">Copy Link</strong> बटन से पब्लिक लिंक कॉपी करें और <strong className="text-[#141413]">Google Chrome</strong> में खोलें।
                      </li>
                      <li>
                        Chrome में ऊपर दाईं तरफ <strong className="text-[#141413]">तीन डॉट (⋮)</strong> पर क्लिक करें।
                      </li>
                      <li>
                        <strong className="text-[#141413]">Install app</strong> (Avyoksh आइकन के साथ) पर क्लिक करें — कुछ ही सेकंड में ऐप आपके Android मोबाइल में डाउनलोड व इंस्टॉल हो जाएगा।
                      </li>
                    </ol>
                    {isIOS && (
                      <p className="pt-1 border-t border-black/[0.06] text-[#141413] font-medium">
                        iPhone (Safari): नीचे Share बटन दबाएं → Add to Home Screen चुनें।
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : modalTab === 'orders' ? (
          /* CUSTOMER COD ORDERS & DELIVERY ADDRESSES TAB */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Seller Auth Bar */}
            <div className="bg-white border border-black/[0.08] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              {currentUser ? (
                <>
                  <div className="min-w-0">
                    <p className="text-xs text-[#5C5B57]">सेलर लॉगिन सक्रिय</p>
                    <p className="text-sm font-semibold text-[#141413] truncate">
                      {currentUser.displayName || currentUser.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => signOut(auth)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-black/[0.12] text-xs font-semibold text-[#141413] inline-flex items-center gap-1.5 hover:bg-[#F2F0EC]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>साइन आउट</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#141413]">
                      ग्राहक ऑर्डर और ड्रेस एड्रेस देखने के लिए साइन इन करें
                    </p>
                    <p className="text-xs text-[#5C5B57]">
                      लॉगिन के बाद सभी COD ऑर्डर, मोबाइल नंबर और पूरा एड्रेस यहाँ दिखेगा
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#141413] text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#2A2A28] whitespace-nowrap shrink-0"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Google साइन इन</span>
                  </button>
                </>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#991B1B]/10 border border-[#991B1B]/20 text-sm text-[#991B1B] font-medium"
              >
                {errorMsg}
              </div>
            )}

            {!currentUser ? (
              <div className="py-12 px-4 text-center bg-white border border-black/[0.08] rounded-2xl">
                <ClipboardList className="w-9 h-9 text-[#5C5B57] mx-auto mb-2.5" />
                <p className="text-sm font-semibold text-[#141413]">
                  ऑर्डर देखने के लिए सेलर अकाउंट से लॉगिन करें
                </p>
                <p className="text-xs text-[#5C5B57] mt-1">
                  ग्राहकों की निजी जानकारी और डिलीवरी एड्रेस सुरक्षित रखने के लिए लॉगिन आवश्यक है।
                </p>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#5C5B57] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="ऑर्डर कोड, ग्राहक का नाम, नंबर, शहर या ड्रेस खोजें..."
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-black/[0.12] text-sm focus:outline-2 focus:outline-[#141413]"
                  />
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="py-12 px-4 text-center bg-white border border-black/[0.08] rounded-2xl">
                    <ClipboardList className="w-9 h-9 text-[#5C5B57] mx-auto mb-2.5" />
                    <p className="text-sm font-semibold text-[#141413]">
                      अभी कोई ग्राहक ऑर्डर नहीं आया है
                    </p>
                    <p className="text-xs text-[#5C5B57] mt-1">
                      जैसे ही कोई ग्राहक Buy पर क्लिक करके PLACE COD ORDER करेगा, उसका ड्रेस और पूरा एड्रेस यहाँ सेव हो जाएगा।
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {filteredOrders.map((order) => {
                      const statusMeta =
                        ORDER_STATUS_META[order.status] ||
                        ORDER_STATUS_META.pending;
                      const isBusy = busyOrderId === order.id;
                      const isTerminal =
                        order.status === 'delivered' ||
                        order.status === 'cancelled';
                      const isConfirmingDelete =
                        confirmDeleteOrderId === order.id;

                      return (
                        <div
                          key={order.id}
                          className="bg-white border border-black/[0.08] rounded-2xl p-4 space-y-3.5"
                        >
                          {/* Top Row: Order ID, Time & Status */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-black/[0.06]">
                            <div>
                              <span className="text-xs font-bold tracking-wide text-[#141413] tabular-nums">
                                {order.orderCode}
                              </span>
                              <span className="mx-1.5 text-[#5C5B57]">·</span>
                              <span className="text-[11px] text-[#5C5B57] tabular-nums">
                                {new Date(order.createdAtMs).toLocaleString(
                                  'hi-IN',
                                  {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  }
                                )}
                              </span>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${statusMeta.bgClass} ${statusMeta.textClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          </div>

                          {/* Ordered Dress Summary */}
                          <div className="flex items-start gap-3">
                            <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F2F0EC] border border-black/[0.06] shrink-0">
                              <ResilientImage
                                src={order.productImage}
                                alt={order.productName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="text-sm font-bold text-[#141413] line-clamp-1">
                                {order.productName}
                              </h3>
                              <p className="text-xs text-[#5C5B57] mt-0.5">
                                Size:{' '}
                                <span className="font-semibold text-[#141413]">
                                  {order.selectedSize}
                                </span>
                                {order.selectedColor
                                  ? ` · Color: ${order.selectedColor}`
                                  : ''}
                                {' · '}Qty:{' '}
                                <span className="font-semibold text-[#141413] tabular-nums">
                                  {order.quantity}
                                </span>
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-bold text-[#141413] tabular-nums">
                                  कुल राशि:{' '}
                                  {order.totalAmount === 0
                                    ? 'FREE (₹0)'
                                    : formatINR(order.totalAmount)}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[#15803D] font-semibold">
                                  <Banknote className="w-3.5 h-3.5" />
                                  Cash on Delivery (COD)
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Customer Contact & Complete Address */}
                          <div className="bg-[#FAFAF8] border border-black/[0.06] rounded-xl p-3 space-y-2 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 font-bold text-[#141413]">
                                <UserIcon className="w-3.5 h-3.5 text-[#5C5B57]" />
                                <span>{order.fullName}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                                <a
                                  href={`tel:${order.mobile}`}
                                  className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  <span>{order.mobile}</span>
                                </a>
                                <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>WA: {order.whatsapp}</span>
                                </span>
                              </div>
                            </div>

                            <div className="flex items-start gap-1.5 text-[#141413] leading-relaxed">
                              <MapPin className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" />
                              <p>
                                {order.houseNo}, {order.roadArea}
                                {order.landmark ? `, (${order.landmark})` : ''},{' '}
                                {order.city}, {order.district}, {order.state} -{' '}
                                <span className="font-bold tabular-nums">
                                  {order.pincode}
                                </span>
                              </p>
                            </div>
                          </div>

                          {/* Status Actions & Delete */}
                          {isConfirmingDelete ? (
                            <div className="pt-2 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#991B1B]">
                                क्या यह ऑर्डर रिकॉर्ड हटाएं?
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteOrderId(null)}
                                  className="min-h-[36px] px-3 rounded-lg border border-black/[0.12] text-xs font-semibold text-[#141413]"
                                >
                                  रद्द करें
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDeleteOrder(order.id)}
                                  className="min-h-[36px] px-3 rounded-lg bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1"
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-3.5 h-3.5" />
                                  )}
                                  <span>हाँ, डिलीट करें</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="pt-2 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {!isTerminal && (
                                  <>
                                    {order.status === 'pending' && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          handleOrderStatusChange(
                                            order.id,
                                            'confirmed'
                                          )
                                        }
                                        className="min-h-[34px] px-2.5 rounded-lg bg-[#DBEAFE] text-[#1D4ED8] text-[11px] font-semibold hover:opacity-90"
                                      >
                                        कन्फर्म
                                      </button>
                                    )}
                                    {(order.status === 'pending' ||
                                      order.status === 'confirmed') && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          handleOrderStatusChange(
                                            order.id,
                                            'shipped'
                                          )
                                        }
                                        className="min-h-[34px] px-2.5 rounded-lg bg-[#EDE9FE] text-[#7C3AED] text-[11px] font-semibold hover:opacity-90"
                                      >
                                        शिप्ड
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        handleOrderStatusChange(
                                          order.id,
                                          'delivered'
                                        )
                                      }
                                      className="min-h-[34px] px-2.5 rounded-lg bg-[#DCFCE7] text-[#15803D] text-[11px] font-semibold hover:opacity-90"
                                    >
                                      डिलीवर्ड
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        handleOrderStatusChange(
                                          order.id,
                                          'cancelled'
                                        )
                                      }
                                      className="min-h-[34px] px-2.5 rounded-lg bg-[#FEE2E2] text-[#991B1B] text-[11px] font-semibold hover:opacity-90"
                                    >
                                      रद्द करें
                                    </button>
                                  </>
                                )}
                              </div>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setConfirmDeleteOrderId(order.id)
                                }
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#991B1B]/10 text-[#991B1B] text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#991B1B]/15"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>ऑर्डर हटाएं</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        ) : modalTab === 'manage' ? (
          /* ALL PRODUCTS MANAGEMENT TAB (Edit & Permanent Delete) */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {/* Seller Auth Bar */}
            <div className="bg-white border border-black/[0.08] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              {currentUser ? (
                <>
                  <div className="min-w-0">
                    <p className="text-xs text-[#5C5B57]">सेलर लॉगिन सक्रिय</p>
                    <p className="text-sm font-semibold text-[#141413] truncate">
                      {currentUser.displayName || currentUser.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => signOut(auth)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-black/[0.12] text-xs font-semibold text-[#141413] inline-flex items-center gap-1.5 hover:bg-[#F2F0EC]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>साइन आउट</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#141413]">
                      एडिट / डिलीट के लिए Google से साइन इन करें
                    </p>
                    <p className="text-xs text-[#5C5B57]">
                      लॉगिन के बाद किसी भी प्रोडक्ट को हमेशा के लिए बदल या हटा सकते हैं
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#141413] text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#2A2A28] whitespace-nowrap shrink-0"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Google साइन इन</span>
                  </button>
                </>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#991B1B]/10 border border-[#991B1B]/20 text-sm text-[#991B1B] font-medium"
              >
                {errorMsg}
              </div>
            )}

            {/* Search within all products */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#5C5B57] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={manageSearch}
                onChange={(e) => setManageSearch(e.target.value)}
                placeholder="प्रोडक्ट का नाम, कैटेगरी या कोड खोजें..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-black/[0.12] text-sm focus:outline-2 focus:outline-[#141413]"
              />
            </div>

            {filteredManageProducts.length === 0 ? (
              <div className="py-12 text-center bg-white border border-black/[0.08] rounded-2xl">
                <p className="text-sm font-semibold text-[#141413]">
                  कोई प्रोडक्ट नहीं मिला
                </p>
                <p className="text-xs text-[#5C5B57] mt-1">
                  नया प्रोडक्ट जोड़ने के लिए पहले टैब पर जाएं।
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredManageProducts.map((product) => {
                  const isBusy = busyProductId === product.id;
                  const isConfirmingDelete = confirmDeleteId === product.id;
                  const isFree = product.isFreeProduct || product.price === 0;

                  return (
                    <div
                      key={product.id}
                      className="bg-white border border-black/[0.08] rounded-2xl p-3.5 space-y-3"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-[#F2F0EC] border border-black/[0.06] shrink-0">
                          <ResilientImage
                            src={product.image}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="text-xs text-[#5C5B57] truncate">
                            {product.categoryLabel} · स्टॉक:{' '}
                            <span className="tabular-nums font-medium">
                              {product.stock ?? 10}
                            </span>
                            {product.productCode
                              ? ` · कोड: ${product.productCode}`
                              : ''}
                          </div>
                          <h3 className="text-sm sm:text-base font-semibold text-[#141413] line-clamp-1 mt-0.5">
                            {product.name}
                          </h3>
                          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                            <span
                              className={`text-sm font-bold ${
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
                          </div>
                        </div>
                      </div>

                      {isConfirmingDelete ? (
                        <div className="pt-2.5 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-2 bg-[#991B1B]/[0.04] -mx-3.5 -mb-3.5 px-3.5 py-3 rounded-b-2xl">
                          <span className="text-xs font-semibold text-[#991B1B]">
                            क्या यह प्रोडक्ट हमेशा के लिए डिलीट करें?
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[38px] px-3 rounded-lg bg-white border border-black/[0.12] text-xs font-semibold text-[#141413]"
                            >
                              रद्द करें
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handlePermanentDelete(product)}
                              className="min-h-[38px] px-3.5 rounded-lg bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                              <span>हाँ, परमानेंट डिलीट करें</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStartEdit(product)}
                            className="min-h-[40px] px-4 rounded-xl bg-[#F2F0EC] hover:bg-[#E7E4DD] text-[#141413] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Pencil className="w-3.5 h-3.5" />
                            )}
                            <span>एडिट करें</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(product.id)}
                            className="min-h-[40px] px-4 rounded-xl bg-[#991B1B]/10 hover:bg-[#991B1B]/15 text-[#991B1B] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>डिलीट करें</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* ADD / EDIT PRODUCT FORM TAB */
          <>
            <form
              id="seller-publish-form"
              onSubmit={handlePublish}
              className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5"
            >
              {/* Seller Auth Bar */}
              <div className="bg-white border border-black/[0.08] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                {currentUser ? (
                  <>
                    <div className="min-w-0">
                      <p className="text-xs text-[#5C5B57]">सेलर लॉगिन सक्रिय</p>
                      <p className="text-sm font-semibold text-[#141413] truncate">
                        {currentUser.displayName || currentUser.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => signOut(auth)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-black/[0.12] text-xs font-semibold text-[#141413] inline-flex items-center gap-1.5 hover:bg-[#F2F0EC]"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>साइन आउट</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#141413]">
                        सेलर अकाउंट से साइन इन करें
                      </p>
                      <p className="text-xs text-[#5C5B57]">
                        प्रोडक्ट को डेटाबेस में हमेशा के लिए सेव करने के लिए Google लॉगिन आवश्यक है
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#141413] text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#2A2A28] whitespace-nowrap shrink-0"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Google साइन इन</span>
                    </button>
                  </>
                )}
              </div>

              {editingProductId && (
                <div className="p-3 rounded-xl bg-[#B45309]/10 border border-[#B45309]/25 flex items-center justify-between gap-3">
                  <span className="text-xs sm:text-sm font-semibold text-[#92400E]">
                    आप अभी मौजूद प्रोडक्ट को एडिट कर रहे हैं
                  </span>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="min-h-[36px] px-3 rounded-lg bg-white border border-black/[0.12] text-xs font-semibold text-[#141413] shrink-0"
                  >
                    एडिट रद्द करें
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#991B1B]/10 border border-[#991B1B]/20 text-sm text-[#991B1B] font-medium"
                >
                  {errorMsg}
                </div>
              )}

              {/* Product Name */}
              <div>
                <label className="block text-sm font-semibold text-[#141413] mb-1.5">
                  Product Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. Cotton Anarkali Kurti"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                  required
                />
              </div>

              {/* Category & Product Code */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#141413] mb-1.5">
                    Category *
                  </label>
                  <select
                    value={selectedCategoryLabel}
                    onChange={(e) => setSelectedCategoryLabel(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                  >
                    {SELLER_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.label} value={opt.label}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#141413] mb-1.5">
                    Product Code
                  </label>
                  <input
                    type="text"
                    value={productCode}
                    onChange={(e) => setProductCode(e.target.value)}
                    maxLength={60}
                    placeholder="e.g. SMM-KRT-101"
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                  />
                </div>
              </div>

              {/* Free Product Toggle */}
              <div className="bg-white border border-black/[0.08] rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#141413]">
                    Free Product (मुफ्त प्रोडक्ट - ₹0)
                  </p>
                  <p className="text-xs text-[#5C5B57] mt-0.5">
                    इसे ऑन करने पर यह प्रोडक्ट Home, Categories और हर जगह FREE दिखेगा।
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isFreeProduct}
                  aria-label="Free Product toggle"
                  onClick={() => setIsFreeProduct((prev) => !prev)}
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                    isFreeProduct ? 'bg-[#15803D]' : 'bg-black/20'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 bg-white rounded-full shadow-xs transition-transform ${
                      isFreeProduct ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* MRP & Selling Price */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-[#141413] mb-1.5">
                      MRP / Original Price (₹) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000000}
                      value={mrp}
                      onChange={(e) => setMrp(e.target.value)}
                      placeholder="e.g. 599"
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm tabular-nums focus:outline-2 focus:outline-[#15803D]"
                      required={!isFreeProduct}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#141413] mb-1.5">
                      Selling Price (₹) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000000}
                      disabled={isFreeProduct}
                      value={isFreeProduct ? '0' : sellingPrice}
                      onChange={(e) => setSellingPrice(e.target.value)}
                      placeholder="e.g. 399"
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm tabular-nums disabled:bg-[#F2F0EC] disabled:text-[#5C5B57] focus:outline-2 focus:outline-[#15803D]"
                      required={!isFreeProduct}
                    />
                  </div>
                </div>

                <div className="bg-white border border-black/[0.08] rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
                  <span className="font-semibold text-[#141413]">
                    Calculated Discount:
                  </span>
                  <span className="font-medium text-[#5C5B57] tabular-nums">
                    {discountText}
                  </span>
                </div>
              </div>

              {/* Available Stock */}
              <div>
                <label className="block text-sm font-semibold text-[#141413] mb-1.5">
                  Available Stock *
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm tabular-nums focus:outline-2 focus:outline-[#15803D]"
                  required
                />
              </div>

              {/* Search Keywords / Tags */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-semibold text-[#141413]">
                    Search Keywords / Tags (Optional)
                  </label>
                  <span className="text-xs text-[#5C5B57] tabular-nums">
                    {keywords.length}/500
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={500}
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="e.g. saree, sari, saari, ladies saree, women saree, साड़ी"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                />
                <p className="mt-1 text-xs text-[#5C5B57]">
                  Add words customers may use to find this product. Maximum 500 characters.
                </p>
              </div>

              {/* Available Sizes */}
              <div className="space-y-3">
                <label className="block text-sm font-semibold text-[#141413]">
                  Available Sizes (तैयार बटन चुनें या खुद नंबर/इंग्लिश साइज लिखें)
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_SIZES.map((sz) => {
                    const selected = sizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => togglePresetSize(sz)}
                        className={`min-h-[40px] min-w-[44px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                          selected
                            ? 'bg-[#15803D] text-white border-[#15803D]'
                            : 'bg-white text-[#141413] border-black/[0.14] hover:border-[#141413]'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customSizeInput}
                    onChange={(e) => setCustomSizeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomSize();
                      }
                    }}
                    maxLength={24}
                    placeholder="खुद साइज लिखें (जैसे: 38, 40, 3XL, 4XL)"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomSize}
                    className="min-h-[44px] px-4 rounded-xl bg-[#15803D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#166534] whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Size</span>
                  </button>
                </div>

                {sizes.length > 0 && (
                  <div className="bg-[#15803D]/[0.06] border border-[#15803D]/20 rounded-xl p-3">
                    <p className="text-xs font-semibold text-[#166534] mb-2">
                      ग्राहक को दिखने वाले साइज ({sizes.length}):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {sizes.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => togglePresetSize(sz)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-white border border-[#15803D]/30 text-xs font-semibold text-[#166534] inline-flex items-center gap-1.5 hover:bg-[#991B1B]/10 hover:text-[#991B1B] hover:border-[#991B1B]/30"
                          title="हटाने के लिए क्लिक करें"
                        >
                          <span>{sz}</span>
                          <X className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-semibold text-[#141413] mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe material, fit, color, wash instructions..."
                  className="w-full p-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                />
              </div>

              {/* Product Photos (0/5) * */}
              <div className="bg-white border border-black/[0.08] rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#141413]">
                      Product Photos ({photos.length}/5) *
                    </h3>
                    <p className="text-xs text-[#5C5B57]">
                      Select photos from gallery. Choose 1 as Main photo.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={photos.length >= 5 || isProcessingMedia}
                    onClick={() => photoInputRef.current?.click()}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#15803D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#166534] disabled:opacity-50 whitespace-nowrap"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Upload Product Photos</span>
                  </button>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoFilesSelected}
                    className="hidden"
                  />
                </div>

                {photos.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="w-full py-8 px-4 rounded-xl border-2 border-dashed border-black/[0.15] hover:border-[#15803D] flex flex-col items-center justify-center text-center transition-colors"
                  >
                    <Upload className="w-6 h-6 text-[#15803D] mb-2" />
                    <span className="text-sm font-semibold text-[#141413]">
                      No photos uploaded yet
                    </span>
                    <span className="text-xs text-[#5C5B57] mt-1">
                      Tap "Upload Product Photos" or click here to choose from gallery
                    </span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {photos.map((photo, index) => (
                      <div
                        key={photo.id}
                        className={`relative rounded-xl overflow-hidden border bg-[#F2F0EC] ${
                          photo.isMain
                            ? 'border-2 border-[#15803D]'
                            : 'border-black/[0.1]'
                        }`}
                      >
                        <img
                          src={photo.dataUrl}
                          alt={`प्रोडक्ट फोटो ${index + 1}`}
                          className="w-full aspect-[4/3] object-cover"
                        />
                        <div className="p-2 bg-white flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => handleSetMainPhoto(photo.id)}
                            className={`min-h-[32px] px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 ${
                              photo.isMain
                                ? 'bg-[#15803D] text-white'
                                : 'bg-[#F2F0EC] text-[#141413]'
                            }`}
                          >
                            <Star className="w-3 h-3" />
                            <span>{photo.isMain ? 'Main' : 'Set Main'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(photo.id)}
                            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#991B1B] hover:bg-[#991B1B]/10"
                            aria-label="फोटो हटाएं"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Available Colors & Variants */}
              <div className="bg-white border border-black/[0.08] rounded-2xl p-4 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-[#141413]">
                    Available Colors & Variants (रंग विकल्प)
                  </h3>
                  <p className="text-xs text-[#5C5B57]">
                    Add colors with swatches and specific photos for customer selection.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-[#15803D]/25 bg-[#15803D]/[0.03] space-y-3">
                  <p className="text-xs font-semibold text-[#141413]">
                    रंग का नाम लिखें और इमेज अपलोड करें (Add Color Name & Photo):
                  </p>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="color"
                      value={colorHex}
                      onChange={(e) => setColorHex(e.target.value)}
                      aria-label="रंग चुनें"
                      className="w-11 h-11 rounded-xl border border-black/[0.14] cursor-pointer bg-white p-1 shrink-0"
                    />
                    <input
                      type="text"
                      value={colorNameInput}
                      onChange={(e) => setColorNameInput(e.target.value)}
                      maxLength={40}
                      placeholder="रंग का नाम लिखें (जैसे: Red, लाल, Sky Blue)"
                      className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => colorPhotoInputRef.current?.click()}
                      className="min-h-[42px] px-3.5 rounded-xl border border-black/[0.14] bg-white text-xs font-semibold text-[#141413] inline-flex items-center gap-2 hover:bg-[#F2F0EC]"
                    >
                      <Camera className="w-4 h-4" />
                      <span>
                        {colorPhotoDataUrl
                          ? 'कलर इमेज चुनी गई'
                          : 'कलर इमेज अपलोड करें'}
                      </span>
                    </button>
                    <input
                      ref={colorPhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleColorPhotoSelected}
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={handleAddColorVariant}
                      className="min-h-[42px] px-4 rounded-xl bg-[#15803D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#166534]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>जोड़ें (Add)</span>
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#5C5B57] mb-2">
                    Quick Add Popular Colors:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {POPULAR_COLORS.map((pop) => {
                      const active = colors.some(
                        (c) => c.name.toLowerCase() === pop.name.toLowerCase()
                      );
                      return (
                        <button
                          key={pop.name}
                          type="button"
                          onClick={() => handleTogglePopularColor(pop)}
                          className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border inline-flex items-center gap-2 transition-colors ${
                            active
                              ? 'bg-[#141413] text-white border-[#141413]'
                              : 'bg-white text-[#141413] border-black/[0.12] hover:border-[#141413]'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                            style={{ backgroundColor: pop.hex }}
                          />
                          <span>{pop.name}</span>
                          {active && <Check className="w-3 h-3" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {colors.length === 0 ? (
                  <div className="py-4 px-3 rounded-xl border border-dashed border-black/[0.12] text-center">
                    <p className="text-xs font-semibold text-[#141413]">
                      No color variants added yet
                    </p>
                    <p className="text-[11px] text-[#5C5B57] mt-0.5">
                      ऊपर रंग का नाम लिखें व फोटो अपलोड करें, या लोकप्रिय रंग चुनें।
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {colors.map((c) => (
                      <div
                        key={c.name}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#FAFAF8] border border-black/[0.08]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-5 h-5 rounded-full border border-black/20 shrink-0"
                            style={{ backgroundColor: c.hex }}
                          />
                          {c.photoDataUrl && (
                            <img
                              src={c.photoDataUrl}
                              alt={c.name}
                              className="w-9 h-9 rounded-lg object-cover border border-black/10 shrink-0"
                            />
                          )}
                          <span className="text-xs sm:text-sm font-semibold text-[#141413] truncate">
                            {c.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setColors((prev) =>
                              prev.filter((item) => item.name !== c.name)
                            )
                          }
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#5C5B57] hover:text-[#991B1B]"
                          aria-label={`${c.name} हटाएं`}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Video (Optional) */}
              <div className="bg-white border border-black/[0.08] rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#141413]">
                      Product Video (Optional)
                    </h3>
                    <p className="text-xs text-[#5C5B57]">
                      MP4, WebM, or MOV up to 100MB (max 60 seconds duration).
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isProcessingMedia}
                    onClick={() => videoInputRef.current?.click()}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#15803D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#166534] whitespace-nowrap"
                  >
                    <Video className="w-4 h-4" />
                    <span>Upload Video</span>
                  </button>
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={handleVideoSelected}
                    className="hidden"
                  />
                </div>

                {!videoPreviewUrl && !existingVideoUrl ? (
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="w-full py-6 px-4 rounded-xl border-2 border-dashed border-black/[0.15] hover:border-[#15803D] flex flex-col items-center justify-center text-center transition-colors"
                  >
                    <Video className="w-6 h-6 text-[#15803D] mb-1.5" />
                    <span className="text-sm font-semibold text-[#141413]">
                      No video uploaded yet
                    </span>
                    <span className="text-xs text-[#5C5B57] mt-1">
                      Tap "Upload Video" or click here to add a video (MP4/WebM/MOV, max 100MB, ≤60s)
                    </span>
                  </button>
                ) : (
                  <div className="rounded-xl overflow-hidden border border-black/[0.1] bg-black">
                    <video
                      src={videoPreviewUrl || existingVideoUrl}
                      controls
                      className="w-full max-h-56 object-contain"
                    />
                    <div className="px-3 py-2 bg-white flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#141413] truncate">
                        {videoFile?.name || existingVideoName || 'Product Video'}
                      </span>
                      <button
                        type="button"
                        onClick={handleRemoveVideo}
                        className="min-h-[34px] px-2.5 rounded-lg text-[#991B1B] font-semibold hover:bg-[#991B1B]/10"
                      >
                        वीडियो हटाएं
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </form>

            {/* Sticky Bottom Publish / Save Changes Button */}
            <div className="p-4 bg-white border-t border-black/[0.08] shrink-0">
              <button
                type="submit"
                form="seller-publish-form"
                disabled={isPublishing || isProcessingMedia}
                className="w-full min-h-[50px] px-6 py-3 rounded-xl bg-[#15803D] text-white font-bold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 hover:bg-[#166534] disabled:opacity-60 transition-colors"
              >
                {isPublishing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>सेव हो रहा है...</span>
                  </>
                ) : (
                  <span>
                    {editingProductId
                      ? 'SAVE CHANGES (अपडेट सेव करें)'
                      : 'PUBLISH PRODUCT'}
                  </span>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
