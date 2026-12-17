export interface Session {
  userId: string;
  deviceId: string;
  email: string;
  timezone: string;
}
export interface Preferences {
  version: number;
  encouragement: boolean;
  notePreviews: boolean;
  insights: boolean;
  compliments: 'show' | 'silent' | 'off';
  zenSoundKey: string | null;
}
export interface Task {
  id: string;
  title: string;
  createdAt: string;
}
export interface Card {
  id: string;
  thresholdHours: number;
  awardedAt: string;
  seenAt: string | null;
}
export interface Page {
  limit: number;
  cursor?: string;
}
export interface Range {
  from?: string;
  to?: string;
  taskId?: string;
}
export const sounds = [
  { key: 'rain', name: 'Rain' },
  { key: 'forest', name: 'Forest' },
  { key: 'waves', name: 'Waves' },
];
export function cardView(card: Card) {
  return {
    ...card,
    message: 'You reached ' + card.thresholdHours + ' hours of recorded work.',
  };
}
