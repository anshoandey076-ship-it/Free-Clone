export const INITIAL_PLAYLISTS = [
  {
    id: 'pl-1',
    name: 'My Favorites',
    description: 'Save songs from live search or trending hits here.',
    accent: '#1ED760',
    songIds: [],
  },
];

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}




