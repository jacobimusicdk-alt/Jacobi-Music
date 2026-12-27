# Security Policy — Jacobi Music TV

## Supported Versions

Jacobi Music TV is continuously deployed as a single live web application connected to `https://jacobimusic.com/`. Security fixes and rule updates are applied directly to the current live release.

| Release | Supported |
| ------- | --------- |
| Current live app (`main`) | Yes |
| Earlier forks / snapshots | No |

## Security Architecture

- **Authentication**: User sign-in uses Firebase Authentication with Google Login. All write operations require a verified email (`request.auth.token.email_verified == true`).
- **Firestore Security Rules (`firestore.rules`)**:
  - Default-deny catch-all rule (`allow read, write: if false`).
  - Strict field allowlists (`hasAll` / `hasOnly`), string length caps, regex ID/slug/URL validation, and server timestamp checks (`request.time`) on every write.
  - **Weekly Anti-Fraud Voting (`chart_votes`)**: Vote documents use deterministic IDs (`{weekId}_{trackId}_{userId}`), enforced transactionally alongside `chart_tracks.votesThisWeek` and weighted `score` updates to prevent duplicate votes and score tampering.
  - **Backstage Pulse (`pulse_messages`)**: Publicly readable chat/song requests; posting requires a verified account, authors can only create as themselves and delete their own messages, and only station admins can mark requests as played or moderate other users' messages.
  - **Editorial Isolation (`news_articles` & `blog_hosts`)**: Only published articles (`status == 'published'`) are publicly readable; drafts, Monday rollovers, and chart track editing/archiving are restricted to verified station admins.
- **Client Safety**:
  - Article Markdown is rendered via safe React components (no raw HTML injection).
  - External streaming links are restricted to `https://` URLs and opened with `rel="noopener noreferrer"`.
  - No private secrets or API keys are committed to the repository.

## Reporting a Vulnerability

If you discover a security issue, rules bypass, or privacy concern in Jacobi Music TV:

1. **Do not** disclose the issue publicly or exploit it against live user data.
2. Email **jacobimusicdk@gmail.com** with the subject `Security Report — Jacobi Music TV`.
3. Include a clear description of the issue, steps to reproduce, the affected route or Firestore collection, and any suggested fix.

### What to Expect

- **Acknowledgement**: Within **48 hours** of receiving your report.
- **Assessment & Fix**: Verified issues affecting user data or voting integrity are prioritized immediately; you will receive a status update within **7 days**.
- **Disclosure**: Please keep details private until a fix has been deployed and confirmed.

## Maintainer Note

Before opening the station to large-scale public traffic, review and audit `firestore.rules` and `firestore.rules.test.ts` in the Firebase Console against your current project configuration.
