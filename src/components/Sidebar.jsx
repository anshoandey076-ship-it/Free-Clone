import React from 'react';
import {
  Home,
  Search,
  Library,
  Heart,
  Plus,
  ListMusic,
  Music2,
  X,
} from 'lucide-react';

export default function Sidebar({
  activeView,
  onNavigate,
  playlists,
  likedCount,
  onCreatePlaylist,
  mobileOpen,
  onCloseMobile,
}) {
  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'library', label: 'Library', icon: Library },
  ];

  const handleNav = (view) => {
    onNavigate(view);
    if (onCloseMobile) onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full gap-2 select-none">
      {/* Primary Navigation Card */}
      <div className="bg-[#181818] rounded-xl p-3 border border-white/5">
        <div className="flex items-center justify-between px-3 py-2 mb-2">
          <button
            type="button"
            onClick={() => handleNav({ type: 'home' })}
            className="flex items-center gap-2.5 text-left group cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-[#1DB954] flex items-center justify-center shadow-lg shadow-[#1DB954]/20 group-hover:scale-105 transition-transform">
              <Music2 className="w-4 h-4 text-black stroke-[2.5]" />
            </div>
            <span className="font-bold text-lg tracking-tight text-white">
              Spotify<span className="text-[#1DB954]">.</span>
            </span>
          </button>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="md:hidden p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView.type === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav({ type: item.id })}
                className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#282828] text-white'
                    : 'text-[#B3B3B3] hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${isActive ? 'text-[#1DB954]' : ''}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Library: Liked Songs + Created Playlists */}
      <div className="bg-[#181818] rounded-xl p-3 border border-white/5 flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-2 py-1.5 mb-2">
          <button
            type="button"
            onClick={() => handleNav({ type: 'library' })}
            className="flex items-center gap-2 text-sm font-bold text-[#B3B3B3] hover:text-white transition-colors cursor-pointer"
          >
            <Library className="w-5 h-5" />
            <span>Your Library</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onCreatePlaylist();
              if (onCloseMobile) onCloseMobile();
            }}
            title="Create playlist"
            aria-label="Create playlist"
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-[#282828] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          {/* Liked Songs */}
          <button
            type="button"
            onClick={() => handleNav({ type: 'liked' })}
            className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors cursor-pointer ${
              activeView.type === 'liked'
                ? 'bg-[#282828] text-white'
                : 'hover:bg-white/5 text-[#B3B3B3] hover:text-white'
            }`}
          >
            <div className="w-11 h-11 rounded-md bg-gradient-to-br from-[#450af5] to-[#c4efd9] flex items-center justify-center shrink-0 shadow">
              <Heart className="w-5 h-5 text-white fill-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p
                className={`text-sm font-semibold truncate ${
                  activeView.type === 'liked' ? 'text-[#1DB954]' : 'text-white'
                }`}
              >
                Liked Songs
              </p>
              <p className="text-xs text-[#B3B3B3] truncate">
                Playlist · {likedCount} {likedCount === 1 ? 'song' : 'songs'}
              </p>
            </div>
          </button>

          {/* Created Playlists Header */}
          <div className="pt-3 pb-1 px-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#B3B3B3]">
              Created Playlists
            </span>
            <button
              type="button"
              onClick={() => {
                onCreatePlaylist();
                if (onCloseMobile) onCloseMobile();
              }}
              className="text-[11px] font-semibold text-[#1DB954] hover:underline cursor-pointer"
            >
              + New
            </button>
          </div>

          {playlists.length === 0 ? (
            <div className="px-2 py-4 text-xs text-[#B3B3B3]">
              No playlists yet. Click + New to create one.
            </div>
          ) : (
            playlists.map((pl) => {
              const isSelected =
                activeView.type === 'playlist' && activeView.id === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => handleNav({ type: 'playlist', id: pl.id })}
                  className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#282828] text-white'
                      : 'hover:bg-white/5 text-[#B3B3B3] hover:text-white'
                  }`}
                >
                  <div
                    className="w-11 h-11 rounded-md flex items-center justify-center shrink-0 border border-white/10"
                    style={{
                      background: `linear-gradient(135deg, ${pl.accent || '#1DB954'}33, #121212)`,
                    }}
                  >
                    <ListMusic
                      className="w-5 h-5"
                      style={{ color: pl.accent || '#1DB954' }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-semibold truncate ${
                        isSelected ? 'text-[#1DB954]' : 'text-white'
                      }`}
                    >
                      {pl.name}
                    </p>
                    <p className="text-xs text-[#B3B3B3] truncate">
                      Playlist · {pl.songIds.length}{' '}
                      {pl.songIds.length === 1 ? 'song' : 'songs'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col h-full p-2 pr-0 bg-black">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-76 max-w-[85vw] h-full bg-black p-2">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
