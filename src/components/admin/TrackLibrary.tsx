import { useState, type FormEvent } from 'react';
import { Disc3, Plus, RotateCcw, Trash2, Trophy, Upload } from 'lucide-react';
import type { Track } from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface TrackLibraryProps {
  tracks: Track[];
  token: string;
}

export function TrackLibrary({ tracks, token }: TrackLibraryProps) {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [genre, setGenre] = useState('Indie Pop');
  const [audioUrl, setAudioUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [duration, setDuration] = useState(180);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rollingOver, setRollingOver] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async (file: File, kind: 'audio' | 'cover') => {
    if (kind === 'audio') setUploadingAudio(true);
    else setUploadingCover(true);
    setError(null);
    try {
      const res = await studioApi.uploadFile(file, token);
      if (kind === 'audio') setAudioUrl(res.url);
      else setCoverUrl(res.url);
      setFeedback(kind === 'audio' ? 'Audio file uploaded.' : 'Cover image uploaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      if (kind === 'audio') setUploadingAudio(false);
      else setUploadingCover(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !artist.trim()) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await studioApi.createTrack(
        {
          title: title.trim(),
          artist: artist.trim(),
          genre: genre.trim() || 'Indie Pop',
          audio_url: audioUrl.trim(),
          cover_url: coverUrl.trim(),
          duration: Math.max(10, duration),
        },
        token
      );
      setTitle('');
      setArtist('');
      setGenre('Indie Pop');
      setAudioUrl('');
      setCoverUrl('');
      setDuration(180);
      setFeedback('Track added to the library and Top 100 chart.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save track.');
    } finally {
      setSaving(false);
    }
  };

  const handleRollover = async () => {
    setRollingOver(true);
    setError(null);
    setFeedback(null);
    try {
      const summary = await studioApi.triggerChartRollover(token);
      setFeedback(
        `Weekly rollover complete for ${summary.week_id} (${summary.total_tracks} tracks, ${summary.total_votes} votes).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run weekly chart rollover.');
    } finally {
      setRollingOver(false);
    }
  };

  const handleResetVotes = async (track: Track) => {
    try {
      await studioApi.updateTrack(track.id, { votes: 0 }, token);
      setFeedback(`Votes reset for "${track.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset votes.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await studioApi.deleteTrack(id, token);
      setFeedback('Track removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete track.');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="studio-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-[#C84B31]">Music library &amp; Top 100</p>
            <h2 className="font-display text-lg font-bold text-[#1D2C47]">
              Upload new track
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void handleRollover()}
            disabled={rollingOver}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#152238] hover:bg-[#1E2F4D] text-white cursor-pointer disabled:opacity-50"
          >
            <Trophy className="w-3.5 h-3.5 text-[#F2A634]" />
            <span>{rollingOver ? 'Computing...' : 'Run weekly rollover'}</span>
          </button>
        </div>

        {error && (
          <p className="text-xs text-[#B33922] bg-[#FCECE8] border border-[#F2C6BA] rounded-xl px-3 py-2">
            {error}
          </p>
        )}
        {feedback && (
          <p className="text-xs text-[#1E6B45] bg-[#E7F6EE] border border-[#B9E2CC] rounded-xl px-3 py-2">
            {feedback}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Track title"
            className="studio-input rounded-xl px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="Artist"
            className="studio-input rounded-xl px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            placeholder="Genre (e.g. Pop)"
            className="studio-input rounded-xl px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={10}
            max={1800}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value) || 180)}
            placeholder="Duration (sec)"
            className="studio-input rounded-xl px-3 py-2 text-sm font-mono"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={audioUrl}
              onChange={(e) => setAudioUrl(e.target.value)}
              placeholder="Audio file URL (MP3/WAV/OGG)"
              className="studio-input flex-1 rounded-xl px-3 py-2 text-xs"
            />
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingAudio ? 'Uploading...' : 'Upload audio'}</span>
              <input
                type="file"
                accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/webm"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f, 'audio');
                }}
              />
            </label>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="Cover image URL"
              className="studio-input flex-1 rounded-xl px-3 py-2 text-xs"
            />
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingCover ? 'Uploading...' : 'Upload cover'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f, 'cover');
                }}
              />
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>{saving ? 'Adding...' : 'Add to library'}</span>
        </button>
      </form>

      <div className="studio-card rounded-3xl p-5 divide-y divide-[#EDE5D8]">
        {tracks.map((track) => (
          <div
            key={track.id}
            className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#152238] shrink-0 flex items-center justify-center">
                {track.cover_url ? (
                  <img
                    src={track.cover_url}
                    alt={track.title}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <Disc3 className="w-5 h-5 text-[#F2A634]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#1D2C47] truncate">
                  {track.title}
                </p>
                <p className="text-xs text-[#697586] truncate">
                  {track.artist} · {track.votes} votes · {track.duration}s
                </p>
                {track.audio_url && (
                  <audio controls src={track.audio_url} className="h-7 mt-1.5 max-w-[260px]" />
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleResetVotes(track)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset votes</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(track.id)}
                aria-label={`Delete ${track.title}`}
                className="p-2 rounded-xl text-[#8C7A65] hover:text-[#B33922] hover:bg-[#FCECE8] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
