import { AppModule } from '../types/petCare';

export const CANONICAL_ORIGIN = 'https://pethealthcare.ai.studio';

export interface AppRouteConfig {
  id: AppModule;
  path: string;
  label: string;
  mobileLabel: string;
  footerLabel: string;
  title: string;
  description: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

export const ROUTE_MAP: Record<AppModule, AppRouteConfig> = {
  home: {
    id: 'home',
    path: '/',
    label: 'Trang chủ',
    mobileLabel: 'Trang chủ',
    footerLabel: 'Trang chủ Pet Health Care',
    title: 'Pet Health Care — Chăm Sóc Sức Khỏe Thú Cưng Toàn Diện',
    description:
      'Đặt bác sĩ thú y & người trông giữ tại nhà 24/7, quản lý hồ sơ sức khỏe đa thú cưng, hỏi trợ lý Mèo Hồng AI và thử phụ kiện 3D xoay 360°.',
    changefreq: 'daily',
    priority: '1.0',
  },
  booking: {
    id: 'booking',
    path: '/dat-lich',
    label: 'Đặt lịch',
    mobileLabel: 'Đặt lịch',
    footerLabel: 'Đặt lịch Bác sĩ & Trông giữ 24/7',
    title: 'Đặt Lịch Bác Sĩ Thú Y & Trông Giữ Tại Nhà 24/7 | Pet Health Care',
    description:
      'Đặt lịch tiêm phòng, khám bệnh, cấp cứu thú y 24/7 và người trông giữ tại nhà ở TP.HCM với bảng giá công khai minh bạch.',
    changefreq: 'daily',
    priority: '0.9',
  },
  profiles: {
    id: 'profiles',
    path: '/ho-so-thu-cung',
    label: 'Hồ sơ bé',
    mobileLabel: 'Hồ sơ',
    footerLabel: 'Hồ sơ sức khỏe & Lịch nhắc tiêm',
    title: 'Hồ Sơ Sức Khỏe & Lịch Nhắc Tiêm Phòng Thú Cưng | Pet Health Care',
    description:
      'Quản lý hồ sơ đa thú cưng, nhật ký ăn uống 1 chạm, cân nặng và lịch nhắc tiêm phòng, tẩy giun tự động.',
    changefreq: 'weekly',
    priority: '0.8',
  },
  shop3d: {
    id: 'shop3d',
    path: '/thu-do-3d',
    label: 'Thử đồ 3D',
    mobileLabel: 'Thử 3D',
    footerLabel: 'Thử phụ kiện 3D trực quan',
    title: 'Phòng Thử Đồ & Phụ Kiện Thú Cưng 3D | Pet Health Care',
    description:
      'Phòng thử phụ kiện 3D xoay 360° cho chó mèo với gợi ý size theo cân nặng, chiều cao và quản lý đơn hàng nhanh chóng.',
    changefreq: 'weekly',
    priority: '0.8',
  },
  petcat: {
    id: 'petcat',
    path: '/vuot-meo-nhan-thuong',
    label: 'Vuốt mèo nhận thưởng',
    mobileLabel: 'Vuốt mèo',
    footerLabel: 'Vuốt mèo tích điểm giảm giá',
    title: 'Vuốt Mèo Nhận Thưởng Giảm Giá | Pet Health Care',
    description:
      'Thư giãn cùng bé mèo trắng đáng yêu, tương tác vuốt ve mỗi ngày để tích điểm giảm giá trực tiếp khi mua phụ kiện.',
    changefreq: 'weekly',
    priority: '0.7',
  },
};

export const NAV_ROUTES: AppRouteConfig[] = [
  ROUTE_MAP.home,
  ROUTE_MAP.booking,
  ROUTE_MAP.profiles,
  ROUTE_MAP.shop3d,
  ROUTE_MAP.petcat,
];

const PATH_TO_MODULE = new Map<string, AppModule>(
  NAV_ROUTES.map((route) => [route.path, route.id]),
);

function normalizePathname(rawPathname: string): string {
  const clean = (rawPathname || '/').split('?')[0].split('#')[0].trim();
  if (!clean || clean === '/') return '/';
  return clean.replace(/\/+$/, '').toLowerCase() || '/';
}

export function isKnownRoutePathname(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return PATH_TO_MODULE.has(normalized);
}

export function getModuleFromPathname(pathname: string): AppModule {
  const normalized = normalizePathname(pathname);
  return PATH_TO_MODULE.get(normalized) ?? 'home';
}

function upsertMetaTag(
  selector: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string,
) {
  let tag = document.head.querySelector<HTMLMetaElement>(selector);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function syncDocumentRouteMetadata(module: AppModule) {
  if (typeof document === 'undefined') return;
  const route = ROUTE_MAP[module] ?? ROUTE_MAP.home;
  const canonicalUrl = `${CANONICAL_ORIGIN}${route.path}`;

  document.title = route.title;
  upsertMetaTag('meta[name="description"]', 'name', 'description', route.description);
  upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', route.title);
  upsertMetaTag('meta[property="og:description"]', 'property', 'og:description', route.description);
  upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', route.title);
  upsertMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', route.description);
  upsertCanonicalLink(canonicalUrl);
}

export function handleClientRouteLinkClick(
  event: React.MouseEvent<HTMLAnchorElement>,
  module: AppModule,
  onNavigate: (module: AppModule) => void,
) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  event.preventDefault();
  onNavigate(module);
}
