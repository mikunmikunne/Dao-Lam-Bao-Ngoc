import React from 'react';
import {
  BookingQuickSearch,
  BookingRecord,
  CustomerAccount,
  PetProfile,
  ServiceProvider,
} from '../types/petCare';
import { BookingModule } from '../components/BookingModule';

interface BookingPageProps {
  customer?: CustomerAccount | null;
  providers: ServiceProvider[];
  pets: PetProfile[];
  activePetId: string;
  bookings: BookingRecord[];
  emergencyMode: boolean;
  onToggleEmergencyMode: (value: boolean) => void;
  prefilledSymptom: string;
  onClearPrefilledSymptom: () => void;
  onCreateBooking: (
    booking: Omit<BookingRecord, 'id' | 'createdAt'>,
  ) => Promise<BookingRecord> | BookingRecord;
  onCancelBooking?: (bookingId: string) => Promise<void> | void;
  onCancelAllBookings?: (bookingIds: string[]) => Promise<void> | void;
  openHistoryKey?: number;
  bookingPreset?: (BookingQuickSearch & { key: number }) | null;
  onOpenAuthOrPets?: () => void;
  onShowToast: (msg: string, tone?: 'success' | 'info' | 'urgent') => void;
}

export const BookingPage: React.FC<BookingPageProps> = (props) => {
  return (
    <section id="booking-page" aria-label="Đặt lịch bác sĩ thú y và người trông giữ tại nhà">
      <BookingModule {...props} />
    </section>
  );
};

export default BookingPage;
