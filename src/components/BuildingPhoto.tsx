import { useState } from 'react';
import { Building } from '../types';

interface BuildingPhotoProps {
  building: Building;
  className?: string;
  iconSizeClass?: string;
}

export function BuildingPhoto({
  building,
  className = 'w-11 h-11 rounded-sm object-cover shrink-0',
  iconSizeClass = 'text-title-md',
}: BuildingPhotoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (building.photo && !imgFailed) {
    return (
      <img
        src={building.photo}
        alt={`${building.name} exterior`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={className}
      />
    );
  }

  const toneClasses =
    building.status === 'closed'
      ? 'bg-status-closed-container text-on-status-closed-container'
      : building.status === 'event'
        ? 'bg-status-event-container text-on-status-event-container'
        : 'bg-light-secondary-container text-light-on-secondary-container';

  return (
    <div
      className={`${className} ${toneClasses} flex items-center justify-center`}
      aria-label={`${building.name} icon`}
    >
      <span className={`material-symbols-outlined ${iconSizeClass}`} aria-hidden="true">
        {building.icon}
      </span>
    </div>
  );
}
