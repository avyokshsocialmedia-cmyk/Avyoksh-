import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  deleteDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from './firebase';
import {
  CLOTHING_PRODUCTS,
  ClothingCategory,
  ClothingProduct,
  ProductColorVariant,
} from '../data/products';

export interface GalleryPhotoInput {
  id: string;
  dataUrl: string;
  isMain: boolean;
}

export interface ColorVariantInput {
  name: string;
  hex: string;
  photoDataUrl?: string;
}

export interface PublishProductPayload {
  name: string;
  category: Exclude<ClothingCategory, 'all' | 'free'>;
  categoryLabel: string;
  productCode: string;
  isFreeProduct: boolean;
  mrp: number;
  price: number;
  stock: number;
  keywords: string;
  sizes: string[];
  description: string;
  photos: GalleryPhotoInput[];
  colors: ColorVariantInput[];
  videoUrl?: string;
  videoName?: string;
}

export interface ProductMediaItem {
  id: string;
  kind: 'gallery' | 'color';
  label: string;
  isMain: boolean;
  dataUrl: string;
}

function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function subscribeToCatalogSeeded(
  onStatus: (seeded: boolean) => void
): () => void {
  const metaRef = doc(db, 'storeMeta', 'catalog');
  return onSnapshot(
    metaRef,
    (snap) => {
      onStatus(snap.exists() && Boolean(snap.data()?.seeded));
    },
    () => {
      onStatus(false);
    }
  );
}

export async function ensureStarterCatalogSeeded(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;

  const metaRef = doc(db, 'storeMeta', 'catalog');
  try {
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists() && metaSnap.data()?.seeded) {
      return true;
    }

    const batch = writeBatch(db);
    for (const starter of CLOTHING_PRODUCTS) {
      const ref = doc(db, 'products', starter.id);
      batch.set(ref, {
        sellerId: user.uid,
        name: starter.name,
        category: starter.category,
        categoryLabel: starter.categoryLabel,
        isFreeProduct: Boolean(starter.isFreeProduct),
        mrp: starter.mrp,
        price: starter.price,
        stock: starter.stock ?? 10,
        sizes: starter.sizes,
        description: starter.description,
        mainPhotoUrl: starter.image,
        photoCount: 1,
        colors: starter.colors ?? [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(metaRef, {
      seeded: true,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeMeta/catalog');
  }
}

export function subscribeToPublishedProducts(
  onData: (products: ClothingProduct[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const productsRef = collection(db, 'products');
  const q = query(productsRef, orderBy('createdAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ClothingProduct[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const stockNum = typeof d.stock === 'number' ? d.stock : 0;
        return {
          id: docSnap.id,
          sellerId: String(d.sellerId || ''),
          name: String(d.name || ''),
          category:
            (d.category as Exclude<ClothingCategory, 'all' | 'free'>) ||
            'womens',
          categoryLabel: String(d.categoryLabel || 'Apparel'),
          productCode: d.productCode ? String(d.productCode) : undefined,
          fabric: d.productCode
            ? `कोड: ${String(d.productCode)}`
            : `स्टॉक: ${stockNum}`,
          isFreeProduct: Boolean(d.isFreeProduct),
          mrp: typeof d.mrp === 'number' ? d.mrp : 0,
          price: typeof d.price === 'number' ? d.price : 0,
          stock: stockNum,
          stockNote:
            stockNum > 0 ? `स्टॉक में ${stockNum}` : 'स्टॉक समाप्त',
          keywords: d.keywords ? String(d.keywords) : undefined,
          sizes: Array.isArray(d.sizes) ? d.sizes.map(String) : ['Free Size'],
          description: String(d.description || ''),
          image: String(d.mainPhotoUrl || ''),
          photoCount: typeof d.photoCount === 'number' ? d.photoCount : 1,
          colors: Array.isArray(d.colors)
            ? (d.colors as ProductColorVariant[])
            : [],
          videoUrl: d.videoUrl ? String(d.videoUrl) : undefined,
          videoName: d.videoName ? String(d.videoName) : undefined,
          isFromDatabase: true,
        };
      });
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, 'products');
      }
    }
  );
}

export async function publishProductToFirestore(
  payload: PublishProductPayload
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('प्रोडक्ट पब्लिश करने के लिए कृपया पहले Google से साइन इन करें।');
  }

  const mainPhoto =
    payload.photos.find((p) => p.isMain) || payload.photos[0];
  if (!mainPhoto) {
    throw new Error('कृपया कम से कम 1 प्रोडक्ट फोटो अपलोड करें।');
  }

  const productId = generateSafeId('avy');
  const productPath = `products/${productId}`;
  const productRef = doc(db, 'products', productId);

  const sanitizedSizes = payload.sizes
    .map((s) => s.trim().slice(0, 24))
    .filter(Boolean)
    .slice(0, 20);

  const sanitizedColors: ProductColorVariant[] = payload.colors
    .slice(0, 15)
    .map((c) => ({
      name: c.name.trim().slice(0, 40),
      hex: c.hex.slice(0, 20),
      hasPhoto: Boolean(c.photoDataUrl),
    }));

  const docData: Record<string, unknown> = {
    sellerId: user.uid,
    name: payload.name.trim().slice(0, 140),
    category: payload.category,
    categoryLabel: payload.categoryLabel.trim().slice(0, 40),
    isFreeProduct: payload.isFreeProduct,
    mrp: Math.max(0, Math.min(1000000, Number(payload.mrp) || 0)),
    price: payload.isFreeProduct
      ? 0
      : Math.max(0, Math.min(1000000, Number(payload.price) || 0)),
    stock: Math.max(0, Math.min(100000, Math.trunc(Number(payload.stock) || 0))),
    sizes: sanitizedSizes.length > 0 ? sanitizedSizes : ['Free Size'],
    description: payload.description.trim().slice(0, 2000),
    mainPhotoUrl: mainPhoto.dataUrl.slice(0, 260000),
    photoCount: Math.max(1, Math.min(5, payload.photos.length)),
    colors: sanitizedColors,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (payload.productCode.trim()) {
    docData.productCode = payload.productCode.trim().slice(0, 60);
  }
  if (payload.keywords.trim()) {
    docData.keywords = payload.keywords.trim().slice(0, 500);
  }
  if (payload.videoUrl) {
    docData.videoUrl = payload.videoUrl.slice(0, 500);
  }
  if (payload.videoName) {
    docData.videoName = payload.videoName.slice(0, 140);
  }

  try {
    const batch = writeBatch(db);
    batch.set(productRef, docData);

    payload.photos.slice(0, 5).forEach((photo, idx) => {
      const mediaId = `gallery-${idx + 1}`;
      const mediaRef = doc(db, 'products', productId, 'media', mediaId);
      batch.set(mediaRef, {
        sellerId: user.uid,
        kind: 'gallery',
        label: `photo-${idx + 1}`,
        isMain: photo.isMain,
        dataUrl: photo.dataUrl.slice(0, 350000),
        createdAt: serverTimestamp(),
      });
    });

    payload.colors.slice(0, 15).forEach((color, idx) => {
      if (color.photoDataUrl) {
        const mediaId = `color-${idx + 1}`;
        const mediaRef = doc(db, 'products', productId, 'media', mediaId);
        batch.set(mediaRef, {
          sellerId: user.uid,
          kind: 'color',
          label: color.name.trim().slice(0, 60),
          isMain: false,
          dataUrl: color.photoDataUrl.slice(0, 350000),
          createdAt: serverTimestamp(),
        });
      }
    });

    await batch.commit();
    return productId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, productPath);
  }
}

export async function updateProductInFirestore(
  productId: string,
  payload: PublishProductPayload
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('प्रोडक्ट अपडेट करने के लिए कृपया Google से साइन इन करें।');
  }

  const mainPhoto =
    payload.photos.find((p) => p.isMain) || payload.photos[0];
  if (!mainPhoto) {
    throw new Error('कृपया कम से कम 1 प्रोडक्ट फोटो रखें।');
  }

  const productPath = `products/${productId}`;
  const productRef = doc(db, 'products', productId);

  const sanitizedSizes = payload.sizes
    .map((s) => s.trim().slice(0, 24))
    .filter(Boolean)
    .slice(0, 20);

  const sanitizedColors: ProductColorVariant[] = payload.colors
    .slice(0, 15)
    .map((c) => ({
      name: c.name.trim().slice(0, 40),
      hex: c.hex.slice(0, 20),
      hasPhoto: Boolean(c.photoDataUrl),
    }));

  try {
    const existingSnap = await getDoc(productRef);
    const mediaOwnerUid = existingSnap.exists()
      ? String(existingSnap.data()?.sellerId || user.uid)
      : user.uid;

    const existingMediaSnap = await getDocs(
      collection(db, 'products', productId, 'media')
    );
    if (!existingMediaSnap.empty) {
      const deleteBatch = writeBatch(db);
      existingMediaSnap.docs.forEach((m) => deleteBatch.delete(m.ref));
      await deleteBatch.commit();
    }

    const updateData: Record<string, unknown> = {
      name: payload.name.trim().slice(0, 140),
      category: payload.category,
      categoryLabel: payload.categoryLabel.trim().slice(0, 40),
      productCode: payload.productCode.trim().slice(0, 60),
      isFreeProduct: payload.isFreeProduct,
      mrp: Math.max(0, Math.min(1000000, Number(payload.mrp) || 0)),
      price: payload.isFreeProduct
        ? 0
        : Math.max(0, Math.min(1000000, Number(payload.price) || 0)),
      stock: Math.max(0, Math.min(100000, Math.trunc(Number(payload.stock) || 0))),
      keywords: payload.keywords.trim().slice(0, 500),
      sizes: sanitizedSizes.length > 0 ? sanitizedSizes : ['Free Size'],
      description: payload.description.trim().slice(0, 2000),
      mainPhotoUrl: mainPhoto.dataUrl.slice(0, 260000),
      photoCount: Math.max(1, Math.min(5, payload.photos.length)),
      colors: sanitizedColors,
      videoUrl: payload.videoUrl ? payload.videoUrl.slice(0, 500) : '',
      videoName: payload.videoName ? payload.videoName.slice(0, 140) : '',
      updatedAt: serverTimestamp(),
    };

    await updateDoc(productRef, updateData);

    const mediaBatch = writeBatch(db);
    let hasMediaWrites = false;

    payload.photos.slice(0, 5).forEach((photo, idx) => {
      const mediaId = `gallery-${idx + 1}`;
      const mediaRef = doc(db, 'products', productId, 'media', mediaId);
      mediaBatch.set(mediaRef, {
        sellerId: mediaOwnerUid,
        kind: 'gallery',
        label: `photo-${idx + 1}`,
        isMain: photo.isMain,
        dataUrl: photo.dataUrl.slice(0, 350000),
        createdAt: serverTimestamp(),
      });
      hasMediaWrites = true;
    });

    payload.colors.slice(0, 15).forEach((color, idx) => {
      if (color.photoDataUrl) {
        const mediaId = `color-${idx + 1}`;
        const mediaRef = doc(db, 'products', productId, 'media', mediaId);
        mediaBatch.set(mediaRef, {
          sellerId: mediaOwnerUid,
          kind: 'color',
          label: color.name.trim().slice(0, 60),
          isMain: false,
          dataUrl: color.photoDataUrl.slice(0, 350000),
          createdAt: serverTimestamp(),
        });
        hasMediaWrites = true;
      }
    });

    if (hasMediaWrites) {
      await mediaBatch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, productPath);
  }
}

export async function fetchProductMedia(
  productId: string
): Promise<ProductMediaItem[]> {
  const path = `products/${productId}/media`;
  try {
    const snap = await getDocs(collection(db, 'products', productId, 'media'));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        kind: data.kind === 'color' ? 'color' : 'gallery',
        label: String(data.label || ''),
        isMain: Boolean(data.isMain),
        dataUrl: String(data.dataUrl || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deletePublishedProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    const mediaSnap = await getDocs(collection(db, 'products', productId, 'media'));
    if (!mediaSnap.empty) {
      const batch = writeBatch(db);
      mediaSnap.docs.forEach((m) => batch.delete(m.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
