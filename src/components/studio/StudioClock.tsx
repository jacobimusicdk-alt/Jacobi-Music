import { useEffect, useState } from 'react';

function formatStudioTime(date: Date): string {
  try {
    return date.toLocaleTimeString('en-GB', {
      timeZone: 'Europe/Copenhagen',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
}

interface StudioClockProps {
  className?: string;
  showZone?: boolean;
}

export function StudioClock({ className = '', showZone = true }: StudioClockProps) {
  const [timeStr, setTimeStr] = useState<string>(() => formatStudioTime(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeStr(formatStudioTime(new Date()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className={`font-mono tabular-nums whitespace-nowrap ${className}`}>
      {timeStr}
      {showZone ? ' CET' : ''}
    </span>
  );
}
