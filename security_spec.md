# Avyoksh Firestore Security Specification

## 1. Data Invariants
1. Every document in `/products/{productId}` MUST have a verified `sellerId` equal to `request.auth.uid`, valid category in `['mens', 'womens', 'ethnic', 'casual']`, bounded string lengths, non-negative `mrp`, `price`, `stock`, `photoCount` (1..5), at least 1 size (`sizes.size() >= 1 && sizes.size() <= 20`), and server-enforced timestamps (`createdAt == request.time`, `updatedAt == request.time`).
2. Free products (`isFreeProduct == true`) MUST have `price == 0`. Paid products MUST have `price <= mrp` when `mrp > 0` or `mrp >= 0`.
3. Every subcollection document in `/products/{productId}/media/{mediaId}` MUST match the parent `/products/{productId}` document's `sellerId` via `get()`, enforcing the Master Gate invariant.
4. No PII (emails, phones, addresses) is stored in `/products` or `/products/{productId}/media`.
5. No updates can alter immutable fields (`sellerId`, `createdAt`) or inject shadow/ghost keys (`keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Create**: Create `/products/p1` with `request.auth == null`.
2. **Unverified Email Create**: Create `/products/p1` with `email_verified == false`.
3. **Identity Spoofing**: Create `/products/p1` with `sellerId: "other-user-uid"` != `request.auth.uid`.
4. **Ghost / Shadow Field Injection**: Create `/products/p1` including `{ ..., isVerifiedAdmin: true }`.
5. **ID Poisoning**: Create `/products/bad$id!!withspaces` or 500-char doc ID.
6. **Client-Spoofed Timestamp**: Create `/products/p1` with `createdAt: Timestamp(2020-01-01)`.
7. **Denial-of-Wallet Oversized String**: Create `/products/p1` with `description` of 10,000 chars or `mainPhotoUrl` > 260,000 chars.
8. **Empty / Unbounded Sizes Array**: Create `/products/p1` with `sizes: []` or `sizes` having 25 items or `sizes: [123]`.
9. **Free Product Price Mismatch**: Create `/products/p1` with `isFreeProduct: true, price: 499`.
10. **Non-Owner Update**: Authenticated user B tries to update `price` on user A's `/products/p1`.
11. **Immutable Field Mutation**: Owner A tries to update `sellerId` or `createdAt` on `/products/p1`.
12. **Orphaned / Unauthorized Media Write**: User B tries to write `/products/p1/media/m1` under user A's product.
