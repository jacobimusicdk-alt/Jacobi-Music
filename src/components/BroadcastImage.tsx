import { useState } from 'react';
import { Tv } from 'lucide-react';

interface BroadcastImageProps {
  src: string;
  alt: string;
  title?: string;
  className?: string;
}

export function BroadcastImage({ src, alt, title, className = '' }: BroadcastImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 text-zinc-400 p-6 ${className}`}
      >
        <Tv className="w-7 h-7 text-zinc-600 mb-2" aria-hidden="true" />
        <span className="text-xs font-medium text-zinc-400 text-center line-clamp-2">
          {title || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
