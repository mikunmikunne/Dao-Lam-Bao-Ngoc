import { ChatMessage, PetProfile } from '../types/petCare';
import { formatNowTime } from './formatters';

export function isForbiddenPayosTopic(rawInput: string): boolean {
  const compact = rawInput
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
  return compact.includes('payos');
}

export function createInitialChatMessages(activePet?: PetProfile): ChatMessage[] {
  return [
    {
      id: 'msg-welcome',
      sender: 'cat',
      text: activePet
        ? `Meow! Mình là Mèo Hồng. Mình đang thấy hồ sơ của **${activePet.name}** (${activePet.breed}, ${activePet.ageLabel}). Bé đang có dấu hiệu gì cần mình sàng lọc không?`
        : 'Meow! Mình là trợ lý Mèo Hồng. Bé cưng nhà bạn đang có dấu hiệu gì lạ? Chọn nhanh câu hỏi bên dưới hoặc nhắn cho mình nhé!',
      timestamp: formatNowTime(),
    },
  ];
}
