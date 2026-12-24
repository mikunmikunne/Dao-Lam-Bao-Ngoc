// From Uiverse.io by SmookyDev - https://uiverse.io/SmookyDev/witty-otter-49
// MIT License, Copyright (c) SmookyDev (SMOOKY DEV)
import React from 'react';
import {
  AlertTriangle,
  Calendar,
  HeartHandshake,
  LogIn,
  PlusCircle,
  ShoppingBag,
  Stethoscope,
} from 'lucide-react';
import { AppModule, CustomerAccount, PetProfile } from '../types/petCare';
import {
  NAV_ROUTES,
  ROUTE_MAP,
  handleClientRouteLinkClick,
} from '../config/routes';
import { PetAvatar } from './PetAvatar';

interface HeaderProps {
  activeModule: AppModule;
  onNavigate: (module: AppModule) => void;
  onEmergencyClick: () => void;
  customer: CustomerAccount | null;
  hasOwnPets: boolean;
  userPetsCount: number;
  activePet: PetProfile;
  cartCount: number;
  activeBookingsCount: number;
  onOpenCart: () => void;
  onOpenBookingHistory: () => void;
  onOpenAuthOrPets: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeModule,
  onNavigate,
  onEmergencyClick,
  customer,
  hasOwnPets,
  userPetsCount,
  activePet,
  cartCount,
  activeBookingsCount,
  onOpenCart,
  onOpenBookingHistory,
  onOpenAuthOrPets,
}) => {
  return (
    <header
      id="site-header"
      className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-[#CFECE6]"
    >
      <div
        id="header-inner"
        className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3"
      >
        {/* Brand Logo Link */}
        <a
          id="brand-home-link"
          href={ROUTE_MAP.home.path}
          aria-label="Về trang chủ Pet Health Care"
          onClick={(event) => handleClientRouteLinkClick(event, 'home', onNavigate)}
          className="flex items-center gap-2 sm:gap-2.5 text-left whitespace-nowrap shrink-0 group cursor-pointer min-w-0"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded bg-gradient-to-br from-[#0F766E] to-[#115E59] text-white flex items-center justify-center shadow-sm shadow-teal-200/70 transition-shadow duration-500 group-hover:shadow-md group-hover:shadow-teal-400/50 shrink-0"
          >
            <HeartHandshake className="w-4 h-4 sm:w-5 sm:h-5 rotate-0 transition duration-700 group-hover:duration-1000 group-hover:ease-in-out group-hover:scale-125 group-hover:-rotate-[360deg] group-hover:-translate-y-1.5 group-hover:-skew-y-12 group-hover:skew-x-12 motion-reduce:transition-none motion-reduce:group-hover:transform-none" />
          </span>
          <span className="font-display text-[15px] sm:text-xl font-bold tracking-tight text-[#102A28] inline-flex items-center gap-1.5">
            <span className="relative after:content-[''] after:scale-x-0 after:h-0.5 after:bottom-0 after:left-0 after:absolute after:origin-bottom-left after:transform after:ease-in-out after:duration-500 after:w-full group-hover:after:scale-x-100 group-hover:after:origin-bottom-left after:bg-[#0F766E]">
              Pet Health Care
            </span>
            <span
              className="hidden sm:inline-flex items-center gap-0.5 transition-transform duration-200 group-hover:scale-110"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 text-[#0F766E] animate-cat-paw-a -mt-1"
                fill="currentColor"
              >
                <ellipse cx="6.2" cy="9.2" rx="1.85" ry="2.45" transform="rotate(-18 6.2 9.2)" />
                <ellipse cx="10.2" cy="6.2" rx="1.8" ry="2.45" transform="rotate(-6 10.2 6.2)" />
                <ellipse cx="14.6" cy="6.4" rx="1.8" ry="2.45" transform="rotate(8 14.6 6.4)" />
                <ellipse cx="18.3" cy="9.6" rx="1.8" ry="2.4" transform="rotate(20 18.3 9.6)" />
                <path d="M12 10.8c-3.1 0-5.4 2.3-5.4 4.8 0 1.9 1.5 3.1 3.2 2.8.8-.1 1.5-.4 2.2-.4s1.4.3 2.2.4c1.7.3 3.2-.9 3.2-2.8 0-2.5-2.3-4.8-5.4-4.8Z" />
              </svg>
              <svg
                viewBox="0 0 24 24"
                className="w-3.5 h-3.5 text-[#10B981] animate-cat-paw-b mt-1.5"
                fill="currentColor"
              >
                <ellipse cx="6.2" cy="9.2" rx="1.85" ry="2.45" transform="rotate(-18 6.2 9.2)" />
                <ellipse cx="10.2" cy="6.2" rx="1.8" ry="2.45" transform="rotate(-6 10.2 6.2)" />
                <ellipse cx="14.6" cy="6.4" rx="1.8" ry="2.45" transform="rotate(8 14.6 6.4)" />
                <ellipse cx="18.3" cy="9.6" rx="1.8" ry="2.4" transform="rotate(20 18.3 9.6)" />
                <path d="M12 10.8c-3.1 0-5.4 2.3-5.4 4.8 0 1.9 1.5 3.1 3.2 2.8.8-.1 1.5-.4 2.2-.4s1.4.3 2.2.4c1.7.3 3.2-.9 3.2-2.8 0-2.5-2.3-4.8-5.4-4.8Z" />
              </svg>
            </span>
          </span>
        </a>

        {/* Desktop Primary Navigation */}
        <nav
          id="primary-navigation"
          className="hidden md:flex items-center gap-4 lg:gap-6"
          aria-label="Điều hướng chính"
        >
          {NAV_ROUTES.map((route) => {
            const active = activeModule === route.id;
            return (
              <a
                key={route.id}
                id={`nav-link-${route.id}`}
                href={route.path}
                aria-current={active ? 'page' : undefined}
                onClick={(event) => handleClientRouteLinkClick(event, route.id, onNavigate)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0F766E] font-semibold'
                    : 'text-[#4E6B68] hover:text-[#102A28]'
                }`}
              >
                {route.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 bottom-0 h-0.5 bg-[#0F766E] rounded-full"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Header Actions */}
        <div
          id="header-actions"
          role="group"
          aria-label="Tác vụ tài khoản, lịch đặt, giỏ hàng và hỗ trợ khẩn cấp"
          className="flex items-center gap-1.5 sm:gap-3 shrink-0"
        >
          {!customer ? (
            <button
              id="header-login-button"
              name="open-auth-modal"
              type="button"
              aria-label="Đăng ký hoặc đăng nhập tài khoản"
              onClick={onOpenAuthOrPets}
              className="hidden sm:flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#BFEAE0] bg-[#E8F8F4] hover:bg-[#D5F3EB] hover:border-[#0F766E] text-xs sm:text-sm font-semibold text-[#102A28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
              <span>Đăng ký / Đăng nhập</span>
            </button>
          ) : !hasOwnPets ? (
            <button
              id="header-add-pet-button"
              name="open-pet-onboarding"
              type="button"
              aria-label={`Tài khoản ${customer.displayName} — Nhập thông tin thú cưng của bạn`}
              title={`Tài khoản ${customer.displayName} — Nhập thông tin thú cưng của bạn`}
              onClick={onOpenAuthOrPets}
              className="hidden sm:flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#BFEAE0] bg-[#E8F8F4] hover:bg-[#D5F3EB] hover:border-[#0F766E] text-xs sm:text-sm font-semibold text-[#102A28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
              <span>Nhập thông tin thú cưng</span>
            </button>
          ) : (
            <button
              id="header-active-pet-button"
              name="switch-pet-or-account"
              type="button"
              aria-label={`Đang chọn bé ${activePet.name}. Nhấn để chuyển hồ sơ thú cưng hoặc quản lý tài khoản`}
              title="Chuyển hồ sơ thú cưng & Quản lý tài khoản"
              onClick={onOpenAuthOrPets}
              className="hidden sm:flex items-center gap-2 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#BFEAE0] bg-[#E8F8F4] hover:bg-[#D5F3EB] hover:border-[#0F766E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PetAvatar
                variant={activePet.avatarVariant}
                species={activePet.species}
                avatarUrl={activePet.avatarUrl}
                avatarSrcSet={activePet.avatarSrcSet}
                avatarSizes="24px"
                alt={`Ảnh ${activePet.name}`}
                size={24}
              />
              <span className="text-xs font-semibold text-[#102A28] max-w-[110px] truncate">
                {activePet.name}
              </span>
              {userPetsCount > 1 && (
                <span className="text-[11px] font-medium text-[#4E6B68] tabular-nums">
                  ({userPetsCount})
                </span>
              )}
            </button>
          )}

          <button
            id="header-booking-history-button"
            name="open-booking-history"
            type="button"
            onClick={onOpenBookingHistory}
            title="Xem lại lịch đã đặt"
            aria-label={`Xem lại lịch đã đặt (${activeBookingsCount} lịch đang đặt)`}
            className="relative min-w-[34px] min-h-[34px] sm:min-w-[40px] sm:min-h-[40px] px-1.5 sm:px-2.5 rounded-lg sm:rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] flex items-center justify-center text-[#102A28] transition-colors cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            {activeBookingsCount > 0 && (
              <span className="ml-1 sm:ml-1.5 text-[11px] sm:text-xs font-bold text-[#C2410C] tabular-nums">
                {activeBookingsCount}
              </span>
            )}
          </button>

          <button
            id="header-cart-button"
            name="open-shopping-cart"
            type="button"
            onClick={onOpenCart}
            title="Giỏ hàng"
            aria-label={`Giỏ hàng (${cartCount} sản phẩm)`}
            className="relative min-w-[34px] min-h-[34px] sm:min-w-[40px] sm:min-h-[40px] px-1.5 sm:px-2.5 rounded-lg sm:rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] flex items-center justify-center text-[#102A28] transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            {cartCount > 0 && (
              <span className="ml-1 sm:ml-1.5 text-[11px] sm:text-xs font-bold text-[#0F766E] tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          <button
            id="header-emergency-247-button"
            name="open-emergency-booking"
            type="button"
            onClick={onEmergencyClick}
            aria-label="Đặt bác sĩ thú y hỗ trợ khẩn cấp 24/7"
            className="min-h-[34px] sm:min-h-[40px] px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#C81E2B] hover:bg-[#A81622] text-white text-[11px] sm:text-sm font-semibold flex items-center gap-1 sm:gap-1.5 shadow-sm shadow-red-200 transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer animate-emergency-blink"
          >
            <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">24/7</span>
            <span className="hidden sm:inline">Hỗ trợ 24/7</span>
          </button>
        </div>
      </div>

      {/* Mobile Compact Navigation Row */}
      <nav
        id="mobile-navigation"
        aria-label="Điều hướng di động"
        className="md:hidden border-t border-[#CFECE6] bg-white/95 px-1.5 py-1 flex items-center justify-between gap-0.5 overflow-x-auto"
      >
        {NAV_ROUTES.map((route) => {
          const active = activeModule === route.id;
          return (
            <a
              key={route.id}
              id={`mobile-nav-link-${route.id}`}
              href={route.path}
              aria-current={active ? 'page' : undefined}
              onClick={(event) => handleClientRouteLinkClick(event, route.id, onNavigate)}
              className={`min-h-[34px] px-1.5 sm:px-2.5 py-1 rounded-lg text-[10.5px] sm:text-xs font-medium inline-flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active ? 'bg-[#E6F8F4] text-[#0F766E] font-bold' : 'text-[#4E6B68]'
              }`}
            >
              {route.mobileLabel}
            </a>
          );
        })}
        <button
          id="mobile-account-button"
          name="mobile-open-auth-or-pets"
          type="button"
          aria-label={
            !customer
              ? 'Đăng nhập tài khoản'
              : !hasOwnPets
                ? 'Nhập thông tin thú cưng'
                : `Chuyển hồ sơ thú cưng ${activePet.name}`
          }
          onClick={onOpenAuthOrPets}
          className="min-h-[34px] px-1.5 sm:px-2.5 py-1 rounded-lg flex items-center gap-1 text-[10.5px] sm:text-xs font-semibold text-[#102A28] bg-[#F2FBF8] border border-[#DCEBDD] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {!customer ? (
            <>
              <LogIn className="w-3 h-3 text-[#0F766E] shrink-0" aria-hidden="true" />
              <span>Đăng nhập</span>
            </>
          ) : !hasOwnPets ? (
            <>
              <PlusCircle className="w-3 h-3 text-[#0F766E] shrink-0" aria-hidden="true" />
              <span>Nhập bé</span>
            </>
          ) : (
            <>
              <Stethoscope className="w-3 h-3 text-[#0F766E] shrink-0" aria-hidden="true" />
              <span className="max-w-[52px] truncate">{activePet.name}</span>
            </>
          )}
        </button>
      </nav>
    </header>
  );
};
