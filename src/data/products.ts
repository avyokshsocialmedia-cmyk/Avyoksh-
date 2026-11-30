export type ClothingCategory =
  | 'all'
  | 'free'
  | 'mens'
  | 'womens'
  | 'ethnic'
  | 'casual';

export interface ProductColorVariant {
  name: string;
  hex: string;
  hasPhoto: boolean;
}

export interface SellerCategoryOption {
  label: string;
  storeCategory: Exclude<ClothingCategory, 'all' | 'free'>;
}

export const SELLER_CATEGORY_OPTIONS: SellerCategoryOption[] = [
  { label: 'Kurti', storeCategory: 'womens' },
  { label: 'Saree', storeCategory: 'womens' },
  { label: 'Shirt', storeCategory: 'mens' },
  { label: 'Kurta', storeCategory: 'ethnic' },
  { label: 'Jacket', storeCategory: 'casual' },
  { label: 'Hoodie', storeCategory: 'casual' },
  { label: 'T-Shirt', storeCategory: 'mens' },
  { label: 'Lehenga / Suit', storeCategory: 'ethnic' },
  { label: 'Jeans / Trouser', storeCategory: 'casual' },
  { label: 'मेन्स वियर', storeCategory: 'mens' },
  { label: 'वुमेन्स वियर', storeCategory: 'womens' },
  { label: 'एथनिक वियर', storeCategory: 'ethnic' },
  { label: 'कैज़ुअल', storeCategory: 'casual' },
];

export const POPULAR_COLORS: { name: string; hex: string }[] = [
  { name: 'Black', hex: '#141413' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Navy Blue', hex: '#1E3A8A' },
  { name: 'Green', hex: '#16A34A' },
  { name: 'Yellow', hex: '#EAB308' },
  { name: 'Pink', hex: '#EC4899' },
  { name: 'Maroon', hex: '#7F1D1D' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Grey', hex: '#6B7280' },
  { name: 'Orange', hex: '#EA580C' },
  { name: 'Purple', hex: '#7C3AED' },
  { name: 'Beige', hex: '#D6C7B2' },
];

export const PRESET_SIZES: string[] = [
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  'Free Size',
  '28',
  '30',
  '32',
  '34',
  '36',
  '6',
  '7',
  '8',
  '9',
  '10',
];

export interface ClothingProduct {
  id: string;
  name: string;
  category: Exclude<ClothingCategory, 'all' | 'free'>;
  categoryLabel: string;
  fabric: string;
  price: number;
  mrp: number;
  sizes: string[];
  image: string;
  description: string;
  stockNote: string;
  productCode?: string;
  isFreeProduct?: boolean;
  stock?: number;
  keywords?: string;
  colors?: ProductColorVariant[];
  videoUrl?: string;
  videoName?: string;
  sellerId?: string;
  photoCount?: number;
  isFromDatabase?: boolean;
}

export const BRAND_LOGO_URL = '/assets/aistudio/Image_18-11-2026_0211_4233b548.png';
export const HERO_SHOWROOM_URL = '/src/assets/images/hero_avyoksh_apparel_1795066185986.jpg';

export const CATEGORY_TABS: { id: ClothingCategory; label: string }[] = [
  { id: 'all', label: 'सभी कपड़े' },
  { id: 'free', label: 'फॉलोअर्स FREE (₹0)' },
  { id: 'mens', label: 'मेन्स वियर' },
  { id: 'womens', label: 'वुमेन्स वियर' },
  { id: 'ethnic', label: 'एथनिक वियर' },
  { id: 'casual', label: 'कैज़ुअल' },
];

export const CLOTHING_PRODUCTS: ClothingProduct[] = [
  {
    id: 'avy-shirt-01',
    name: 'एमेरल्ड ग्रीन कॉटन कैज़ुअल शर्ट',
    category: 'mens',
    categoryLabel: 'मेन्स वियर',
    fabric: '100% प्योर कॉटन',
    price: 899,
    mrp: 1399,
    sizes: ['S', 'M', 'L', 'XL'],
    image: '/src/assets/images/cloth_mens_emerald_shirt_1795066184969.jpg',
    description:
      'रोज़ाना पहनने और ऑफिस के लिए हल्का, आरामदायक प्योर कॉटन ट्विल शर्ट। पक्के रंग और फाइन स्टिचिंग के साथ।',
    stockNote: 'स्टॉक में उपलब्ध',
    stock: 15,
  },
  {
    id: 'avy-saree-02',
    name: 'ब्लैक गोल्ड ज़री बॉर्डर सिल्क साड़ी',
    category: 'womens',
    categoryLabel: 'वुमेन्स वियर',
    fabric: 'बनारसी सिल्क ब्लेंड',
    price: 2199,
    mrp: 3299,
    sizes: ['Free Size'],
    image: '/src/assets/images/cloth_womens_gold_saree_1795066185779.jpg',
    description:
      'त्यौहारों और शादी-समारोह के लिए खूबसूरत सुनहरे ज़री बॉर्डर वाली ब्लैक सिल्क साड़ी, मैचिंग ब्लाउज़ पीस सहित।',
    stockNote: 'लिमिटेड कलेक्शन',
    stock: 8,
  },
  {
    id: 'avy-kurti-03',
    name: 'मस्टर्ड येलो ब्लॉक प्रिंट कॉटन कुर्ती',
    category: 'womens',
    categoryLabel: 'वुमेन्स वियर',
    fabric: 'सॉफ्ट जयपुरी कॉटन',
    price: 749,
    mrp: 1199,
    sizes: ['S', 'M', 'L', 'XL'],
    image: '/src/assets/images/cloth_cotton_printed_kurti_1795066185138.jpg',
    description:
      'गर्मियों और डेली वियर के लिए हवादार, मुलायम कॉटन कुर्ती। पारंपरिक प्रिंट और कम्फर्ट फिट।',
    stockNote: 'स्टॉक में उपलब्ध',
    stock: 20,
  },
  {
    id: 'avy-denim-04',
    name: 'क्लासिक इंडिगो डेनिम जैकेट',
    category: 'casual',
    categoryLabel: 'कैज़ुअल',
    fabric: 'हेवीवेट डेनिम',
    price: 1599,
    mrp: 2499,
    sizes: ['M', 'L', 'XL'],
    image: '/src/assets/images/cloth_casual_denim_jacket_1795066185317.jpg',
    description:
      'मज़बूत स्टिचिंग और क्लासिक इंडिगो वॉश के साथ हर मौसम में फिट होने वाली स्टाइलिश डेनिम जैकेट।',
    stockNote: 'बेस्ट सेलर',
    stock: 12,
  },
  {
    id: 'avy-kurta-05',
    name: 'आइवरी व्हाइट एथनिक कॉटन कुर्ता',
    category: 'ethnic',
    categoryLabel: 'एथनिक वियर',
    fabric: 'हैंडलूम कॉटन',
    price: 1149,
    mrp: 1699,
    sizes: ['M', 'L', 'XL', 'XXL'],
    image: '/src/assets/images/cloth_mens_ivory_kurta_1795066184890.jpg',
    description:
      'पूजा, उत्सव और खास मौकों के लिए पारंपरिक कढ़ाई वाले नेकलाइन के साथ क्लासिक सफेद कॉटन कुर्ता।',
    stockNote: 'स्टॉक में उपलब्ध',
    stock: 14,
  },
  {
    id: 'avy-hoodie-06',
    name: 'चारकोल ब्लैक फ्लीस हुडी स्वेटशर्ट',
    category: 'casual',
    categoryLabel: 'कैज़ुअल',
    fabric: '320 GSM कॉटन फ्लीस',
    price: 1299,
    mrp: 1899,
    sizes: ['S', 'M', 'L', 'XL'],
    image: '/src/assets/images/cloth_oversized_hoodie_1795066185213.jpg',
    description:
      'सर्दियों के लिए गर्म और सॉफ्ट ब्रश्ड कॉटन फ्लीस हुडी। रिलैक्स्ड फिट और डबल-लेयर हुड के साथ।',
    stockNote: 'नया आगमन',
    stock: 18,
  },
];

export function formatINR(amount: number): string {
  if (amount === 0) return 'FREE (₹0)';
  return `₹${amount.toLocaleString('en-IN')}`;
}
