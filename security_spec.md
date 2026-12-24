# Firestore Security Specification (Payload-First TDD)

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` can only be read or created by the matching verified `request.auth.uid` (or read by an admin). Email PII is never readable by other students.
2. A `TestAttempt` document at `/attempts/{attemptId}` cannot be created without `userId == request.auth.uid`, `reviewStatus == 'pending'`, `reviewerNote == ''`, and server timestamps (`request.time`).
3. Students cannot modify a `TestAttempt` once submitted — only a verified admin (`Liocatsp@gmail.com` or doc in `/admins/{uid}`) may update `reviewStatus`, `reviewerNote`, and `updatedAt`.
4. A `ProctorEvent` at `/attempts/{attemptId}/events/{eventId}` cannot exist without a parent `/attempts/{attemptId}` owned by `request.auth.uid`, and is strictly immutable once created.
5. `allow list` queries on `/attempts` and `/attempts/{attemptId}/events` strictly enforce `resource.data.userId == request.auth.uid || isAdmin()`.
6. Every document ID matches `^[a-zA-Z0-9_\\-]+$` with length `<= 128`. Every string and map field has bounded size checks.

## 2. The "Dirty Dozen" Payloads (All Rejected with PERMISSION_DENIED)
1. **Identity Spoofing on Attempt**: Student A creates `/attempts/att1` with `userId: "studentB"`.
2. **Self-Approval on Create**: Student creates `/attempts/att1` with `reviewStatus: "approved"`.
3. **Shadow Field Injection**: Student creates `/attempts/att1` with extra key `isRankOne: true`.
4. **Spoofed Client Timestamp**: Student creates `/attempts/att1` with `createdAt` set to a past timestamp instead of `request.time`.
5. **Admin Update Without Verified Email**: Attacker with `email: "Liocatsp@gmail.com"` and `email_verified: false` tries to approve an attempt.
6. **Student Self-Review Update**: Owning student attempts `update` on `reviewStatus` or `score` after submission.
7. **PII Leak Attempt**: Student A executes `get` on `/users/studentB`.
8. **Blanket List Scraping**: Student A executes `list` on `/attempts` without `where('userId', '==', auth.uid)`.
9. **Path Variable Poisoning**: Request targets `/attempts/` + 300-character junk document ID.
10. **Orphaned ProctorEvent**: Student creates `/attempts/nonexistent/events/ev1`.
11. **Tampering with Proctor Evidence**: Student tries `update` or `delete` on `/attempts/att1/events/ev1`.
12. **Value Poisoning on Reviewer Note**: Admin updates `reviewerNote` with a 2,000-character string exceeding `maxLength: 500`.
