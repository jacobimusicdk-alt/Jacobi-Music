import { useEffect, useState } from 'react';
import { ArrowUpRight, Radio, X } from 'lucide-react';
import {
  HOST_PROFILES,
  HostProfile,
  JACOBI_BASE_URL,
  JACOBI_SITE_SECTIONS,
} from '../data/stationData';
import { BroadcastImage } from './BroadcastImage';

interface CrewAndUniverseSectionProps {
  onTuneChannel: (channelId: string) => void;
}

export function CrewAndUniverseSection({ onTuneChannel }: CrewAndUniverseSectionProps) {
  const [selectedHost, setSelectedHost] = useState<HostProfile | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    setActivePhotoIndex(0);
  }, [selectedHost]);

  useEffect(() => {
    if (!selectedHost) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedHost(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedHost]);

  return (
    <section id="vaerter" className="py-12 lg:py-16 border-b border-zinc-800/80">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* 6 Real Jacobi Music Crew / Host Profiles (3-in-a-row desktop grid) */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-zinc-400 mb-1.5">
                Crew & TV-værter · jacobimusic.com/hosts
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Mød værterne i studiet
              </h2>
            </div>

            <a
              href={`${JACOBI_BASE_URL}/hosts`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>Alle værtsprofiler</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {HOST_PROFILES.map((host) => (
              <article
                key={host.id}
                className="group bg-[#121215] border border-zinc-800/80 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-zinc-700 transition-colors"
              >
                <div>
                  {/* Official Studio Host Portrait */}
                  <button
                    type="button"
                    onClick={() => setSelectedHost(host)}
                    aria-label={`Åbn profil for ${host.name}`}
                    className="relative block w-full aspect-square bg-zinc-950 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
                  >
                    <BroadcastImage
                      src={host.avatar}
                      alt={`${host.name} — ${host.role}`}
                      title={host.name}
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121215] via-transparent to-transparent opacity-90" />
                    <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between text-xs">
                      <span className="font-mono font-medium tabular-nums text-white bg-black/70 px-2.5 py-1 rounded-md">
                        CH {host.channelNumber}
                      </span>
                      <span className="text-zinc-200 bg-black/70 px-2.5 py-1 rounded-md">
                        {host.signatureShow}
                      </span>
                    </div>
                  </button>

                  <div className="px-5 pt-4 pb-5">
                    <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1 truncate">
                      <span className="truncate">{host.role}</span>
                      {host.department && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate text-zinc-500">{host.department}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-xl font-bold text-white leading-snug">
                      <button
                        type="button"
                        onClick={() => setSelectedHost(host)}
                        className="text-left hover:text-zinc-200 transition-colors cursor-pointer"
                      >
                        {host.name}
                      </button>
                    </h3>
                    <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
                      {host.bio}
                    </p>
                    {(host.instagram || host.latestRelease || host.youtubeUrl) && (
                      <div className="mt-3 pt-2.5 border-t border-zinc-800/60 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
                        {host.latestRelease && (
                          <span>
                            Seneste udgivelse:{' '}
                            <strong className="font-semibold text-zinc-200">
                              “{host.latestRelease}”
                            </strong>
                          </span>
                        )}
                        {host.latestRelease && (host.instagram || host.youtubeUrl) && (
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                        )}
                        {host.instagram && (
                          <a
                            href={`https://instagram.com/${host.instagram.replace(/^@/, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-zinc-300 hover:text-white transition-colors"
                          >
                            {host.instagram}
                          </a>
                        )}
                        {host.instagram && host.youtubeUrl && (
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                        )}
                        {host.youtubeUrl && (
                          <a
                            href={host.youtubeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-zinc-300 hover:text-white transition-colors"
                          >
                            YouTube @JacobiMusicDK
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-zinc-800/80 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onTuneChannel(host.channelId)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#E11D48] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5 text-[#E11D48]" aria-hidden="true" />
                    <span>Se {host.channelName}</span>
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedHost(host)}
                      className="text-xs font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Læs profil
                    </button>
                    <a
                      href={host.profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Åbn ${host.name} på jacobimusic.com`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-white transition-colors whitespace-nowrap"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Real jacobimusic.com Platform Directory */}
        <div className="pt-10 border-t border-zinc-800/80">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-medium text-zinc-400 mb-1.5">
                Forbundet med jacobimusic.com
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                Udforsk hele Jacobi Music-platformen
              </h2>
            </div>
            <p className="text-xs text-zinc-500 font-mono tabular-nums">
              53 nyhedsartikler · 26 blogindlæg · 6 værter
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {JACOBI_SITE_SECTIONS.map((section) => (
              <a
                key={section.path}
                href={section.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-[#121215] border border-zinc-800/80 hover:border-zinc-600 rounded-xl p-4 flex flex-col justify-between gap-2 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white group-hover:text-[#E11D48] transition-colors">
                    {section.label}
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition-colors shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                  {section.summary}
                </p>
                <span className="font-mono text-[11px] text-zinc-500 pt-1">
                  {section.path}
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Host Profile Lightbox Modal */}
      {selectedHost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="host-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
          onClick={() => setSelectedHost(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#121215] border border-zinc-800 rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-5 bg-zinc-950 flex flex-col justify-between">
                <div className="relative aspect-[4/3] md:aspect-square w-full overflow-hidden bg-zinc-950">
                  <BroadcastImage
                    src={
                      selectedHost.gallery && selectedHost.gallery.length > 0
                        ? selectedHost.gallery[activePhotoIndex % selectedHost.gallery.length].src
                        : selectedHost.avatar
                    }
                    alt={selectedHost.name}
                    title={selectedHost.name}
                    className="w-full h-full object-cover object-top"
                  />
                  {selectedHost.gallery && selectedHost.gallery.length > 0 && (
                    <div className="absolute bottom-3 left-3 right-3">
                      <span className="inline-block text-[11px] font-medium text-zinc-100 bg-black/75 backdrop-blur-sm px-2.5 py-1 rounded-md">
                        {selectedHost.gallery[activePhotoIndex % selectedHost.gallery.length].caption}
                      </span>
                    </div>
                  )}
                </div>

                {selectedHost.gallery && selectedHost.gallery.length > 1 && (
                  <div className="p-3 border-t border-zinc-800/80 bg-[#0C0C0F]">
                    <p className="text-[11px] text-zinc-500 mb-2 font-mono tabular-nums">
                      Studiegalleri ({activePhotoIndex + 1}/{selectedHost.gallery.length})
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {selectedHost.gallery.map((photo, idx) => (
                        <button
                          key={photo.src}
                          type="button"
                          onClick={() => setActivePhotoIndex(idx)}
                          aria-label={`Vis billede: ${photo.caption}`}
                          aria-pressed={activePhotoIndex === idx}
                          className={`relative aspect-video rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                            activePhotoIndex === idx
                              ? 'border-[#E11D48]'
                              : 'border-zinc-800 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <BroadcastImage
                            src={photo.src}
                            alt={photo.caption}
                            title={photo.caption}
                            className="w-full h-full object-cover object-top"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="md:col-span-7 p-6 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-[#E11D48] tabular-nums mb-1">
                        CH {selectedHost.channelNumber} · {selectedHost.channelName}
                      </p>
                      <h3
                        id="host-modal-title"
                        className="font-display text-2xl font-bold text-white"
                      >
                        {selectedHost.name}
                      </h3>
                      <p className="text-xs text-zinc-300 mt-1">
                        {selectedHost.role}
                        {selectedHost.department ? ` · ${selectedHost.department}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedHost(null)}
                      aria-label="Luk værtsprofil"
                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="mt-4 pt-4 border-t border-zinc-800 space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                      <div>
                        <p className="text-xs text-zinc-500">Fast udsendelse</p>
                        <p className="text-sm font-semibold text-white mt-0.5">
                          {selectedHost.signatureShow}
                        </p>
                      </div>
                      {(selectedHost.latestRelease || selectedHost.instagram || selectedHost.youtubeUrl) && (
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
                          {selectedHost.latestRelease && (
                            <span>
                              Udgivelse:{' '}
                              <strong className="text-zinc-100 font-semibold">
                                “{selectedHost.latestRelease}”
                              </strong>
                            </span>
                          )}
                          {selectedHost.latestRelease && (selectedHost.instagram || selectedHost.youtubeUrl) && (
                            <span aria-hidden="true" className="text-zinc-600">
                              ·
                            </span>
                          )}
                          {selectedHost.instagram && (
                            <a
                              href={`https://instagram.com/${selectedHost.instagram.replace(/^@/, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-zinc-200 hover:text-white underline underline-offset-4 decoration-zinc-600"
                            >
                              {selectedHost.instagram}
                            </a>
                          )}
                          {selectedHost.instagram && selectedHost.youtubeUrl && (
                            <span aria-hidden="true" className="text-zinc-600">
                              ·
                            </span>
                          )}
                          {selectedHost.youtubeUrl && (
                            <a
                              href={selectedHost.youtubeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-zinc-200 hover:text-white underline underline-offset-4 decoration-zinc-600"
                            >
                              @JacobiMusicDK (YouTube)
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="text-sm text-zinc-300 leading-relaxed">
                      {selectedHost.about ?? selectedHost.bio}
                    </p>

                    {selectedHost.motto && (
                      <blockquote className="py-3 border-y border-zinc-800/80 text-sm italic text-zinc-200 leading-relaxed">
                        {selectedHost.motto}
                      </blockquote>
                    )}

                    {selectedHost.responsibilities && selectedHost.responsibilities.length > 0 && (
                      <div className="pt-3 border-t border-zinc-800/80">
                        <h4 className="font-display text-xs font-bold text-white mb-2">
                          Ansvarsområder
                        </h4>
                        <ul className="space-y-1.5 text-xs text-zinc-400 leading-relaxed">
                          {selectedHost.responsibilities.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <span aria-hidden="true" className="text-zinc-600 mt-0.5">
                                –
                              </span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {selectedHost.skills && selectedHost.skills.length > 0 && (
                      <div className="pt-3 border-t border-zinc-800/80">
                        <h4 className="font-display text-xs font-bold text-white mb-2">
                          Kompetencer & styrker
                        </h4>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                          {selectedHost.skills.join(' · ')}
                        </p>
                      </div>
                    )}

                    {selectedHost.vision && (
                      <div className="pt-3 border-t border-zinc-800/80">
                        <h4 className="font-display text-xs font-bold text-white mb-1.5">
                          Vision
                        </h4>
                        <p className="text-xs text-zinc-300 leading-relaxed">
                          {selectedHost.vision}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onTuneChannel(selectedHost.channelId);
                      setSelectedHost(null);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Radio className="w-4 h-4" aria-hidden="true" />
                    <span>Se {selectedHost.channelName}</span>
                  </button>
                  <a
                    href={selectedHost.profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <span>jacobimusic.com</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
