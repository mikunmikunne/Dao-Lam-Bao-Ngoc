import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, ZoomIn } from 'lucide-react';
import { PetProfile, ServiceProvider } from '../types/petCare';

export const PetAvatar: React.FC<{
  variant: PetProfile['avatarVariant'];
  species?: 'cat' | 'dog';
  avatarUrl?: string;
  avatarSrcSet?: string;
  avatarSizes?: string;
  alt?: string;
  size?: number;
  roundedClass?: string;
  className?: string;
}> = ({
  variant,
  species = 'cat',
  avatarUrl,
  avatarSrcSet,
  avatarSizes,
  alt = 'Ảnh hồ sơ thú cưng',
  size = 48,
  roundedClass = 'rounded-full',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        srcSet={avatarSrcSet}
        sizes={avatarSrcSet ? avatarSizes || `${size}px` : undefined}
        alt={alt}
        width={size}
        height={size}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className={`shrink-0 object-cover bg-[#F4FBF9] ${roundedClass} ${className}`}
      />
    );
  }

  const effectiveVariant =
    variant === 'default_pet' ? (species === 'dog' ? 'golden_dog' : 'calico') : variant;

  if (effectiveVariant === 'golden_dog') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <circle cx="32" cy="32" r="32" fill="#FFF3D6" />
        <ellipse cx="14" cy="34" rx="7" ry="13" transform="rotate(14 14 34)" fill="#C97E24" />
        <ellipse cx="50" cy="34" rx="7" ry="13" transform="rotate(-14 50 34)" fill="#C97E24" />
        <circle cx="32" cy="32" r="18" fill="#E8A838" />
        <ellipse cx="32" cy="38" rx="10" ry="8" fill="#FFF5DF" />
        <circle cx="25" cy="28" r="2.6" fill="#2B2D42" />
        <circle cx="39" cy="28" r="2.6" fill="#2B2D42" />
        <circle cx="26" cy="27" r="0.9" fill="#FFFFFF" />
        <circle cx="40" cy="27" r="0.9" fill="#FFFFFF" />
        <ellipse cx="32" cy="35" rx="4" ry="3" fill="#2B2D42" />
        <path
          d="M28 40C29.5 42 34.5 42 36 40"
          stroke="#2B2D42"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse cx="32" cy="43" rx="2.5" ry="2.8" fill="#FF758F" />
      </svg>
    );
  }

  if (effectiveVariant === 'gray_cat') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <circle cx="32" cy="32" r="32" fill="#EDF2F4" />
        <path d="M15 26L17 11L28 19Z" fill="#7D889E" />
        <path d="M49 26L47 11L36 19Z" fill="#7D889E" />
        <path d="M18 24L19 15L25 20Z" fill="#FFB3C1" />
        <path d="M46 24L45 15L39 20Z" fill="#FFB3C1" />
        <ellipse cx="32" cy="35" rx="20" ry="17" fill="#8D99AE" />
        <ellipse cx="32" cy="40" rx="10" ry="6.5" fill="#F8FAFC" />
        <circle cx="19" cy="37" r="3" fill="#FFB3C1" opacity="0.65" />
        <circle cx="45" cy="37" r="3" fill="#FFB3C1" opacity="0.65" />
        <circle cx="24" cy="31" r="3" fill="#2B2D42" />
        <circle cx="40" cy="31" r="3" fill="#2B2D42" />
        <circle cx="25" cy="30" r="1" fill="#FFFFFF" />
        <circle cx="41" cy="30" r="1" fill="#FFFFFF" />
        <polygon points="32,38 29,35 35,35" fill="#FF8FA3" />
        <path
          d="M29 40.5C30.5 42 33.5 42 35 40.5"
          stroke="#2B2D42"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Calico cat (Bé Bi)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="32" fill="#FFF0E0" />
      <path d="M16 26L18 11L29 19Z" fill="#FF9F43" />
      <path d="M48 26L46 11L35 19Z" fill="#2B2D42" />
      <path d="M19 23L20 15L26 20Z" fill="#FFB3C1" />
      <path d="M45 23L44 15L38 20Z" fill="#FFB3C1" />
      <circle cx="32" cy="34" r="17" fill="#FFFFFF" />
      <path d="M16 29C18 22 24 18 29 18C26 25 23 30 16 32Z" fill="#FF9F43" />
      <path d="M48 29C46 22 41 19 37 19C39 24 43 29 48 31Z" fill="#2B2D42" />
      <circle cx="25" cy="32" r="2.7" fill="#2B2D42" />
      <circle cx="39" cy="32" r="2.7" fill="#2B2D42" />
      <circle cx="25.8" cy="31" r="0.9" fill="#FFFFFF" />
      <circle cx="39.8" cy="31" r="0.9" fill="#FFFFFF" />
      <circle cx="20" cy="37" r="2.6" fill="#FFB3C1" opacity="0.7" />
      <circle cx="44" cy="37" r="2.6" fill="#FFB3C1" opacity="0.7" />
      <polygon points="32,38 29.5,35.5 34.5,35.5" fill="#FF8FA3" />
      <path
        d="M29 41C30.5 42.5 33.5 42.5 35 41"
        stroke="#2B2D42"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
};

export const ProviderAvatar: React.FC<{
  provider: Pick<
    ServiceProvider,
    'role' | 'avatarUrl' | 'avatarColor' | 'avatarHair' | 'avatarAccent' | 'name'
  > &
    Partial<Pick<ServiceProvider, 'title' | 'verified' | 'experienceYears'>>;
  size?: number;
  enableHoverZoom?: boolean;
}> = ({ provider, size = 68, enableHoverZoom = true }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [zoomRect, setZoomRect] = useState<{
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const updateZoomPosition = () => {
    if (!enableHoverZoom || !containerRef.current || typeof window === 'undefined') return;
    const rect = containerRef.current.getBoundingClientRect();
    const previewWidth = 248;
    const previewHeight = 330;
    const gap = 14;

    let left = rect.right + gap;
    if (left + previewWidth > window.innerWidth - 12) {
      left = rect.left - previewWidth - gap;
    }
    if (left < 12) {
      left = Math.max(12, Math.min(window.innerWidth - previewWidth - 12, rect.left));
    }

    let top = rect.top - 12;
    if (top + previewHeight > window.innerHeight - 12) {
      top = window.innerHeight - previewHeight - 12;
    }
    if (top < 12) {
      top = 12;
    }

    setZoomRect({ left, top, width: previewWidth });
  };

  useEffect(() => {
    if (!zoomRect) return;
    const handleScrollOrResize = () => setZoomRect(null);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [zoomRect]);

  if (provider.avatarUrl && !imgFailed) {
    return (
      <>
        <div
          ref={containerRef}
          tabIndex={enableHoverZoom ? 0 : undefined}
          onMouseEnter={updateZoomPosition}
          onFocus={updateZoomPosition}
          onMouseLeave={() => setZoomRect(null)}
          onBlur={() => setZoomRect(null)}
          style={{ width: size, height: Math.round(size * 1.15) }}
          title={enableHoverZoom ? 'Di chuột để phóng to ảnh hồ sơ' : undefined}
          className={`group/avatar relative shrink-0 rounded-md overflow-hidden border-2 bg-[#F4FBF9] shadow-sm transition-all duration-200 ${
            enableHoverZoom
              ? 'border-[#CFECE6] hover:border-[#0F766E] hover:scale-105 hover:shadow-md cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#0F766E]'
              : 'border-[#CFECE6]'
          }`}
        >
          <img
            src={provider.avatarUrl}
            alt={`Ảnh thẻ ${provider.name}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top transition-transform duration-300 group-hover/avatar:scale-105"
          />
          {enableHoverZoom && (
            <span
              aria-hidden="true"
              className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-white/90 text-[#0F766E] shadow-sm flex items-center justify-center opacity-85 group-hover/avatar:opacity-100 group-hover/avatar:bg-[#0F766E] group-hover/avatar:text-white transition-colors"
            >
              <ZoomIn className="w-3 h-3" />
            </span>
          )}
        </div>

        {enableHoverZoom &&
          zoomRect &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              role="tooltip"
              style={{
                left: `${zoomRect.left}px`,
                top: `${zoomRect.top}px`,
                width: `${zoomRect.width}px`,
              }}
              className="pointer-events-none fixed z-[70] rounded-md bg-white border-2 border-[#CFECE6] p-2.5 shadow-2xl shadow-teal-900/20 animate-[heroTitleEnter_0.18s_ease-out_both]"
            >
              <div className="w-full h-64 rounded-md overflow-hidden bg-[#F4FBF9] border border-[#E2F4EF]">
                <img
                  src={provider.avatarUrl}
                  alt={`Ảnh lớn hồ sơ ${provider.name}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="mt-2 px-1">
                <div className="flex items-center justify-between gap-1.5">
                  <p className="font-display text-sm font-bold text-[#102A28] truncate">
                    {provider.name}
                  </p>
                  {provider.verified && (
                    <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0" />
                  )}
                </div>
                <p className="text-[11px] font-medium text-[#0F766E] truncate mt-0.5">
                  {provider.title ||
                    (provider.role === 'vet' ? 'Bác sĩ Thú y' : 'Chuyên viên chăm sóc')}
                </p>
                {typeof provider.experienceYears === 'number' && (
                  <p className="text-[11px] text-[#4E6B68] mt-0.5">
                    {provider.experienceYears} năm kinh nghiệm · Đã xác minh hồ sơ
                  </p>
                )}
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  }

  const isFemale =
    provider.name.includes('Vy') ||
    provider.name.includes('Hân') ||
    provider.name.includes('Linh') ||
    provider.name.includes('Mai') ||
    provider.name.includes('Nhi');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      className="shrink-0 rounded border border-[#CFECE6]"
      aria-hidden="true"
    >
      <rect width="72" height="72" rx="18" fill={provider.avatarColor} />
      <path
        d="M14 72C14 57 23 50 36 50C49 50 58 57 58 72Z"
        fill={provider.role === 'vet' ? '#FFFFFF' : provider.avatarAccent}
      />
      {provider.role === 'vet' && (
        <path
          d="M28 52L36 62L44 52"
          stroke={provider.avatarAccent}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {provider.role === 'vet' && (
        <path
          d="M25 53C25 60 30 65 36 65C42 65 47 60 47 53"
          stroke="#2B2D42"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      {isFemale && <circle cx="36" cy="31" r="17" fill={provider.avatarHair} />}
      <rect x="31" y="42" width="10" height="10" rx="4" fill="#F7D1B5" />
      <circle cx="36" cy="32" r="13.5" fill="#FDE0C8" />
      <path
        d={
          isFemale
            ? 'M22 30C22 20 30 16 36 16C42 16 50 20 50 30C45 25 39 24 36 24C31 24 27 26 22 30Z'
            : 'M22 29C22 19 28 15 36 15C44 15 50 19 50 29C47 24 42 22 36 22C30 22 25 24 22 29Z'
        }
        fill={provider.avatarHair}
      />
      <circle cx="31" cy="32" r="1.7" fill="#2B2D42" />
      <circle cx="41" cy="32" r="1.7" fill="#2B2D42" />
      <path
        d="M32 38C34 40 38 40 40 38"
        stroke="#C46D5E"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="27" cy="35" r="2.2" fill="#FF9F9F" opacity="0.5" />
      <circle cx="45" cy="35" r="2.2" fill="#FF9F9F" opacity="0.5" />
    </svg>
  );
};
