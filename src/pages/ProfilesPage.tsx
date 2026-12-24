import React from 'react';
import {
  CustomerAccount,
  HealthLogEntry,
  PetProfile,
  PetReminder,
} from '../types/petCare';
import { HealthProfileModule } from '../components/HealthProfileModule';

interface ProfilesPageProps {
  customer: CustomerAccount | null;
  hasOwnPets: boolean;
  pets: PetProfile[];
  activePetId: string;
  onSelectPet: (petId: string) => void;
  onAddPet: (pet: PetProfile) => Promise<void> | void;
  onAddHealthLog: (petId: string, log: HealthLogEntry) => Promise<void> | void;
  onToggleReminder: (petId: string, reminderId: string) => Promise<void> | void;
  onAddReminder: (petId: string, reminder: PetReminder) => Promise<void> | void;
  onAskAiAboutSymptom: (symptomText: string) => void;
  onBookVetForPet: (symptomText: string) => void;
  onOpenAuthOrPets: () => void;
  onShowToast: (msg: string, tone?: 'success' | 'info' | 'urgent') => void;
}

export const ProfilesPage: React.FC<ProfilesPageProps> = (props) => {
  return (
    <section id="profiles-page" aria-label="Hồ sơ sức khỏe và lịch tiêm phòng thú cưng">
      <HealthProfileModule {...props} />
    </section>
  );
};

export default ProfilesPage;
