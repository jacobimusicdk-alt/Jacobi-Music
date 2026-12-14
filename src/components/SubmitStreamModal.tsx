import { FormEvent, useEffect, useState } from 'react';
import { Play, X } from 'lucide-react';
import {
  ArchiveProgram,
  BroadcastChannel,
  extractYouTubeId,
  IMAGES,
  ProgramCategory,
} from '../data/stationData';

interface SubmitStreamModalProps {
  open: boolean;
  channels: BroadcastChannel[];
  onClose: () => void;
  onPublishVideo: (program: ArchiveProgram, channelId: string, playImmediately: boolean) => void;
}

const CATEGORIES: ProgramCategory[] = [
  'Live Studie',
  'Musikvideoer',
  'Interviews',
  'Dokumentar',
];

export function SubmitStreamModal({
  open,
  channels,
  onClose,
  onPublishVideo,
}: SubmitStreamModalProps) {
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [channelId, setChannelId] = useState(channels[0]?.id ?? 'ch-01');
  const [category, setCategory] = useState<ProgramCategory>('Live Studie');
  const [synopsis, setSynopsis] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const parsedId = extractYouTubeId(youtubeUrl);
    if (!parsedId) {
      setError('Indsæt et gyldigt YouTube-link (fx youtube.com/watch?v=... eller youtu.be/...).');
      return;
    }
    if (!title.trim()) {
      setError('Angiv en titel på udsendelsen eller musikvideoen.');
      return;
    }

    const selectedChannel = channels.find((c) => c.id === channelId) ?? channels[0];
    const today = new Date().toLocaleDateString('da-DK', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const newProgram: ArchiveProgram = {
      id: `custom-${Date.now()}`,
      title: title.trim(),
      artistOrHost: artist.trim() || 'Jacobi Music Redaktion',
      category,
      duration: 'YouTube',
      publishedDate: today,
      channelName: selectedChannel.name,
      image: selectedChannel.image || IMAGES.studioLive,
      synopsis:
        synopsis.trim() ||
        `Indsendt udsendelse til ${selectedChannel.name} på Jacobi Music TV.`,
      credits: {
        director: 'Indsendt via Jacobi Music TV',
        sound: 'YouTube Broadcast Feed',
        studio: selectedChannel.name,
      },
      chapters: [{ time: '00:00', label: 'Start udsendelse' }],
      audioProfile: selectedChannel.audioProfile,
      youtubeId: parsedId,
    };

    onPublishVideo(newProgram, selectedChannel.id, true);
    setYoutubeUrl('');
    setTitle('');
    setArtist('');
    setSynopsis('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-stream-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#121215] border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-zinc-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="submit-stream-title"
              className="font-display text-xl font-bold text-white"
            >
              Indsend video til sendefladen
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Tilføj et YouTube-link fra jacobimusic.com og afspil direkte på TV-skærmen.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Luk modal"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="yt-url" className="block text-xs font-medium text-zinc-300 mb-1.5">
              YouTube-link eller video-ID
            </label>
            <input
              id="yt-url"
              type="text"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vid-title" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Titel på udsendelse
              </label>
              <input
                id="vid-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Fx Live Studie Session #15"
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div>
              <label htmlFor="vid-artist" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Artist eller vært
              </label>
              <input
                id="vid-artist"
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder="Fx Jacobi Music"
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vid-channel" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Kanal
              </label>
              <select
                id="vid-channel"
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-zinc-500"
              >
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    CH {ch.number} · {ch.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="vid-category" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Kategori
              </label>
              <select
                id="vid-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProgramCategory)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-zinc-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="vid-desc" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Kort beskrivelse (valgfri)
            </label>
            <textarea
              id="vid-desc"
              rows={2}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="Fortæl kort om optagelsen, studiet eller udgivelsen..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 resize-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#FB7185] font-medium">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
            >
              Annuller
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>Send til skærmen</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
