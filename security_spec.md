# Security Specification — Jacobi Music TV (Hitliste + Host-Blog)

## 1. Data Invariants
1. **Weekly Anti-Fraud Voting (`{weekId}_{trackId}_{userId}`)**: Every document in `chart_votes/{voteId}` must enforce `voteId == incoming().weekId + '_' + incoming().trackId + '_' + request.auth.uid`, guaranteeing max 1 vote per verified user per track per ISO week.
2. **Atomic Transaction Sync & Weighted Scoring**:
   - Casting a weekly vote atomically creates `chart_votes/{weekId}_{trackId}_{uid}` and increments `chart_tracks/{trackId}.votesThisWeek` by `+1` and `score` by `+10`.
   - Removing a weekly vote atomically deletes `chart_votes/{weekId}_{trackId}_{uid}` and decrements `votesThisWeek` by `-1` and `score` by `-10`.
   - Verified engagement signals (`weeklyPlays`, `weeklyOutboundClicks`, `weeklyShares`) can only increment by `+1` with exact matching score delta (`+2`, `+3`, `+5`).
3. **Editorial Draft Isolation (`news_articles`)**: Public visitors can only read/list documents where `resource.data.status == 'published'`. Draft articles (`status == 'draft'`) and all write operations on `news_articles` and `blog_hosts` are strictly restricted to verified station admins (`isAdmin()`).
4. **No Arbitrary Vote Stuffing or Timestamp Forgery**: `createdAt == request.time` on create; `updatedAt == request.time` on create/update; immutable `createdAt`, `submittedByUid`, and `isCommunitySubmission`.
5. **Strict Key & Size Enforcement**: Every collection enforces `hasAll` + `hasOnly` (blocking shadow fields), explicit `.size()` on every string, regex guards on IDs, slugs, ISO weeks, and URLs.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Vote Stuffing on Create**: Create `chart_tracks/trk-hack` with `votesThisWeek: 5000` or `score: 50000`.
2. **Orphaned Vote Increment**: Update `chart_tracks/trk-1` incrementing `votesThisWeek` without creating `chart_votes/{weekId}_trk-1_{uid}` in the same transaction.
3. **Score Tampering on Play**: Update `chart_tracks/trk-1` with `weeklyPlays: +1` and `score: +500` instead of `+2`.
4. **Identity Spoofing on Track Creation**: Create `chart_tracks/trk-spoof` with `submittedByUid != request.auth.uid`.
5. **Non-Deterministic Weekly Vote ID**: Create `chart_votes/fake-id` instead of `{weekId}_{trackId}_{uid}`.
6. **Cross-User Vote Scraping**: List `chart_votes` without filtering `userId == request.auth.uid`.
7. **Unauthorized News Article Publish**: Non-admin authenticated user attempts to create or publish in `news_articles`.
8. **Draft Article Leakage**: Public user attempts `get` or `list` on `news_articles` with `status == 'draft'`.
9. **Unauthorized Host Impersonation**: Non-admin user attempts to modify `blog_hosts/{hostId}`.
10. **Shadow Field Injection**: Inject undeclared field `isBoosted: true` into `chart_tracks` or `news_articles`.
11. **Unverified Admin Email Spoof**: Request with `email: "jacobimusicdk@gmail.com"` and `email_verified: false`.
12. **Client Timestamp / Path ID Poisoning**: Backdated `createdAt` or document ID >128 chars / invalid characters.
