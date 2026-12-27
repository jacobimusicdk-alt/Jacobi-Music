interface JacobiLogoProps {
  /** Height Tailwind class for the cropped wordmark (e.g. "h-6", "h-8", "h-12"). */
  className?: string;
  alt?: string;
}

const JACOBI_LOGO_SRC = '/assets/aistudio/Untitled_Project__1__602bbd5f.png';

/**
 * Renders the official Jacobi Music wordmark from the uploaded asset.
 * Tightly crops the square image around the horizontal wordmark and uses
 * mix-blend-lighten so the dark backdrop melts seamlessly onto dark surfaces.
 */
export function JacobiLogo({ className = 'h-7', alt = 'Jacobi Music' }: JacobiLogoProps) {
  return (
    <span
      className={`relative inline-flex items-center overflow-hidden aspect-[4.3/1] shrink-0 select-none ${className}`}
    >
      <img
        src={JACOBI_LOGO_SRC}
        alt={alt}
        draggable={false}
        className="w-full h-auto max-w-none object-contain scale-[1.18] mix-blend-lighten brightness-[0.98] contrast-[1.45] pointer-events-none"
      />
    </span>
  );
}
