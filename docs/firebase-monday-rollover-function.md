# Firebase Cloud Function — Automatisk Mandags-kørsel (`onSchedule("0 0 * * 1")`)

Nedenfor ligger den færdige Firebase Functions v2-kode, som kan deployes til dit Firebase-projekt (`robotic-position-v0h4j`), hvis du ønsker fuldautomatisk nulstilling hver mandag kl. 00:00 (dansk tid) i supplement til den indbyggede **Admin Redaktion**-knap i appen.

```ts
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

initializeApp();

const DATABASE_ID = 'ai-studio-jacobimusictv-dc3c5270-1321-47f2-b77d-a4c0c934ed09';
const db = getFirestore(DATABASE_ID);

function getIsoWeekId(date = new Date()): string {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export const mondayChartRollover = onSchedule(
  {
    schedule: '0 0 * * 1',
    timeZone: 'Europe/Copenhagen',
  },
  async () => {
    const newWeekId = getIsoWeekId(new Date());

    const tracksSnap = await db
      .collection('chart_tracks')
      .where('isActive', '==', true)
      .get();

    if (tracksSnap.empty) return;

    const ranked = tracksSnap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        const votes = Number(d.votesThisWeek || 0);
        const plays = Number(d.weeklyPlays || 0);
        const clicks = Number(d.weeklyOutboundClicks || 0);
        const shares = Number(d.weeklyShares || 0);
        const score = votes * 10 + plays * 2 + clicks * 3 + shares * 5;
        return { ref: docSnap.ref, id: docSnap.id, data: d, score, votes, plays };
      })
      .sort((a, b) => b.score - a.score || b.votes - a.votes);

    const batch = db.batch();

    ranked.forEach((item, idx) => {
      const rank = idx + 1;
      const prevPeak = typeof item.data.peakRank === 'number' ? item.data.peakRank : rank;
      batch.update(item.ref, {
        lastWeekRank: rank,
        peakRank: Math.min(prevPeak, rank),
        weeksOnChart: Number(item.data.weeksOnChart || 0) + 1,
        votesThisWeek: 0,
        weeklyPlays: 0,
        weeklyOutboundClicks: 0,
        weeklyShares: 0,
        score: 0,
        currentWeekId: newWeekId,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });

    // Hent valgt vært (f.eks. Zara Cobi) eller brug fallback
    const hostDoc = await db.collection('blog_hosts').doc('host-zara').get();
    const hostData = hostDoc.exists ? hostDoc.data() : null;
    const hostName = hostData?.name || 'Zara Cobi';
    const hostAvatarUrl = hostData?.avatarUrl || '/assets/aistudio/Zara_-_profile_00e6f51e.png';

    const top5 = ranked.slice(0, 5);
    const leader = top5[0];

    const listMd = top5
      .map(
        (t, i) =>
          `${i + 1}. **${t.data.artistName} — ${t.data.title}** (${t.score} point · ${t.votes} stemmer)`
      )
      .join('\n');

    const articleRef = db.collection('news_articles').doc(`recap_${newWeekId.replace('-', '_')}`);
    batch.set(articleRef, {
      hostId: 'host-zara',
      hostName,
      hostAvatarUrl,
      slug: `ugens-hitliste-${newWeekId.toLowerCase()}`,
      title: `Ugens hitliste (${newWeekId}): ${leader.data.artistName} tager førstepladsen`,
      excerpt: `${hostName} opsummerer ugens top 5 efter søndagens afstemningsfrist — ny uge er nu åben for stemmer.`,
      contentMarkdown: `## Ugens top 5\n\n${listMd}\n\nAlle ugetællere er nulstillet, så du kan igen stemme på dine favoritter i ${newWeekId}.`,
      coverImageUrl: leader.data.coverUrl || hostAvatarUrl,
      category: 'Hitliste',
      status: 'published',
      weekId: newWeekId,
      publishedAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    await batch.commit();
  }
);
```
