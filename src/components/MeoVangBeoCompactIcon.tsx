import React from 'react';
import pinkCatFace2dSrc from '../assets/images/pink_cat_face_2d_opt.webp';

export const MeoVangBeoCompactIcon: React.FC<{
  facingRight?: boolean;
  size?: number;
}> = ({ facingRight = true, size = 40 }) => {
  const isSmall = size <= 28;
  return (
    <img
      src={pinkCatFace2dSrc}
      alt="Trợ lý Mèo Hồng AI"
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={`${isSmall ? 'w-6 h-6' : 'w-10 h-10'} object-contain select-none`}
      style={{
        transform: facingRight ? 'scaleX(1)' : 'scaleX(-1)',
      }}
    />
  );
};
