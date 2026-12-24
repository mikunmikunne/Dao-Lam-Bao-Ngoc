import React from 'react';
import { Clock, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { AppModule } from '../types/petCare';
import { NAV_ROUTES, handleClientRouteLinkClick } from '../config/routes';

interface SiteFooterProps {
  activeModule: AppModule;
  onNavigate: (module: AppModule) => void;
}

const FOOTER_SERVICE_ROUTES = NAV_ROUTES.filter((route) => route.id !== 'home');

export const SiteFooter: React.FC<SiteFooterProps> = ({ activeModule, onNavigate }) => {
  return (
    <footer
      id="site-footer"
      aria-label="Thông tin liên hệ và sơ đồ dịch vụ Pet Health Care"
      className="border-t border-[#E2EFEA] bg-white py-8 px-4 sm:px-6 mb-14 sm:mb-0"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 text-sm text-[#4E6B68]">
          {/* Brand & Accreditation */}
          <section
            id="footer-brand"
            aria-label="Giới thiệu Pet Health Care"
            className="md:col-span-4 space-y-3"
          >
            <p className="font-display text-base sm:text-lg font-extrabold text-[#102A28]">
              Pet Health Care
            </p>
            <p className="text-sm leading-relaxed">
              Hệ thống Bác sĩ Thú y &amp; Chuyên viên Chăm sóc thú cưng tại nhà hàng đầu TP.HCM. Phục vụ tận tâm 24/7 với quy trình vô trùng, thuốc nguyên tem và bảo quản lạnh chuẩn y khoa.
            </p>
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1.5 rounded">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Giấy phép hành nghề Thú y số 0482/CN-TYHCM</span>
            </p>
          </section>

          {/* Contact Info */}
          <section
            id="footer-contact"
            aria-label="Thông tin liên hệ và trụ sở"
            className="md:col-span-5 space-y-3"
          >
            <p className="font-display text-base sm:text-lg font-extrabold text-[#102A28]">
              Thông tin liên hệ &amp; Trụ sở
            </p>
            <ul className="space-y-2.5 text-sm leading-relaxed">
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                <span>
                  Hotline &amp; Zalo 24/7:{' '}
                  <a
                    id="footer-hotline-link"
                    href="tel:0907416315"
                    className="font-bold text-[#102A28] hover:text-[#0F766E] transition-colors"
                  >
                    0907 416 315
                  </a>
                </span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                <span>
                  Email hỗ trợ:{' '}
                  <a
                    id="footer-email-link"
                    href="mailto:ngocdlb@uef.edu.vn"
                    className="font-semibold text-[#102A28] hover:text-[#0F766E] transition-colors"
                  >
                    ngocdlb@uef.edu.vn
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Trụ sở chính: 141–145 Điện Biên Phủ, P.15, Q. Bình Thạnh, TP. Hồ Chí Minh
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Khám &amp; Tiêm tại nhà: 07:00 – 21:30 · Cấp cứu Thú y tận nơi: 24/7 (cả Lễ, Tết)
                </span>
              </li>
            </ul>
          </section>

          {/* Quick Service Navigation matching sitemap */}
          <nav
            id="footer-services-nav"
            aria-label="Liên kết dịch vụ nổi bật"
            className="md:col-span-3 space-y-3"
          >
            <p className="font-display text-base sm:text-lg font-extrabold text-[#102A28]">
              Dịch vụ nổi bật
            </p>
            <div className="flex flex-col items-start gap-2.5 text-sm leading-relaxed">
              {FOOTER_SERVICE_ROUTES.map((route) => {
                const isActive = activeModule === route.id;
                return (
                  <a
                    key={route.id}
                    id={`footer-link-${route.id}`}
                    href={route.path}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(event) => handleClientRouteLinkClick(event, route.id, onNavigate)}
                    className={`w-full text-left font-medium transition-colors ${
                      isActive ? 'text-[#0F766E] font-semibold' : 'hover:text-[#0F766E]'
                    }`}
                  >
                    {route.footerLabel}
                  </a>
                );
              })}
            </div>
          </nav>
        </div>

        <div
          id="footer-copyright"
          className="pt-4 border-t border-[#E2F4EF] flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-[#4E6B68]"
        >
          <p>© 2026 Pet Health Care · Chăm sóc sức khỏe thú cưng tận tâm tại nhà.</p>
          <p>Chi nhánh hỗ trợ: Bình Thạnh · Quận 1 · Quận 3 · Phú Nhuận · Thủ Đức</p>
        </div>
      </div>
    </footer>
  );
};
