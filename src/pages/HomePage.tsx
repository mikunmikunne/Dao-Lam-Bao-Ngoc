import React from 'react';
import { AppModule, BookingQuickSearch } from '../types/petCare';
import { HomeIntentHub } from '../components/HomeIntentHub';

interface HomePageProps {
  hasOwnPets: boolean;
  petsCount: number;
  onSelectModule: (module: AppModule) => void;
  onQuickNavigateBooking: (search: BookingQuickSearch) => void;
  onOpenEmergencyBooking: () => void;
  onOpenMascotChat: () => void;
}

export const HomePage: React.FC<HomePageProps> = (props) => {
  return (
    <section id="home-page" aria-label="Trang chủ Pet Health Care">
      <HomeIntentHub {...props} />
    </section>
  );
};

export default HomePage;
