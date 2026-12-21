import { useState } from 'react';
import { coverUrl } from '../lib/api';
import type { Track } from '../types';
import { Icon } from './Icon';

export function CoverArt({
  track,
  size = 'md',
  className = '',
  active = false,
  playing = false,
}: {
  track?: Track | null;
  size?: 'sm' | 'md' | 'lg' | 'full';
  className?: string;
  active?: boolean;
  playing?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const dim =
    size === 'sm' ? 'h-11 w-11 rounded-2xl' :
    size === 'md' ? 'h-14 w-14 rounded-2xl' :
    size === 'lg' ? 'h-36 w-36 rounded-3xl sm:h-48 sm:w-48' :
    'h-full w-full rounded-3xl';

  const showImg = track?.hasCover && !failed;
  return (
    <div className={`cv-placeholder relative shrink-0 overflow-hidden ${dim} ${className}`}>
      {showImg ? (
        <img
          src={coverUrl(track.id)}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-mut/70">
          <Icon name="note" size={size === 'lg' || size === 'full' ? 42 : 20} />
        </div>
      )}
      {active && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-white backdrop-blur-[2px]">
          <span className={`eq-bars ${playing ? 'on' : ''}`}>
            <i /><i /><i />
          </span>
        </div>
      )}
    </div>
  );
}
