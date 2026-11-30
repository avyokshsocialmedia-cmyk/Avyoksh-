import { useState, useEffect } from 'react';
import {
  X,
  User,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  Banknote,
  Plus,
  Minus,
  Loader2,
} from 'lucide-react';
import { ClothingProduct, formatINR } from '../data/products';
import { placeCodOrder } from '../lib/orderService';
import { ResilientImage } from './ResilientImage';

export interface BuyCheckoutTarget {
  product: ClothingProduct;
  size: string;
  color?: string;
}

interface BuyOrderSheetProps {
  target: BuyCheckoutTarget | null;
  onClose: () => void;
}

export function BuyOrderSheet({ target, onClose }: BuyOrderSheetProps) {
  const [quantity, setQuantity] = useState(1);
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [houseNo, setHouseNo] = useState('');
  const [roadArea, setRoadArea] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderCode: string;
    total: number;
    customerName: string;
    fullAddress: string;
  } | null>(null);

  useEffect(() => {
    if (target) {
      setQuantity(1);
      setErrorMsg('');
      setConfirmedOrder(null);
    }
  }, [target]);

  if (!target) return null;

  const { product, size, color } = target;
  const isFree = product.isFreeProduct || product.price === 0;
  const unitPrice = isFree ? 0 : product.price;
  const productSubtotal = unitPrice * quantity;
  const deliveryCharge = 0;
  const totalAmount = productSubtotal + deliveryCharge;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanMobile = mobile.replace(/\D/g, '');
    const cleanWhatsapp = whatsapp.replace(/\D/g, '');
    const cleanPin = pincode.replace(/\D/g, '');

    if (fullName.trim().length < 2) {
      setErrorMsg('कृपया अपना पूरा नाम दर्ज करें।');
      return;
    }
    if (cleanMobile.length < 10) {
      setErrorMsg('कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (cleanWhatsapp.length < 10) {
      setErrorMsg('कृपया 10 अंकों का सही WhatsApp नंबर दर्ज करें।');
      return;
    }
    if (!houseNo.trim() || roadArea.trim().length < 2) {
      setErrorMsg('कृपया मकान नंबर और रोड/कॉलोनी का पता दर्ज करें।');
      return;
    }
    if (city.trim().length < 2 || district.trim().length < 2 || stateName.trim().length < 2) {
      setErrorMsg('कृपया शहर/गांव, जिला और राज्य दर्ज करें।');
      return;
    }
    if (cleanPin.length !== 6) {
      setErrorMsg('कृपया 6 अंकों का सही PIN Code दर्ज करें।');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await placeCodOrder({
        productId: product.id,
        sellerId: product.sellerId || 'avyoksh-store',
        productName: product.name,
        productImage: product.image,
        selectedSize: size || product.sizes[0] || 'Free Size',
        selectedColor: color,
        quantity,
        unitPrice,
        deliveryCharge,
        totalAmount,
        fullName: fullName.trim(),
        mobile: cleanMobile,
        whatsapp: cleanWhatsapp,
        houseNo: houseNo.trim(),
        roadArea: roadArea.trim(),
        landmark: landmark.trim(),
        city: city.trim(),
        district: district.trim(),
        state: stateName.trim(),
        pincode: cleanPin,
      });

      const fullAddress = [
        houseNo.trim(),
        roadArea.trim(),
        landmark.trim(),
        city.trim(),
        district.trim(),
        `${stateName.trim()} - ${cleanPin}`,
      ]
        .filter(Boolean)
        .join(', ');

      setConfirmedOrder({
        orderCode: res.orderCode,
        total: totalAmount,
        customerName: fullName.trim(),
        fullAddress,
      });
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setErrorMsg(
        raw.startsWith('{')
          ? 'ऑर्डर सेव करने में समस्या आई। कृपया सभी जानकारी जांचकर पुनः प्रयास करें।'
          : raw || 'ऑर्डर सेव करने में समस्या आई।'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/55 backdrop-blur-xs p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-sheet-title"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-xl bg-[#FAFAF8] rounded-t-3xl md:rounded-2xl border border-black/[0.08] max-h-[94vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden w-10 h-1.5 bg-black/15 rounded-full mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-white border-b border-black/[0.08] shrink-0">
          <div>
            <h2
              id="checkout-sheet-title"
              className="text-base sm:text-lg font-bold text-[#141413]"
            >
              {confirmedOrder ? 'ऑर्डर कन्फर्म हुआ' : 'ऑर्डर बुक करें (Cash on Delivery)'}
            </h2>
            <p className="text-xs text-[#5C5B57]">
              {product.name} · साइज: {size}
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

        {confirmedOrder ? (
          <div className="p-6 text-center flex flex-col items-center overflow-y-auto">
            <div className="w-16 h-16 rounded-2xl bg-[#15803D]/10 text-[#15803D] flex items-center justify-center mb-4">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h3 className="text-xl font-bold text-[#141413]">
              ऑर्डर #{confirmedOrder.orderCode} सेव हो गया!
            </h3>
            <p className="mt-2 text-sm text-[#5C5B57] max-w-sm leading-relaxed">
              धन्यवाद, {confirmedOrder.customerName}। आपका ऑर्डर और डिलीवरी पता Avyoksh सेलर के पास भेज दिया गया है।
            </p>
            <div className="mt-5 w-full bg-white border border-black/[0.08] rounded-2xl p-4 text-left text-sm space-y-2.5 tabular-nums">
              <div className="flex justify-between gap-4">
                <span className="text-[#5C5B57]">प्रोडक्ट</span>
                <span className="font-semibold text-[#141413] text-right">
                  {product.name} ({size}) × {quantity}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5C5B57]">भुगतान</span>
                <span className="font-semibold text-[#15803D]">
                  Cash on Delivery (COD)
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5C5B57]">कुल राशि</span>
                <span className="font-bold text-[#141413]">
                  {formatINR(confirmedOrder.total)}
                </span>
              </div>
              <div className="pt-2 border-t border-black/[0.06]">
                <span className="block text-xs text-[#5C5B57]">डिलीवरी पता:</span>
                <span className="text-xs sm:text-sm text-[#141413] leading-relaxed">
                  {confirmedOrder.fullAddress}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#141413] text-white text-sm font-semibold hover:bg-[#2A2A28]"
            >
              होम पेज पर लौटें
            </button>
          </div>
        ) : (
          <>
            <form
              id="cod-order-form"
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
            >
              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#991B1B]/10 border border-[#991B1B]/20 text-sm text-[#991B1B] font-medium"
                >
                  {errorMsg}
                </div>
              )}

              {/* 1. CUSTOMER INFORMATION */}
              <div className="bg-white border border-black/[0.08] rounded-2xl p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center gap-2 text-[#166534] font-bold text-sm tracking-wide">
                  <User className="w-4 h-4 shrink-0" />
                  <span>1. CUSTOMER INFORMATION</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    maxLength={100}
                    placeholder="Enter your full name"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={15}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm tabular-nums focus:outline-2 focus:outline-[#15803D]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                      WhatsApp Number *
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={15}
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="For order updates"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm tabular-nums focus:outline-2 focus:outline-[#15803D]"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* 2. COMPLETE DELIVERY ADDRESS */}
              <div className="bg-white border border-black/[0.08] rounded-2xl p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center gap-2 text-[#166534] font-bold text-sm tracking-wide">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>2. COMPLETE DELIVERY ADDRESS</span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                    House No / Building Name *
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={houseNo}
                    onChange={(e) => setHouseNo(e.target.value)}
                    placeholder="e.g. House No 42B, Laxmi Nivas"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                    Road Name / Area / Colony *
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={roadArea}
                    onChange={(e) => setRoadArea(e.target.value)}
                    placeholder="e.g. Station Road, Gandhi Nagar"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                    Landmark (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="e.g. Near Shiv Temple / Opp State Bank ATM"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                      Village / Town / City *
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Lakhimpur / Patna"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                      District *
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="e.g. Kheri"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                      State *
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="e.g. Uttar Pradesh"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm focus:outline-2 focus:outline-[#15803D]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#141413] mb-1.5">
                      PIN Code *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={pincode}
                      onChange={(e) =>
                        setPincode(e.target.value.replace(/\D/g, ''))
                      }
                      placeholder="6-digit PIN"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-black/[0.14] text-sm tabular-nums focus:outline-2 focus:outline-[#15803D]"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* 3. PAYMENT METHOD (CASH ON DELIVERY) */}
              <div className="bg-white border border-[#15803D]/35 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#15803D]/10 text-[#15803D] flex items-center justify-center shrink-0">
                    <Banknote className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#141413]">
                      Cash on Delivery (कैश ऑन डिलीवरी)
                    </p>
                    <p className="text-xs text-[#5C5B57]">
                      कपड़ा घर आने पर नकद या UPI से भुगतान करें
                    </p>
                  </div>
                </div>
                <span className="w-5 h-5 rounded-full border-4 border-[#15803D] bg-white shrink-0" />
              </div>

              {/* 4. ORDER SUMMARY */}
              <div className="bg-white border border-black/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
                <h3 className="text-sm font-bold text-[#141413] tracking-wide">
                  ORDER SUMMARY
                </h3>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-[#F2F0EC] border border-black/[0.08] shrink-0">
                      <ResilientImage
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-0.5 right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-[#141413] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                        {quantity}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#141413] line-clamp-1">
                        {product.name}
                      </p>
                      <p className="text-xs text-[#5C5B57] mt-0.5">
                        Size: {size}
                        {color ? ` · Color: ${color}` : ''} · Seller: Avyoksh
                      </p>
                      <div className="mt-1.5 inline-flex items-center border border-black/[0.12] rounded-lg overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          className="w-7 h-7 flex items-center justify-center hover:bg-[#F2F0EC]"
                          aria-label="मात्रा कम करें"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                          className="w-7 h-7 flex items-center justify-center hover:bg-[#F2F0EC]"
                          aria-label="मात्रा बढ़ाएं"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-[#141413] tabular-nums shrink-0">
                    {isFree ? 'FREE' : formatINR(productSubtotal)}
                  </span>
                </div>

                <div className="pt-3 border-t border-black/[0.06] space-y-2 text-sm tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#5C5B57]">Product Price:</span>
                    <span className="font-semibold text-[#141413]">
                      {isFree ? 'FREE (₹0)' : formatINR(productSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#5C5B57]">Delivery Charge:</span>
                    <span className="font-semibold text-[#166534]">
                      FREE (₹0 · 2 Day Standard)
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#141413] flex items-center justify-between tabular-nums">
                  <span className="text-base font-bold text-[#141413]">
                    TOTAL:
                  </span>
                  <span className="text-xl font-bold text-[#166534]">
                    {isFree ? '₹0' : formatINR(totalAmount)}
                  </span>
                </div>
              </div>
            </form>

            {/* Bottom Sticky Gold CTA */}
            <div className="p-4 bg-white border-t border-black/[0.08] shrink-0">
              <button
                type="submit"
                form="cod-order-form"
                disabled={isSubmitting}
                className="w-full min-h-[52px] px-6 py-3 rounded-xl bg-[#FBBF24] hover:bg-[#F59E0B] text-[#141413] font-bold text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>ऑर्डर सेव हो रहा है...</span>
                  </>
                ) : (
                  <>
                    <span>
                      PLACE COD ORDER (TOTAL: ₹{totalAmount.toLocaleString('en-IN')})
                    </span>
                    <ShieldCheck className="w-5 h-5 shrink-0" />
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
