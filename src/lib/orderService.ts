import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, OperationType, handleFirestoreError } from './firebase';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface CustomerOrderRecord {
  id: string;
  orderCode: string;
  productId: string;
  sellerId: string;
  productName: string;
  productImage: string;
  selectedSize: string;
  selectedColor?: string;
  quantity: number;
  unitPrice: number;
  deliveryCharge: number;
  totalAmount: number;
  paymentMethod: 'COD';
  status: OrderStatus;
  fullName: string;
  mobile: string;
  whatsapp: string;
  houseNo: string;
  roadArea: string;
  landmark?: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  createdAtMs: number;
}

export interface CreateCodOrderInput {
  productId: string;
  sellerId: string;
  productName: string;
  productImage: string;
  selectedSize: string;
  selectedColor?: string;
  quantity: number;
  unitPrice: number;
  deliveryCharge: number;
  totalAmount: number;
  fullName: string;
  mobile: string;
  whatsapp: string;
  houseNo: string;
  roadArea: string;
  landmark?: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
}

export async function placeCodOrder(
  input: CreateCodOrderInput
): Promise<{ orderId: string; orderCode: string }> {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  const orderCode = `AVY-${randomDigits}`;
  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const orderPath = `orders/${orderId}`;

  const docData: Record<string, unknown> = {
    orderCode,
    productId: input.productId.slice(0, 128),
    sellerId: (input.sellerId || 'avyoksh-store').slice(0, 128),
    productName: input.productName.trim().slice(0, 140),
    productImage: input.productImage.slice(0, 260000),
    selectedSize: input.selectedSize.trim().slice(0, 30) || 'Free Size',
    quantity: Math.max(1, Math.min(50, Math.trunc(input.quantity))),
    unitPrice: Math.max(0, Number(input.unitPrice) || 0),
    deliveryCharge: Math.max(0, Number(input.deliveryCharge) || 0),
    totalAmount: Math.max(0, Number(input.totalAmount) || 0),
    paymentMethod: 'COD',
    status: 'pending',
    fullName: input.fullName.trim().slice(0, 100),
    mobile: input.mobile.trim().slice(0, 15),
    whatsapp: input.whatsapp.trim().slice(0, 15),
    houseNo: input.houseNo.trim().slice(0, 150),
    roadArea: input.roadArea.trim().slice(0, 200),
    city: input.city.trim().slice(0, 100),
    district: input.district.trim().slice(0, 100),
    state: input.state.trim().slice(0, 100),
    pincode: input.pincode.trim().slice(0, 6),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.selectedColor?.trim()) {
    docData.selectedColor = input.selectedColor.trim().slice(0, 40);
  }
  if (input.landmark?.trim()) {
    docData.landmark = input.landmark.trim().slice(0, 150);
  }

  try {
    await setDoc(doc(db, 'orders', orderId), docData);
    return { orderId, orderCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }
}

export function subscribeToSellerOrders(
  user: User,
  onData: (orders: CustomerOrderRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const isAdmin =
    user.email === 'avyokshsocialmedia@gmail.com' && user.emailVerified;
  const ordersRef = collection(db, 'orders');
  const q = isAdmin
    ? query(ordersRef)
    : query(ordersRef, where('sellerId', '==', user.uid));

  return onSnapshot(
    q,
    (snap) => {
      const list: CustomerOrderRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt as Timestamp | undefined;
        return {
          id: d.id,
          orderCode: String(data.orderCode || ''),
          productId: String(data.productId || ''),
          sellerId: String(data.sellerId || ''),
          productName: String(data.productName || ''),
          productImage: String(data.productImage || ''),
          selectedSize: String(data.selectedSize || 'Free Size'),
          selectedColor: data.selectedColor
            ? String(data.selectedColor)
            : undefined,
          quantity: typeof data.quantity === 'number' ? data.quantity : 1,
          unitPrice: typeof data.unitPrice === 'number' ? data.unitPrice : 0,
          deliveryCharge:
            typeof data.deliveryCharge === 'number' ? data.deliveryCharge : 0,
          totalAmount:
            typeof data.totalAmount === 'number' ? data.totalAmount : 0,
          paymentMethod: 'COD',
          status: (data.status as OrderStatus) || 'pending',
          fullName: String(data.fullName || ''),
          mobile: String(data.mobile || ''),
          whatsapp: String(data.whatsapp || ''),
          houseNo: String(data.houseNo || ''),
          roadArea: String(data.roadArea || ''),
          landmark: data.landmark ? String(data.landmark) : undefined,
          city: String(data.city || ''),
          district: String(data.district || ''),
          state: String(data.state || ''),
          pincode: String(data.pincode || ''),
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    }
  );
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderRecord(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
