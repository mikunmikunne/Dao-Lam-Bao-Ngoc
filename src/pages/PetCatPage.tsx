import React from 'react';
import { PetRewardState } from '../types/petCare';
import { PetTheCat3DModule } from '../components/PetTheCat3DModule';

interface PetCatPageProps {
  rewardState: PetRewardState;
  onSyncStrokes: (strokesDelta: number) => Promise<{
    unlockedMilestones: number;
    unlockedVnd: number;
  }>;
  onOpenCart: () => void;
  cartCount: number;
  onShowToast: (msg: string, tone?: 'success' | 'info' | 'urgent') => void;
}

export const PetCatPage: React.FC<PetCatPageProps> = (props) => {
  return (
    <section id="pet-cat-page" aria-label="Trò chơi vuốt mèo nhận thưởng giảm giá">
      <PetTheCat3DModule {...props} />
    </section>
  );
};

export default PetCatPage;
