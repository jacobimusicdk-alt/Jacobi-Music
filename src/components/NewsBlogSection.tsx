import { Fragment, ReactNode, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Check, FileEdit, Share2, X } from 'lucide-react';
import { JACOBI_BASE_URL, NewsArticle } from '../data/stationData';
import { BroadcastImage } from './BroadcastImage';

interface NewsBlogSectionProps {
  articles: NewsArticle[];
  isAdmin: boolean;
  onOpenAdminModal: () => void;
}

const CATEGORIES = ['Alle', 'Hitliste', 'Studie-nyt', 'Artist Spotlight', 'Nyheder'] as const;

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic text-zinc-200">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function SafeMarkdownView({ content }: { content: string }) {
  const blocks = content.split(/\n\n+/);

  return (
    <div className="space-y-4 text-sm sm:text-base text-zinc-300 leading-relaxed">
      {blocks.map((block, index) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={index} className="font-display text-lg font-bold text-white pt-2">
              {renderInlineMarkdown(trimmed.slice(4))}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={index} className="font-display text-xl font-bold text-white pt-3">
              {renderInlineMarkdown(trimmed.slice(3))}
            </h3>
          );
        }

        const lines = trimmed.split('\n').map((l) => l.trim());
        if (lines.every((l) => l.startsWith('- '))) {
          return (
            <ul key={index} className="space-y-2 pl-5 list-disc marker:text-[#E11D48]">
              {lines.map((line, li) => (
                <li key={li}>{renderInlineMarkdown(line.slice(2))}</li>
              ))}
            </ul>
          );
        }
        if (lines.every((l) => /^\d+\.\s/.test(l))) {
          return (
            <ol key={index} className="space-y-2 pl-5 list-decimal marker:text-zinc-400">
              {lines.map((line, li) => (
                <li key={li}>{renderInlineMarkdown(line.replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          );
        }

        return <p key={index}>{renderInlineMarkdown(trimmed)}</p>;
      })}
    </div>
  );
}

export function NewsBlogSection({
  articles,
  isAdmin,
  onOpenAdminModal,
}: NewsBlogSectionProps) {
  const [activeCategory, setActiveCategory] = useState<string>('Alle');
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedArticle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedArticle(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedArticle]);

  const publishedArticles = useMemo(
    () => articles.filter((a) => a.status === 'published'),
    [articles]
  );

  const filteredArticles = useMemo(() => {
    if (activeCategory === 'Alle') return publishedArticles;
    return publishedArticles.filter((a) => a.category === activeCategory);
  }, [publishedArticles, activeCategory]);

  const handleCopyArticleLink = async (article: NewsArticle) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#news/${article.slug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedSlug(article.slug);
      window.setTimeout(() => setCopiedSlug(null), 2500);
    } catch {
      setCopiedSlug(article.slug);
      window.setTimeout(() => setCopiedSlug(null), 2500);
    }
  };

  return (
    <section id="nyheder" className="py-12 lg:py-16 border-b border-zinc-800/80">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-medium text-zinc-400 mb-1.5">
              Redaktionen · jacobimusic.com/news & /blog
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Nyheder & værtsblog
            </h2>
            <p className="text-sm text-zinc-400 mt-1.5 max-w-2xl">
              Ugens officielle hitliste-opgørelser, studiehistorier og artist-spotlights skrevet
              direkte af værterne på Jacobi Music TV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdminModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Redaktion & mandags-kørsel</span>
              </button>
            )}

            <a
              href={`${JACOBI_BASE_URL}/news`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors whitespace-nowrap"
            >
              <span>Alle artikler på jacobimusic.com</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-1 p-1 bg-[#121215] border border-zinc-800/80 rounded-xl w-fit max-w-full overflow-x-auto mb-8">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setActiveCategory(category)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeCategory === category
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Editorial Grid */}
        {filteredArticles.length === 0 ? (
          <div className="bg-[#121215] border border-zinc-800/80 rounded-2xl p-10 text-center">
            <p className="text-base font-medium text-white">Ingen artikler i denne kategori endnu</p>
            <button
              type="button"
              onClick={() => setActiveCategory('Alle')}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer"
            >
              Vis alle artikler
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredArticles.map((article, idx) => {
              const isLead = idx === 0 && activeCategory === 'Alle';
              return (
                <article
                  key={article.id}
                  className={`group bg-[#121215] border border-zinc-800/80 hover:border-zinc-700 rounded-2xl overflow-hidden flex flex-col transition-colors ${
                    isLead ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedArticle(article)}
                    className="relative block text-left w-full overflow-hidden bg-black cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
                  >
                    <div className={isLead ? 'aspect-[16/9]' : 'aspect-[4/3]'}>
                      <BroadcastImage
                        src={article.coverImageUrl}
                        alt={article.title}
                        title={article.title}
                        className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-zinc-200">
                      <span className="font-medium">
                        {article.category}
                        {article.weekId ? ` · ${article.weekId}` : ''}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-300">
                        {article.publishedLabel}
                      </span>
                    </div>
                  </button>

                  <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between gap-4">
                    <div>
                      <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                        <button
                          type="button"
                          onClick={() => setSelectedArticle(article)}
                          className="text-left hover:text-zinc-200 transition-colors cursor-pointer"
                        >
                          {article.title}
                        </button>
                      </h3>
                      <p className="text-sm text-zinc-400 mt-2 line-clamp-3 leading-relaxed">
                        {article.excerpt}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-zinc-800/80 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {article.hostAvatarUrl && (
                          <div className="w-7 h-7 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 shrink-0">
                            <BroadcastImage
                              src={article.hostAvatarUrl}
                              alt={article.hostName}
                              title={article.hostName}
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                        )}
                        <span className="text-xs font-medium text-zinc-300 truncate">
                          Af {article.hostName}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedArticle(article)}
                        className="text-xs font-semibold text-white hover:text-[#E11D48] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Læs artikel →
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Article Reader Lightbox Modal */}
      {selectedArticle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="article-reader-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-sm"
          onClick={() => setSelectedArticle(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#121215] border border-zinc-800 rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/9] bg-black">
              <BroadcastImage
                src={selectedArticle.coverImageUrl}
                alt={selectedArticle.title}
                title={selectedArticle.title}
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121215] via-black/35 to-black/30" />
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                aria-label="Luk artikel"
                className="absolute top-4 right-4 inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/75 text-white hover:bg-black transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="absolute bottom-5 left-6 right-6">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300 mb-2">
                  <span className="font-semibold text-[#E11D48]">{selectedArticle.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedArticle.publishedLabel}</span>
                  {selectedArticle.weekId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{selectedArticle.weekId}</span>
                    </>
                  )}
                </div>
                <h3
                  id="article-reader-title"
                  className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight"
                >
                  {selectedArticle.title}
                </h3>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {/* Author Strip + Share */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-zinc-800">
                <div className="flex items-center gap-3">
                  {selectedArticle.hostAvatarUrl && (
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border border-zinc-700 shrink-0">
                      <BroadcastImage
                        src={selectedArticle.hostAvatarUrl}
                        alt={selectedArticle.hostName}
                        title={selectedArticle.hostName}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-semibold text-white">{selectedArticle.hostName}</p>
                    <p className="text-xs text-zinc-400 font-mono">/news/{selectedArticle.slug}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyArticleLink(selectedArticle)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors cursor-pointer"
                >
                  {copiedSlug === selectedArticle.slug ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Link kopieret</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Del artikel</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-base text-zinc-200 font-medium leading-relaxed">
                {selectedArticle.excerpt}
              </p>

              <SafeMarkdownView content={selectedArticle.contentMarkdown} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
