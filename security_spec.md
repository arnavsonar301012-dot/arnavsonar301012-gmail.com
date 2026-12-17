# AGS AI ASSISTANT Security Specification (Eight Pillars TDD)

## 1. Data Invariants
1. Every document ID matches `^[a-zA-Z0-9_-]{1,128}$`.
2. Users can only read/write their own `users`, `userSettings`, `conversations`, `messages`, `notes`, `favoritePrompts`, and `usageRecords` documents.
3. Users cannot modify their `plan` field or write to `/admins/*` or `/appConfig/*` to self-escalate privileges.
4. Admin privileges require `request.auth.token.email_verified == true` AND either the bootstrapped admin email (`arnavsonar301012@gmail.com`) or membership in `/admins/{uid}`.
5. `errorLogs` list/get access is strictly limited to verified admins; clients may only append error records attributed to their own `request.auth.uid`.
6. Every string field has strict `.size()` bounds and every timestamp enforces `== request.time`.

## 2. Adversarial "Dirty Dozen" Test Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write on `/conversations/conv_1` -> DENIED.
2. Unverified email user writing `/users/uid_1` -> DENIED.
3. User creating `/users/uid_1` with `plan: "pro"` -> DENIED.
4. User updating `/users/uid_1` with shadow field `isAdmin: true` -> DENIED.
5. User writing `/admins/uid_1` to grant self admin privileges -> DENIED.
6. User writing `/appConfig/global` without admin status -> DENIED.
7. Non-admin listing `/users` or `/errorLogs` or `/usageRecords` of another user -> DENIED.
8. Spoofed admin email with `email_verified: false` -> DENIED.
9. Creating `/messages/msg_1` referencing a conversation owned by another user -> DENIED.
10. Creating `/notes/note_1` with `userId` != `request.auth.uid` -> DENIED.
11. Creating `/favoritePrompts/fp_1` with unapproved `module: "hacked"` -> DENIED.
12. Updating `/conversations/conv_1` with forged `createdAt` or `updatedAt != request.time` -> DENIED.
