import { Globe } from 'lucide-react';
import type { HostSocialLinks } from '../types/studio';

interface PlatformLogoProps {
  platform: keyof HostSocialLinks;
  className?: string;
}

export function getPlatformBrandColor(platform: keyof HostSocialLinks): string {
  switch (platform) {
    case 'spotify':
      return '#1DB954';
    case 'apple_music':
      return '#FA243C';
    case 'youtube':
    case 'youtube_music':
      return '#FF0000';
    case 'deezer':
      return '#A238FF';
    case 'tidal':
      return '#FFFFFF';
    case 'amazon_music':
      return '#00A8E1';
    case 'pandora':
      return '#3668FF';
    case 'soundcloud':
      return '#FF5500';
    case 'instagram':
      return '#E4405F';
    case 'tiktok':
      return '#F5F5F7';
    case 'facebook':
      return '#1877F2';
    case 'x':
      return '#F5F5F7';
    case 'linkedin':
      return '#0A66C2';
    default:
      return '#A1A1A6';
  }
}

export function PlatformLogo({ platform, className = 'w-4 h-4 shrink-0' }: PlatformLogoProps) {
  switch (platform) {
    case 'spotify':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#1DB954" />
          <path
            d="M7.2 9.4c3.1-.9 6.6-.7 9.4.8"
            stroke="#0A0A0C"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M7.9 12.6c2.6-.7 5.5-.5 7.8.7"
            stroke="#0A0A0C"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M8.5 15.6c2.1-.5 4.4-.4 6.3.6"
            stroke="#0A0A0C"
            strokeWidth="1.45"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'apple_music':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="21" height="21" rx="5.2" fill="#FA243C" />
          <path
            d="M16.2 6.8v7.6a2.1 2.1 0 1 1-1.3-1.9V9.1l-4.6 1v5.7a2.1 2.1 0 1 1-1.3-1.9V8.4l7.2-1.6Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="1.5" y="4.5" width="21" height="15" rx="4.2" fill="#FF0000" />
          <path d="M10 8.9L15.6 12L10 15.1V8.9Z" fill="#FFFFFF" />
        </svg>
      );

    case 'youtube_music':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#FF0000" />
          <circle cx="12" cy="12" r="6.2" stroke="#FFFFFF" strokeWidth="1.4" />
          <path d="M10.4 9.2L15 12L10.4 14.8V9.2Z" fill="#FFFFFF" />
        </svg>
      );

    case 'deezer':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="2.5" y="13.5" width="3.4" height="5" rx="0.8" fill="#A238FF" />
          <rect x="7" y="10.5" width="3.4" height="8" rx="0.8" fill="#A238FF" />
          <rect x="11.5" y="6.5" width="3.4" height="12" rx="0.8" fill="#A238FF" />
          <rect x="16" y="12" width="3.4" height="6.5" rx="0.8" fill="#A238FF" />
        </svg>
      );

    case 'tidal':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M5.5 7.5L8.75 10.75L5.5 14L2.25 10.75L5.5 7.5ZM12 7.5L15.25 10.75L12 14L8.75 10.75L12 7.5ZM18.5 7.5L21.75 10.75L18.5 14L15.25 10.75L18.5 7.5ZM12 14L15.25 17.25L12 20.5L8.75 17.25L12 14Z" />
        </svg>
      );

    case 'amazon_music':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="21" height="21" rx="5.2" fill="#00A8E1" />
          <path
            d="M6.4 13.8c3.2 2.4 7.8 2.4 11.2 0"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M15.4 12.6L18.2 13.4L17 16"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'pandora':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="21" height="21" rx="5.2" fill="#3668FF" />
          <path
            d="M8.5 6.5h4.8c2.8 0 4.4 1.6 4.4 4.1 0 2.5-1.6 4.1-4.4 4.1h-1.8v3.1H8.5V6.5Zm3 2.5v3.2h1.5c1.1 0 1.8-.6 1.8-1.6s-.7-1.6-1.8-1.6h-1.5Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'soundcloud':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M17.6 17.2H8.8V9.6c.8-.5 1.8-.8 2.8-.8 2.5 0 4.6 1.8 5 4.2.3-.1.6-.1 1-.1 1.4 0 2.6 1 2.6 2.2 0 1.2-1.2 2.1-2.6 2.1Z"
            fill="#FF5500"
          />
          <rect x="5.9" y="10.6" width="1.6" height="6.6" rx="0.8" fill="#FF5500" />
          <rect x="3.5" y="12" width="1.5" height="5.2" rx="0.75" fill="#FF5500" />
        </svg>
      );

    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="2.8" y="2.8" width="18.4" height="18.4" rx="5.2" stroke="#E4405F" strokeWidth="2" />
          <circle cx="12" cy="12" r="4.1" stroke="#E4405F" strokeWidth="2" />
          <circle cx="17.1" cy="6.9" r="1.2" fill="#E4405F" />
        </svg>
      );

    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M16.4 3h-2.8v12.1a2.4 2.4 0 1 1-1.7-2.3V9.9a5.2 5.2 0 1 0 4.5 5.2V8.9a6.4 6.4 0 0 0 3.7 1.2V7.4a3.7 3.7 0 0 1-3.7-3.7V3Z" />
        </svg>
      );

    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="10.5" fill="#1877F2" />
          <path
            d="M13.3 18.8v-6.1h2l.3-2.4h-2.3V8.8c0-.7.2-1.2 1.2-1.2h1.2V5.5c-.2 0-.9-.1-1.8-.1-1.8 0-3 1.1-3 3.1v1.8H8.9v2.4h2v6.1h2.4Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'x':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M18.2 3.5h2.9l-6.4 7.3L22 20.5h-5.8l-4.5-6-5.2 6H3.6l6.8-7.8L3.2 3.5h5.9l4.1 5.4 5-5.4Zm-1 15.3h1.6L8.2 5.1H6.5l10.7 13.7Z" />
        </svg>
      );

    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="4" fill="#0A66C2" />
          <path
            d="M7.5 10h2.3v7.2H7.5V10Zm1.15-3.6a1.35 1.35 0 1 1 0 2.7 1.35 1.35 0 0 1 0-2.7ZM11.3 10h2.2v1c.3-.6 1.1-1.2 2.2-1.2 2.3 0 2.8 1.5 2.8 3.5v3.9h-2.3v-3.5c0-.8 0-1.9-1.2-1.9s-1.4.9-1.4 1.8v3.6h-2.3V10Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    default:
      return <Globe className={className} aria-hidden="true" />;
  }
}
