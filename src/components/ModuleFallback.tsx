import React, { memo } from 'react';

export const ModuleFallback: React.FC = memo(() => (
  <div
    id="route-loading-fallback"
    role="status"
    aria-live="polite"
    className="max-w-7xl mx-auto px-4 sm:px-6 py-16 flex items-center justify-center"
  >
    <div className="px-5 py-3 rounded-md border border-[#CFECE6] bg-[#F6FCFA] text-sm font-semibold text-[#0F766E]">
      Đang tải nội dung...
    </div>
  </div>
));

ModuleFallback.displayName = 'ModuleFallback';
