import { DetailedShippingAddress } from '../types/petCare';

export interface DistrictEntry {
  name: string;
  wards: string[];
}

export interface CityEntry {
  name: string;
  districts: DistrictEntry[];
}

export const VIETNAM_ADDRESS_CATALOG: CityEntry[] = [
  {
    name: 'TP. Hồ Chí Minh',
    districts: [
      {
        name: 'Quận Bình Thạnh',
        wards: [
          'Phường 15 (Khu vực Điện Biên Phủ)',
          'Phường 1',
          'Phường 2',
          'Phường 17',
          'Phường 19',
          'Phường 21',
          'Phường 22 (Vinhomes Central Park)',
          'Phường 25',
          'Phường 26',
          'Phường 27',
        ],
      },
      {
        name: 'Quận 1',
        wards: [
          'Phường Bến Nghé',
          'Phường Bến Thành',
          'Phường Đa Kao',
          'Phường Tân Định',
          'Phường Nguyễn Thái Bình',
          'Phường Phạm Ngũ Lão',
          'Phường Cầu Ông Lãnh',
        ],
      },
      {
        name: 'Quận 3',
        wards: [
          'Phường Võ Thị Sáu',
          'Phường 1',
          'Phường 2',
          'Phường 4',
          'Phường 5',
          'Phường 9',
          'Phường 11',
        ],
      },
      {
        name: 'Quận Phú Nhuận',
        wards: [
          'Phường 1',
          'Phường 2',
          'Phường 5',
          'Phường 7',
          'Phường 9',
          'Phường 10',
          'Phường 15',
        ],
      },
      {
        name: 'TP. Thủ Đức',
        wards: [
          'Phường Thảo Điền',
          'Phường An Phú',
          'Phường An Khánh',
          'Phường Bình Thọ',
          'Phường Linh Trung',
          'Phường Hiệp Bình Chánh',
          'Phường Long Thạnh Mỹ (Vinhomes Grand Park)',
        ],
      },
      {
        name: 'Quận 7',
        wards: [
          'Phường Tân Phong (Phú Mỹ Hưng)',
          'Phường Tân Phú',
          'Phường Tân Hưng',
          'Phường Tân Quy',
          'Phường Phú Mỹ',
        ],
      },
      {
        name: 'Quận Tân Bình',
        wards: [
          'Phường 2 (Sân bay Tân Sơn Nhất)',
          'Phường 4',
          'Phường 12',
          'Phường 13',
          'Phường 14',
        ],
      },
      {
        name: 'Quận Gò Vấp',
        wards: ['Phường 1', 'Phường 5', 'Phường 7', 'Phường 10', 'Phường 16'],
      },
      {
        name: 'Quận 10',
        wards: ['Phường 1', 'Phường 4', 'Phường 12', 'Phường 14', 'Phường 15'],
      },
      {
        name: 'Quận 5',
        wards: ['Phường 1', 'Phường 4', 'Phường 7', 'Phường 11', 'Phường 14'],
      },
      {
        name: 'Quận / Huyện khác (TP.HCM)',
        wards: ['Nhập Phường / Xã cụ thể...'],
      },
    ],
  },
  {
    name: 'TP. Hà Nội',
    districts: [
      {
        name: 'Quận Hoàn Kiếm',
        wards: ['Phường Hàng Bông', 'Phường Hàng Bài', 'Phường Tràng Tiền', 'Phường Phan Chu Trinh'],
      },
      {
        name: 'Quận Ba Đình',
        wards: ['Phường Ngọc Hà', 'Phường Kim Mã', 'Phường Liễu Giai', 'Phường Giảng Võ'],
      },
      {
        name: 'Quận Cầu Giấy',
        wards: ['Phường Dịch Vọng', 'Phường Dịch Vọng Hậu', 'Phường Trung Hòa', 'Phường Nghĩa Tân'],
      },
      {
        name: 'Quận Đống Đa',
        wards: ['Phường Láng Thượng', 'Phường Ô Chợ Dừa', 'Phường Trung Liệt', 'Phường Quang Trung'],
      },
      {
        name: 'Quận Hai Bà Trưng',
        wards: ['Phường Bách Khoa', 'Phường Minh Khai', 'Phường Vĩnh Tuy (Times City)'],
      },
      {
        name: 'Quận Tây Hồ',
        wards: ['Phường Quảng An', 'Phường Xuân La', 'Phường Thụy Khuê'],
      },
    ],
  },
  {
    name: 'TP. Đà Nẵng',
    districts: [
      {
        name: 'Quận Hải Châu',
        wards: ['Phường Hải Châu I', 'Phường Thạch Thang', 'Phường Hòa Thuận Đông'],
      },
      {
        name: 'Quận Sơn Trà',
        wards: ['Phường An Hải Bắc', 'Phường Phước Mỹ', 'Phường Mân Thái'],
      },
      {
        name: 'Quận Ngũ Hành Sơn',
        wards: ['Phường Mỹ An', 'Phường Khuê Mỹ'],
      },
    ],
  },
  {
    name: 'Tỉnh Bình Dương',
    districts: [
      {
        name: 'TP. Dĩ An',
        wards: ['Phường Đông Hòa (Làng Đại học)', 'Phường Dĩ An', 'Phường Tân Đông Hiệp'],
      },
      {
        name: 'TP. Thuận An',
        wards: ['Phường Lái Thiêu', 'Phường An Phú', 'Phường Bình Hòa'],
      },
      {
        name: 'TP. Thủ Dầu Một',
        wards: ['Phường Phú Cường', 'Phường Chánh Nghĩa', 'Phường Hiệp Thành'],
      },
    ],
  },
  {
    name: 'Tỉnh Đồng Nai',
    districts: [
      {
        name: 'TP. Biên Hòa',
        wards: ['Phường Thống Nhất', 'Phường Tân Phong', 'Phường Trảng Dài', 'Phường Long Bình'],
      },
      {
        name: 'TP. Long Khánh',
        wards: ['Phường Xuân An', 'Phường Xuân Trung'],
      },
    ],
  },
  {
    name: 'TP. Cần Thơ',
    districts: [
      {
        name: 'Quận Ninh Kiều',
        wards: ['Phường Tân An', 'Phường An Nghiệp', 'Phường Xuân Khánh'],
      },
      {
        name: 'Quận Cái Răng',
        wards: ['Phường Hưng Phú', 'Phường Lê Bình'],
      },
    ],
  },
];

export function formatDetailedShippingAddress(parts: {
  city: string;
  district: string;
  ward: string;
  streetAddress: string;
  deliveryNote?: string;
}): DetailedShippingAddress {
  const city = parts.city.trim();
  const district = parts.district.trim();
  const ward = parts.ward.trim();
  const streetAddress = parts.streetAddress.trim();
  const deliveryNote = parts.deliveryNote?.trim() || undefined;
  const fullAddress = [streetAddress, ward, district, city].filter(Boolean).join(', ');
  return {
    city,
    district,
    ward,
    streetAddress,
    ...(deliveryNote ? { deliveryNote } : {}),
    fullAddress,
  };
}

export function parseInitialAddressParts(raw?: string): {
  city: string;
  district: string;
  ward: string;
  streetAddress: string;
} {
  const defaultCity = VIETNAM_ADDRESS_CATALOG[0];
  const defaultDistrict = defaultCity.districts[0];
  const defaultWard = defaultDistrict.wards[0];

  if (!raw || !raw.trim()) {
    return {
      city: defaultCity.name,
      district: defaultDistrict.name,
      ward: defaultWard,
      streetAddress: '141 Điện Biên Phủ',
    };
  }

  const trimmed = raw.trim();
  const matchedCity =
    VIETNAM_ADDRESS_CATALOG.find((c) => trimmed.toLowerCase().includes(c.name.toLowerCase())) ||
    defaultCity;
  const matchedDistrict =
    matchedCity.districts.find((d) =>
      trimmed.toLowerCase().includes(d.name.replace('Quận ', '').toLowerCase()),
    ) || matchedCity.districts[0];
  const matchedWard =
    matchedDistrict.wards.find((w) =>
      trimmed.toLowerCase().includes(w.split(' (')[0].toLowerCase()),
    ) || matchedDistrict.wards[0];

  return {
    city: matchedCity.name,
    district: matchedDistrict.name,
    ward: matchedWard,
    streetAddress: trimmed,
  };
}
