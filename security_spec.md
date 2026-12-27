# Security Specification — Jacobi Music TV (Hitliste + Backstage Pulse + Host-Blog)

## 1. Data Invariants
1. **Weekly Anti-Fraud Voting (`{weekId}_{trackId}_{userId}`)**: Every document in `chart_votes/{voteId}` enforces `voteId == incoming().weekId + '_' + incoming().trackId + '_' + request.auth.uid`, guaranteeing max 1 vote per verified user per track per ISO week.
2. **Atomic Transaction Sync & Weighted Scoring**:
   - Casting a weekly vote atomically creates `chart_votes/{weekId}_{trackId}_{uid}` and increments `chart_tracks/{trackId}.votesThisWeek` by `+1` and `score` by `+10`.
   - Undoing a weekly vote atomically deletes `chart_votes/{weekId}_{trackId}_{uid}` and decrements `votesThisWeek` by `-1` and `score` by `-10`.
   - Engagement counters (`weeklyPlays`, `weeklyOutboundClicks`, `weeklyShares`) increment strictly by `+1` with exact matching score delta (`+2`, `+3`, `+5`).
3. **Admin Track Editing & Archiving**: Only verified station admins (`isAdmin()`) can edit track metadata (`title`, `artistName`, `genre`, `duration`, streaming URLs, `coverUrl`), toggle `isActive` (archive/restore), or run weekly Monday rollovers.
4. **Real-Time Backstage Pulse (`pulse_messages`)**:
   - Publicly readable when `status in ['open', 'played']`.
   - Creating requires `isVerifiedUser()`, `authorUid == request.auth.uid`, `status == 'open'`, `createdAt == request.time`, `updatedAt == request.time`, and bounded text/city lengths.
   - Updating (`status` `'open'` ↔ `'played'`) is strictly restricted to `isAdmin()`.
   - Deleting is allowed only for `existing().authorUid == request.auth.uid` or `isAdmin()`.
5. **Editorial Draft Isolation (`news_articles`)**: Public visitors can only read/list documents where `status == 'published'`. Draft articles and all writes on `news_articles` and `blog_hosts` require `isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Vote Stuffing on Create**: Create `chart_tracks/trk-hack` with `votesThisWeek: 5000` or `score: 50000`.
2. **Orphaned Vote Increment**: Update `chart_tracks/trk-1` incrementing `votesThisWeek` without creating `chart_votes/{weekId}_trk-1_{uid}`.
3. **Score Tampering on Play**: Update `chart_tracks/trk-1` with `weeklyPlays: +1` and `score: +500`.
4. **Unauthorized Track Archive**: Non-admin user updates `chart_tracks/trk-1` setting `isActive: false` or modifying `spotifyUrl`.
5. **Non-Deterministic Weekly Vote ID**: Create `chart_votes/fake-id` instead of `{weekId}_{trackId}_{uid}`.
6. **Cross-User Vote Scraping**: List `chart_votes` without filtering `userId == request.auth.uid`.
7. **Pulse Author Spoofing**: Create `pulse_messages/m1` with `authorUid != request.auth.uid`.
8. **Pulse Cross-User Delete**: Non-admin user attempts to delete another user's `pulse_messages` document.
9. **Unauthorized Pulse Status Toggle**: Non-admin user updates `pulse_messages/m1` setting `status: 'played'`.
10. **Unauthorized News Article Publish / Draft Leak**: Non-admin attempts write on `news_articles` or list with `status == 'draft'`.
11. **Shadow Field Injection / Oversize Payload**: Inject undeclared field or >400-char `pulse_messages.text`.
12. **Unverified Admin Email Spoof / Timestamp Forgery**: `email_verified: false` or backdated `createdAt`.
