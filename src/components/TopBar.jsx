import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  X,
  Menu,
  Home,
  Library,
  Heart,
  Plus,
  LogIn,
  LogOut,
  Cloud,
  CloudOff,
  Loader2,
  ChevronDown,
  Clock,
} from 'lucide-react';

export default function TopBar({
  searchQuery,
  onSearchChange,
  onSubmitSearch,
  searchHistory = [],
  onSelectSearchHistory,
  onRemoveSearchHistory,
  onClearSearchHistory,
  activeView,
  onNavigate,
  onOpenMobileMenu,
  onCreatePlaylist,
  user,
  syncStatus, // 'idle' | 'syncing' | 'synced' | 'error'
  syncError,
  onOpenAuth,
  onSignOut,
}) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const menuRef = useRef(null);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setHistoryOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const displayUsername =
    user?.user_metadata?.username ||
    user?.user_metadata?.full_name ||
    (user?.email || '').replace(/@mymusic\.local$/i, '').split('@')[0] ||
    'Account';
  const userInitial = displayUsername.charAt(0).toUpperCase();

  const showHistoryDropdown =
    historyOpen && !searchQuery.trim() && searchHistory.length > 0;

  return (
    <header className="sticky top-0 z-20 bg-[#121212]/90 backdrop-blur-md border-b border-white/5 px-3 sm:px-6 py-3">
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Mobile Sidebar Toggle */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="md:hidden p-2 rounded-full bg-[#1E1E1E] text-white hover:bg-[#282828] transition-colors shrink-0 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Search Bar at the Top of Main Content + Recent Searches Dropdown */}
        <div ref={searchBoxRef} className="relative flex-1 max-w-xl min-w-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchQuery.trim()) {
                onSubmitSearch?.(searchQuery.trim());
                setHistoryOpen(false);
              }
            }}
          >
            <Search className="w-4 h-4 text-[#B3B3B3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setHistoryOpen(true)}
              onClick={() => setHistoryOpen(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (!e.target.value.trim()) setHistoryOpen(true);
              }}
              placeholder="Search songs, artists, or genres..."
              aria-label="Search songs, artists, or genres"
              className="w-full bg-[#242424] hover:bg-[#2A2A2A] focus:bg-[#2A2A2A] text-sm text-white placeholder-[#B3B3B3] rounded-full pl-10 pr-9 py-2.5 border border-transparent focus:border-white/30 outline-none transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setHistoryOpen(true);
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B3B3B3] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* Recent Searches Dropdown (shown when search bar is clicked while empty) */}
          {showHistoryDropdown && (
            <div
              role="listbox"
              aria-label="Recent searches"
              className="absolute left-0 right-0 mt-2 bg-[#1E1E1E] border border-white/10 rounded-xl shadow-2xl overflow-hidden z-40"
            >
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#B3B3B3]">
                  Recent Searches
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClearSearchHistory?.();
                    setHistoryOpen(false);
                  }}
                  className="text-[11px] font-semibold text-[#1DB954] hover:text-[#1ED760] hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <ul className="max-h-72 overflow-y-auto py-1">
                {searchHistory.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 px-2 py-0.5 hover:bg-white/5 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSearchHistory?.(item);
                        setHistoryOpen(false);
                      }}
                      className="flex items-center gap-2.5 flex-1 min-w-0 px-2 py-1.5 text-left text-sm text-white cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#B3B3B3] shrink-0" />
                      <span className="truncate">{item}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveSearchHistory?.(item);
                      }}
                      aria-label={`Remove "${item}" from recent searches`}
                      title="Remove"
                      className="p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 ml-auto shrink-0">
          <button
            type="button"
            onClick={onCreatePlaylist}
            className="hidden lg:flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1E1E1E] hover:bg-[#282828] text-xs font-semibold text-white border border-white/10 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#1DB954]" />
            <span>New Playlist</span>
          </button>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((o) => !o)}
                aria-label="Account menu"
                className="flex items-center gap-2 pl-1 pr-2.5 sm:pr-3 py-1 rounded-full bg-[#1E1E1E] hover:bg-[#282828] border border-white/10 transition-colors cursor-pointer"
              >
                <div className="relative w-7 h-7 rounded-full bg-[#1DB954] text-black font-extrabold text-xs flex items-center justify-center shrink-0">
                  {userInitial}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#1E1E1E] ${
                      syncStatus === 'error'
                        ? 'bg-red-500'
                        : syncStatus === 'syncing'
                        ? 'bg-amber-400'
                        : 'bg-[#1DB954]'
                    }`}
                  />
                </div>
                <span className="hidden sm:block text-xs font-semibold text-white max-w-[120px] truncate">
                  {displayUsername}
                </span>
                <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-[#B3B3B3]" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-[#242424] border border-white/10 rounded-xl shadow-2xl p-2 z-40">
                  <div className="px-3 py-2 border-b border-white/10">
                    <p className="text-xs font-bold text-white truncate">
                      {displayUsername}
                    </p>
                    <div className="flex items-center gap-1.5 mt-2 text-[11px]">
                      {syncStatus === 'syncing' ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
                          <span className="text-amber-300">Syncing to cloud...</span>
                        </>
                      ) : syncStatus === 'error' ? (
                        <>
                          <CloudOff className="w-3 h-3 text-red-400 shrink-0" />
                          <span className="text-red-300 truncate" title={syncError}>
                            Sync error
                          </span>
                        </>
                      ) : (
                        <>
                          <Cloud className="w-3 h-3 text-[#1DB954]" />
                          <span className="text-[#1DB954]">Cloud synced</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="pt-1 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onNavigate({ type: 'liked' });
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5 text-[#1DB954]" />
                      <span>Liked Songs</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-red-300 hover:bg-red-500/15 hover:text-red-200 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-full bg-white hover:bg-[#1DB954] text-black text-xs font-bold transition-colors shadow shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Sign In / Sign Up</span>
              <span className="sm:hidden">Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Mobile Navigation Pills */}
      <div className="flex md:hidden items-center gap-2 mt-2.5 overflow-x-auto pb-0.5 no-scrollbar">
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'search', label: 'Search', icon: Search },
          { id: 'library', label: 'Library', icon: Library },
          { id: 'liked', label: 'Liked Songs', icon: Heart },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeView.type === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate({ type: tab.id })}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#1DB954] text-black'
                  : 'bg-[#242424] text-[#B3B3B3] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
