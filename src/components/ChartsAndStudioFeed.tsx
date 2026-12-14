import { FormEvent, useState } from 'react';
import { ArrowUpRight, Send } from 'lucide-react';
import { JACOBI_BASE_URL, StudioMessage } from '../data/stationData';

interface ChartsAndStudioFeedProps {
  messages: StudioMessage[];
  onSendMessage: (author: string, city: string, text: string, isRequest: boolean) => void;
}

export function ChartsAndStudioFeed({
  messages,
  onSendMessage,
}: ChartsAndStudioFeedProps) {
  const [chatFilter, setChatFilter] = useState<'all' | 'requests'>('all');
  const [author, setAuthor] = useState('');
  const [city, setCity] = useState('');
  const [text, setText] = useState('');
  const [isRequest, setIsRequest] = useState(false);

  const visibleMessages =
    chatFilter === 'requests' ? messages.filter((m) => m.isRequest) : messages;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSendMessage(
      author.trim() || 'Seer',
      city.trim() || 'Danmark',
      text.trim(),
      isRequest
    );
    setText('');
  };

  return (
    <section id="pulse" className="py-12 lg:py-16">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <a
              href={`${JACOBI_BASE_URL}/pulse`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors mb-1.5"
            >
              <span>jacobimusic.com/pulse</span>
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </a>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Backstage Pulse & musikønsker
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#121215] border border-zinc-800/80 rounded-lg">
            <button
              type="button"
              onClick={() => setChatFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                chatFilter === 'all'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Alle
            </button>
            <button
              type="button"
              onClick={() => setChatFilter('requests')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                chatFilter === 'requests'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Musikønsker
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Message Feed */}
          <div className="lg:col-span-7 bg-[#121215] border border-zinc-800/80 rounded-2xl p-5 sm:p-6">
            <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
              {visibleMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="pb-3.5 border-b border-zinc-800/70 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-400 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-zinc-200 truncate">{msg.author}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{msg.city}</span>
                      {msg.isRequest && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#E11D48] font-medium whitespace-nowrap">
                            Musikønske
                          </span>
                        </>
                      )}
                    </div>
                    <span className="font-mono tabular-nums text-zinc-500 shrink-0">
                      {msg.time}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-300 leading-relaxed">{msg.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Compose Form */}
          <div className="lg:col-span-5 bg-[#121215] border border-zinc-800/80 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Send en hilsen til studiet
              </h3>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Ønsk en sang til aftenens udsendelse eller stil spørgsmål direkte til værterne på
                JM TV.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Dit navn"
                  aria-label="Dit navn"
                  className="px-3 py-2 text-xs bg-[#09090B] border border-zinc-800 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="By (fx Aarhus)"
                  aria-label="By"
                  className="px-3 py-2 text-xs bg-[#09090B] border border-zinc-800 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
                />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Skriv en hilsen eller et musikønske til studiet..."
                  aria-label="Besked til studiet"
                  className="flex-1 px-3 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
                />
                <button
                  type="submit"
                  aria-label="Send besked"
                  className="inline-flex items-center justify-center px-4 py-2.5 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isRequest}
                  onChange={(e) => setIsRequest(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-900 accent-[#E11D48]"
                />
                <span>Marker som musikønske til næste udsendelse</span>
              </label>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
