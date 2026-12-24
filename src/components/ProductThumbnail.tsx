import React from 'react';
import { AccessoryId, ProductItem } from '../types/petCare';

interface ProductThumbnailProps {
  product: Pick<ProductItem, 'id' | 'name' | 'imageUrl' | 'accentColor'>;
  className?: string;
  imgClassName?: string;
}

const FallbackProductArt: React.FC<{ id: AccessoryId; name: string }> = ({
  id,
  name,
}) => {
  if (id === 'collar_reflective_sport') {
    return (
      <svg
        viewBox="0 0 320 240"
        className="w-full h-full"
        role="img"
        aria-label={name}
      >
        <defs>
          <linearGradient id="sportBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FAF0E8" />
            <stop offset="100%" stopColor="#F3E2D8" />
          </linearGradient>
          <linearGradient id="tealCollar" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0F4C81" />
            <stop offset="55%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#0369A1" />
          </linearGradient>
          <linearGradient id="glowStrip" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#A5F3FC" />
            <stop offset="50%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#67E8F9" />
          </linearGradient>
        </defs>
        <rect width="320" height="240" fill="url(#sportBg)" />
        <ellipse cx="160" cy="192" rx="95" ry="18" fill="#D6C2B5" opacity="0.5" />
        {/* Sporty collar ring */}
        <ellipse
          cx="155"
          cy="118"
          rx="82"
          ry="56"
          fill="none"
          stroke="url(#tealCollar)"
          strokeWidth="26"
        />
        <ellipse
          cx="155"
          cy="118"
          rx="82"
          ry="56"
          fill="none"
          stroke="url(#glowStrip)"
          strokeWidth="7"
          strokeDasharray="10 4"
          opacity="0.92"
        />
        {/* Quick release buckle */}
        <rect
          x="218"
          y="96"
          width="34"
          height="42"
          rx="7"
          fill="#1E293B"
          stroke="#475569"
          strokeWidth="2"
        />
        <rect x="225" y="106" width="20" height="22" rx="3" fill="#334155" />
        {/* Metal D-ring */}
        <path
          d="M142 172 C142 192, 168 192, 168 172 Z"
          fill="none"
          stroke="#94A3B8"
          strokeWidth="5.5"
        />
        <circle cx="155" cy="196" r="10" fill="#38BDF8" opacity="0.28" />
        <circle cx="155" cy="196" r="6" fill="#0284C7" />
      </svg>
    );
  }

  if (id === 'shirt_linen_summer') {
    return (
      <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label={name}>
        <defs>
          <linearGradient id="linenBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F8F3EC" />
            <stop offset="100%" stopColor="#ECE3D5" />
          </linearGradient>
          <linearGradient id="linenShirt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFCF7" />
            <stop offset="100%" stopColor="#EFE5D5" />
          </linearGradient>
        </defs>
        <rect width="320" height="240" fill="url(#linenBg)" />
        <ellipse cx="160" cy="200" rx="88" ry="15" fill="#C9BCA8" opacity="0.45" />
        <path
          d="M110 66 L76 106 L104 128 L112 108 L112 192 L208 192 L208 108 L216 128 L244 106 L210 66 L186 58 Q160 72 134 58 Z"
          fill="url(#linenShirt)"
          stroke="#D7C9B4"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M134 58 Q160 78 186 58 L182 74 Q160 88 138 74 Z" fill="#F5EEE2" stroke="#D7C9B4" strokeWidth="2" />
        <line x1="160" y1="78" x2="160" y2="190" stroke="#DDD0BC" strokeWidth="2" />
        <circle cx="160" cy="100" r="4.5" fill="#A67C52" />
        <circle cx="160" cy="128" r="4.5" fill="#A67C52" />
        <circle cx="160" cy="156" r="4.5" fill="#A67C52" />
        <rect x="172" y="102" width="24" height="24" rx="4" fill="#F6F0E6" stroke="#D7C9B4" strokeWidth="1.5" />
      </svg>
    );
  }

  if (id === 'sweater_cable_emerald') {
    return (
      <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label={name}>
        <defs>
          <linearGradient id="emeraldBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EFF7F4" />
            <stop offset="100%" stopColor="#DCECE6" />
          </linearGradient>
          <linearGradient id="knitEmerald" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#148F84" />
            <stop offset="100%" stopColor="#0B5751" />
          </linearGradient>
        </defs>
        <rect width="320" height="240" fill="url(#emeraldBg)" />
        <ellipse cx="160" cy="202" rx="90" ry="15" fill="#8FB5AB" opacity="0.4" />
        <path
          d="M112 64 L78 118 L104 134 L114 114 L114 192 L206 192 L206 114 L216 134 L242 118 L208 64 L184 52 L136 52 Z"
          fill="url(#knitEmerald)"
          stroke="#0A4742"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="134" y="42" width="52" height="24" rx="10" fill="#138278" stroke="#0B5751" strokeWidth="2" />
        {/* Cable knit braided lines */}
        <path d="M138 78 Q144 96 138 114 Q144 132 138 150 Q144 168 138 184" fill="none" stroke="#6EE7B7" strokeWidth="3" opacity="0.35" strokeLinecap="round" />
        <path d="M160 74 Q168 94 160 114 Q168 134 160 154 Q168 172 160 184" fill="none" stroke="#A7F3D0" strokeWidth="3.5" opacity="0.42" strokeLinecap="round" />
        <path d="M182 78 Q188 96 182 114 Q188 132 182 150 Q188 168 182 184" fill="none" stroke="#6EE7B7" strokeWidth="3" opacity="0.35" strokeLinecap="round" />
        <rect x="114" y="182" width="92" height="12" rx="4" fill="#0A4A44" />
      </svg>
    );
  }

  if (id === 'cape_velvet_midautumn') {
    return (
      <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label={name}>
        <defs>
          <linearGradient id="capeBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FBF4EC" />
            <stop offset="100%" stopColor="#F0E2D3" />
          </linearGradient>
          <linearGradient id="velvetRed" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B91C1C" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </linearGradient>
        </defs>
        <rect width="320" height="240" fill="url(#capeBg)" />
        <ellipse cx="160" cy="200" rx="100" ry="15" fill="#C9B29E" opacity="0.48" />
        <path
          d="M128 58 Q160 44 192 58 L244 186 Q160 206 76 186 Z"
          fill="url(#velvetRed)"
          stroke="#681414"
          strokeWidth="2"
        />
        <path d="M128 58 Q160 76 192 58" fill="none" stroke="#FBBF24" strokeWidth="5" strokeLinecap="round" />
        <path d="M78 184 Q160 204 242 184" fill="none" stroke="#FBBF24" strokeWidth="3.5" opacity="0.85" />
        {/* Moon crest emblem */}
        <circle cx="160" cy="132" r="20" fill="#FBBF24" opacity="0.92" />
        <circle cx="168" cy="126" r="16" fill="#991B1B" />
        <circle cx="160" cy="68" r="7" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.5" />
        <line x1="160" y1="75" x2="152" y2="96" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="160" y1="75" x2="168" y2="96" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (id === 'collar_pearl_velvet') {
    return (
      <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label={name}>
        <defs>
          <linearGradient id="pearlBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FAF5EF" />
            <stop offset="100%" stopColor="#EFE5D8" />
          </linearGradient>
          <linearGradient id="goldClasp" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>
        <rect width="320" height="240" fill="url(#pearlBg)" />
        <ellipse cx="160" cy="194" rx="92" ry="15" fill="#C9BAAB" opacity="0.48" />
        <ellipse cx="160" cy="116" rx="82" ry="52" fill="none" stroke="#1E293B" strokeWidth="22" />
        <ellipse cx="160" cy="116" rx="82" ry="52" fill="none" stroke="#FFFDF8" strokeWidth="10" strokeDasharray="0.1 16" strokeLinecap="round" />
        {/* Gold heart lock charm */}
        <rect x="144" y="156" width="32" height="22" rx="6" fill="url(#goldClasp)" stroke="#92400E" strokeWidth="1.5" />
        <circle cx="160" cy="186" r="11" fill="#FFFDF8" stroke="#D4AF37" strokeWidth="3" />
      </svg>
    );
  }

  // leash_retractable
  return (
    <svg
      viewBox="0 0 320 240"
      className="w-full h-full"
      role="img"
      aria-label={name}
    >
      <defs>
        <linearGradient id="leashBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FAF0E8" />
          <stop offset="100%" stopColor="#F5E4DA" />
        </linearGradient>
        <linearGradient id="handleBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF8B42" />
          <stop offset="100%" stopColor="#E65C1A" />
        </linearGradient>
      </defs>
      <rect width="320" height="240" fill="url(#leashBg)" />
      <ellipse cx="160" cy="198" rx="102" ry="16" fill="#D6C2B5" opacity="0.5" />
      {/* Extending walking cord */}
      <path
        d="M174 118 C222 118, 250 156, 206 176 C170 192, 232 196, 262 162"
        fill="none"
        stroke="#FF7A2F"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Carabiner hook */}
      <path
        d="M262 152 C274 140, 286 150, 276 164 C270 172, 258 166, 262 152 Z"
        fill="none"
        stroke="#64748B"
        strokeWidth="4.5"
      />
      {/* Ergonomic Retractable Case */}
      <path
        d="M66 130 C66 78, 114 54, 158 64 C194 72, 206 104, 198 134 C190 162, 162 178, 128 176 L86 176 C70 176, 66 154, 66 130 Z"
        fill="url(#handleBody)"
      />
      {/* Cream inner handle grip cutout */}
      <rect x="86" y="106" width="38" height="50" rx="18" fill="#FAF0E8" />
      {/* Cream faceplate */}
      <circle cx="152" cy="116" r="32" fill="#FFF7F2" opacity="0.92" />
      <circle cx="152" cy="116" r="14" fill="#FF7A2F" opacity="0.22" />
      {/* 1-touch brake button */}
      <rect x="136" y="55" width="30" height="12" rx="6" fill="#2B2D42" />
    </svg>
  );
};

export const ProductThumbnail: React.FC<ProductThumbnailProps> = ({
  product,
  className = '',
  imgClassName = '',
}) => {
  if (product.imageUrl) {
    return (
      <div className={`overflow-hidden bg-[#F4FBF9] ${className}`}>
        <img
          src={product.imageUrl}
          alt={product.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#F4FBF9] ${className}`}>
      <FallbackProductArt id={product.id} name={product.name} />
    </div>
  );
};
