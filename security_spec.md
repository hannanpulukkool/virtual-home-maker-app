# Security Specification — Virtual Home Maker 3D

## Entities & Access Matrix
- `users/{userId}` — Private owner-only profile containing `email`, `displayName`, `photoURL`, progression (`coins`, `xp`, `level`, `mode`), `activeHouseId`, `completedMissionIds`, `settings`, `createdAt`, `updatedAt`.
  - **get / create / update**: Authenticated, email-verified owner (`request.auth.uid == userId`).
  - **list / delete**: Denied (users cannot enumerate other accounts or delete their root profile doc from client).
- `users/{userId}/houses/{houseId}` — Saved 3D houses owned by `userId`.
  - **get / list**: Authenticated, email-verified owner where `resource.data.ownerId == request.auth.uid` (query-safe ownership enforcement).
  - **create / update / delete**: Authenticated, email-verified owner (`request.auth.uid == userId`) with full schema validation and parent profile check.

## Data Invariants
- `isValidId(id)`: `id is string && id.size() >= 1 && id.size() <= 100 && id.matches('^[a-zA-Z0-9_-]+$')`.
- `uid`, `ownerId`, `id`, and `createdAt` are immutable after creation.
- `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
- Strict `hasAll` and `hasOnly` allowlists on create; `affectedKeys().hasOnly(...)` on update.
- All strings and arrays have bounded sizes (`floors <= 450`, `walls <= 650`, `items <= 250`, `completedMissionIds <= 50`).
- Zero client-controlled role/admin fields; single-user private ownership model.

## Dirty Dozen Rejection Scenarios
1. Unauthenticated read/write to `/users/{uid}` or `/users/{uid}/houses/{hid}`.
2. Cross-user read/write/list/delete (`uid_A` accessing `/users/uid_B`).
3. Unverified email token writing to profile or house docs.
4. Injecting extra undeclared field (e.g., `isAdmin: true`) on create or update.
5. Spoofing `uid` / `ownerId` mismatch against path `userId` or `request.auth.uid`.
6. Client-forged `createdAt` / `updatedAt` timestamps not matching `request.time`.
7. Mutating immutable `uid`, `ownerId`, `id`, or `createdAt` on update.
8. Invalid enum values for `mode` or `roofStyle`.
9. Out-of-bounds numeric values (`coins < 0`, `level < 1`, `gridCols > 24`, `soundVolume > 1`).
10. Oversized lists (`items.size() > 250`, `floors.size() > 450`, `walls.size() > 650`).
11. Malformed array element types (e.g., `floors: ["bad"]` instead of maps).
12. Root catch-all access to any undeclared collection (e.g., `/admin`, `/test/connection`).
