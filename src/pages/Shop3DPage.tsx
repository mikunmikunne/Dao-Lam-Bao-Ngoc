import React from 'react';
import {
  DetailedShippingAddress,
  PetModelBreed,
  PetProfile,
  PetSize,
  ProductItem,
  ShopOrderItem,
  ShopOrderRecord,
  ShopOrderStatus,
} from '../types/petCare';
import { Shop3DModule } from '../components/Shop3DModule';

interface Shop3DPageProps {
  products: ProductItem[];
  activePet: PetProfile;
  rewardBalanceVnd: number;
  orders: ShopOrderRecord[];
  openOrdersKey?: number;
  onLookupOrders: (query: string) => Promise<ShopOrderRecord[]>;
  onUpdateOrderStatus: (orderCode: string, status: ShopOrderStatus) => Promise<void>;
  onUpdateOrderAddress: (
    orderCode: string,
    address: DetailedShippingAddress,
    phone?: string,
  ) => Promise<void>;
  onReorderItems: (items: ShopOrderItem[]) => void;
  onOpenPetCat: () => void;
  onAddToCart: (product: ProductItem, size: PetSize, fittedOn: PetModelBreed) => void;
  onOpenCart: () => void;
  cartCount: number;
}

export const Shop3DPage: React.FC<Shop3DPageProps> = (props) => {
  return (
    <section id="shop-3d-page" aria-label="Phòng thử đồ và phụ kiện thú cưng 3D">
      <Shop3DModule {...props} />
    </section>
  );
};

export default Shop3DPage;
