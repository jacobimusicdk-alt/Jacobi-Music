import { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, Play, Search, X } from 'lucide-react';
import { ArchiveProgram, ProgramCategory } from '../data/stationData';
import { BroadcastImage } from './BroadcastImage';

interface ArchiveSectionProps {
  programs: ArchiveProgram[];
  watchlist: string[];
  onToggleWatchlist: (programId: string) => void;
  onPlayProgram: (program: ArchiveProgram) => void;
}

type FilterOption = 'Alle' | ProgramCategory | 'Min liste';

const FILTERS: FilterOption[] = [
  'Alle',
  'Live Studie',
  'Interviews',
  'Musikvideoer',
  'Dokumentar',
  'Min liste',
];

export function ArchiveSection({
  programs,
  watchlist,
  onToggleWatchlist,
  onPlayProgram,
}: ArchiveSectionProps) {
  const [activeFilter, setActiveFilter] = useState<FilterOption>('Alle');
  const [query, setQuery] = useState('');
  const [selectedProgram, setSelectedProgram] = useState<ArchiveProgram | null>(null);

  useEffect(() => {
    if (!selectedProgram) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedProgram(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedProgram]);

  const filteredPrograms = programs.filter((program) => {
    if (activeFilter === 'Min liste' && !watchlist.includes(program.id)) return false;
    if (activeFilter !== 'Alle' && activeFilter !== 'Min liste' && program.category !== activeFilter) {
      return false;
    }
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      program.title.toLowerCase().includes(q) ||
      program.artistOrHost.toLowerCase().includes(q) ||
      program.channelName.toLowerCase().includes(q)
    );
  });

  return (
    <section id="arkiv" className="py-12 lg:py-16 border-b border-zinc-800/80">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-medium text-zinc-400 mb-1.5">
              On-demand · Live-optagelser & Studier
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Udsendelser & arkiv
            </h2>
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-72">
            <Search
              className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Søg udsendelse eller artist..."
              aria-label="Søg i arkivet"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#121215] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 transition-colors"
            />
          </div>
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#121215] border border-zinc-800/80 rounded-xl w-fit max-w-full overflow-x-auto mb-8">
          {FILTERS.map((filter) => {
            const countSuffix =
              filter === 'Min liste' && watchlist.length > 0 ? ` (${watchlist.length})` : '';
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFilter === filter
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {filter}
                {countSuffix}
              </button>
            );
          })}
        </div>

        {/* Editorial Program Grid */}
        {filteredPrograms.length === 0 ? (
          <div className="bg-[#121215] border border-zinc-800/80 rounded-2xl p-10 text-center">
            <p className="text-base font-medium text-white">Ingen udsendelser fundet</p>
            <p className="text-sm text-zinc-400 mt-1">
              {activeFilter === 'Min liste'
                ? 'Du har endnu ikke gemt nogen udsendelser på din liste.'
                : 'Prøv et andet søgeord eller skift kategori.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('Alle');
                setQuery('');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer"
            >
              Vis alle udsendelser
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPrograms.map((program, idx) => {
              const saved = watchlist.includes(program.id);
              const isLeadCard = idx === 0 && activeFilter === 'Alle' && !query.trim();

              return (
                <article
                  key={program.id}
                  className={`group flex flex-col bg-[#121215] border border-zinc-800/80 rounded-2xl overflow-hidden hover:border-zinc-700 transition-colors ${
                    isLeadCard ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProgram(program)}
                    className="relative block text-left w-full overflow-hidden bg-black cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
                  >
                    <div className={isLeadCard ? 'aspect-[16/9]' : 'aspect-[4/3]'}>
                      <BroadcastImage
                        src={program.image}
                        alt={program.title}
                        title={program.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                      <span className="font-mono text-xs text-zinc-200 bg-black/70 px-2.5 py-1 rounded-md tabular-nums">
                        {program.duration}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#E11D48] px-3 py-1 rounded-md opacity-95 group-hover:opacity-100 transition-opacity">
                        <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                        <span>Detaljer</span>
                      </span>
                    </div>
                  </button>

                  <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1.5">
                        <span>{program.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{program.publishedDate}</span>
                        {program.youtubeId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-zinc-200">YouTube</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-lg font-bold text-white leading-snug">
                        <button
                          type="button"
                          onClick={() => setSelectedProgram(program)}
                          className="text-left hover:text-zinc-200 transition-colors cursor-pointer"
                        >
                          {program.title}
                        </button>
                      </h3>
                      <p className="text-sm text-zinc-400 mt-1.5 line-clamp-2 leading-relaxed">
                        {program.synopsis}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onPlayProgram(program)}
                        className="inline-flex items-center gap-2 text-xs font-semibold text-white hover:text-[#E11D48] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        <span>Afspil på skærmen</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(program.id)}
                        aria-pressed={saved}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          saved ? 'text-white' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {saved ? (
                          <>
                            <BookmarkCheck className="w-4 h-4 text-[#E11D48]" aria-hidden="true" />
                            <span>Gemt</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="w-4 h-4" aria-hidden="true" />
                            <span>Gem</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Program Lightbox Detail Modal */}
      {selectedProgram && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="program-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
          onClick={() => setSelectedProgram(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#121215] border border-zinc-800 rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-video bg-black">
              <BroadcastImage
                src={selectedProgram.image}
                alt={selectedProgram.title}
                title={selectedProgram.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121215] via-black/30 to-black/40" />
              <button
                type="button"
                onClick={() => setSelectedProgram(null)}
                aria-label="Luk vindue"
                className="absolute top-4 right-4 inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/75 text-white hover:bg-black transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="absolute bottom-4 left-6 right-6">
                <div className="flex items-center gap-2 text-xs text-zinc-300 mb-1.5">
                  <span>{selectedProgram.channelName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedProgram.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{selectedProgram.duration}</span>
                </div>
                <h3
                  id="program-modal-title"
                  className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight"
                >
                  {selectedProgram.title}
                </h3>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                {selectedProgram.synopsis}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onPlayProgram(selectedProgram);
                    setSelectedProgram(null);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Afspil udsendelsen nu</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWatchlist(selectedProgram.id)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors cursor-pointer"
                >
                  {watchlist.includes(selectedProgram.id) ? (
                    <>
                      <BookmarkCheck className="w-4 h-4 text-[#E11D48]" aria-hidden="true" />
                      <span>Fjern fra min liste</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-4 h-4" aria-hidden="true" />
                      <span>Gem på min liste</span>
                    </>
                  )}
                </button>
              </div>

              {/* Chapters & Credits */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-zinc-800">
                <div>
                  <h4 className="font-display text-sm font-bold text-white mb-3">Kapitler</h4>
                  <ul className="space-y-2">
                    {selectedProgram.chapters.map((chapter) => (
                      <li
                        key={chapter.time}
                        className="flex items-center gap-3 text-sm text-zinc-300"
                      >
                        <span className="font-mono text-xs text-zinc-500 tabular-nums w-12 shrink-0">
                          {chapter.time}
                        </span>
                        <span>{chapter.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-display text-sm font-bold text-white mb-3">
                    Kreditering
                  </h4>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-4 border-b border-zinc-800/70 pb-1.5">
                      <dt className="text-zinc-500">Medvirkende</dt>
                      <dd className="text-zinc-200 text-right">{selectedProgram.artistOrHost}</dd>
                    </div>
                    <div className="flex justify-between gap-4 border-b border-zinc-800/70 pb-1.5">
                      <dt className="text-zinc-500">Instruktion</dt>
                      <dd className="text-zinc-200 text-right">
                        {selectedProgram.credits.director}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 border-b border-zinc-800/70 pb-1.5">
                      <dt className="text-zinc-500">Lyd & Mix</dt>
                      <dd className="text-zinc-200 text-right">{selectedProgram.credits.sound}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-500">Studie</dt>
                      <dd className="text-zinc-200 text-right">{selectedProgram.credits.studio}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
