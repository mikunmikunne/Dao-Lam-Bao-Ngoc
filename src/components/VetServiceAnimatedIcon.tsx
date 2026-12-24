import React from 'react';
import vaccineIconSrc from '../assets/images/icon_vaccine_opt.webp';
import checkupIconSrc from '../assets/images/icon_checkup_opt.webp';

export type VetAnimatedIconVariant = 'vaccine' | 'checkup';

interface VetServiceAnimatedIconProps {
  variant: VetAnimatedIconVariant;
  className?: string;
  alt?: string;
}

/**
 * Shared colorful animated 3D clay icon used across booking cards, modal toggles,
 * home hub, and health profile so vaccine & check-up visuals stay 100% synchronized.
 */
export const VetServiceAnimatedIcon: React.FC<VetServiceAnimatedIconProps> = ({
  variant,
  className = 'w-10 h-10 sm:w-12 sm:h-12',
  alt,
}) => {
  const isVaccine = variant === 'vaccine';
  return (
    <img
      src={isVaccine ? vaccineIconSrc : checkupIconSrc}
      alt={alt ?? (isVaccine ? 'Biểu tượng tiêm phòng' : 'Biểu tượng khám bệnh')}
      width={208}
      height={208}
      decoding="async"
      referrerPolicy="no-referrer"
      className={`object-contain select-none pointer-events-none shrink-0 drop-shadow-[0_3px_6px_rgba(15,118,110,0.18)] ${
        isVaccine ? 'phc-icon-vaccine' : 'phc-icon-checkup'
      } ${className}`}
    />
  );
};
