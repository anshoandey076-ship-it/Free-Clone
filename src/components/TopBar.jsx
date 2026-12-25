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
  ChevronLeft,
  ChevronRight,
  Clock,
  Settings,
  HelpCircle,
  AudioLines,
  Bookmark,
} from 'lucide-react';

export default function TopBar({
  searchQuery,
  searchInputRef,
  onSearchChange,
  onSubmitSearch,
  searchHistory = [],
  onSelectSearchHistory,
  onRemoveSearchHistory,
  onClearSearchHistory,
  activeView,
  onNavigate,
  canGoBack = false,
  canGoForward = false,
  onGoBack,
  onGoForward,
  onOpenMobileMenu,
  onCreatePlaylist,
  user,
  syncStatus,
  syncError,
  onOpenAuth,
  onSignOut,
}) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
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
    <header className="sticky top-0 z-20 bg-[#121212]/80 backdrop-blur-xl border-b border-white/[0.06] shadow-[0_4px_24px_rgba(0,0,0,0.28)] px-3 sm:px-6 py-2.5">
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Mobile Sidebar Toggle + Clickable Mobile Logo */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="md:hidden icon-button btn-lift btn-press btn-focus"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ type: 'home' })}
          aria-label="VibeStream Home"
          title="VibeStream Home"
          className="md:hidden w-9 h-9 rounded-md bg-[#1ED760] flex items-center justify-center shrink-0 cursor-pointer btn-lift btn-press btn-focus"
        >
          <AudioLines className="w-4 h-4 text-[#000000] stroke-[2.5]" />
        </button>

        {/* Desktop Back / Forward Navigation History */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center rounded-full bg-white/[0.04] border border-white/[0.08] p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <button
              type="button"
              onClick={onGoBack}
              disabled={!canGoBack}
              aria-label="Go back"
              title={canGoBack ? 'Back' : 'No previous page in history'}
              data-disabled-reason={!canGoBack ? 'No previous page in history' : undefined}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                canGoBack
                  ? 'text-white hover:bg-white/[0.1] cursor-pointer'
                  : 'text-[#666666] cursor-not-allowed'
              } btn-lift btn-press btn-focus`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="w-px h-3.5 bg-white/[0.08]" aria-hidden="true" />
            <button
              type="button"
              onClick={onGoForward}
              disabled={!canGoForward}
              aria-label="Go forward"
              title={canGoForward ? 'Forward' : 'No next page in history'}
              data-disabled-reason={!canGoForward ? 'No next page in history' : undefined}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                canGoForward
                  ? 'text-white hover:bg-white/[0.1] cursor-pointer'
                  : 'text-[#666666] cursor-not-allowed'
              } btn-lift btn-press btn-focus`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' })}
            aria-label="Home"
            title="Home"
            className={`w-[38px] h-[38px] rounded-full flex items-center justify-center border transition-all duration-200 cursor-pointer ${
              activeView.type === 'home'
                ? 'bg-[#1ED760]/12 border-[#1ED760]/35 text-[#1ED760] shadow-[0_0_16px_rgba(30,215,96,0.12)]'
                : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-[#B3B3B3] hover:text-white'
            } btn-lift btn-press btn-focus`}
          >
            <Home className="w-4 h-4" />
          </button>
        </div>

        {/* Centered Pill Search Bar + Recent Searches Dropdown */}
        <div
          ref={searchBoxRef}
          className={`relative flex-1 min-w-0 transition-[max-width,flex-grow,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            searchFocused || searchQuery ? 'max-w-2xl md:flex-[1.45]' : 'max-w-md'
          } ${searchFocused ? 'scale-[1.01]' : 'scale-100'}`}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchQuery.trim()) {
                onSubmitSearch?.(searchQuery.trim());
                setHistoryOpen(false);
              }
            }}
          >
            <Search
              className={`w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${
                searchFocused
                  ? 'text-[#1ED760] scale-110 -rotate-6'
                  : 'text-[#9A9A9A] scale-100 rotate-0'
              }`}
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onFocus={() => {
                setSearchFocused(true);
                setHistoryOpen(true);
              }}
              onBlur={() => setSearchFocused(false)}
              onClick={() => setHistoryOpen(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (!e.target.value.trim()) setHistoryOpen(true);
              }}
              placeholder="Search songs, artists, podcasts"
              aria-label="Search songs, artists, or podcasts"
              className="input h-[38px] sm:h-[40px] pl-10 pr-11 text-sm !bg-[#1A1A1A]/90 hover:!bg-[#202020] focus:!bg-[#222222] !border-white/[0.08] hover:!border-white/[0.16] focus:!border-[#1ED760]/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_2px_10px_rgba(0,0,0,0.22)] focus:shadow-[0_0_0_3px_rgba(30,215,96,0.14),0_6px_20px_rgba(0,0,0,0.3)] transition-all duration-200"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setHistoryOpen(true);
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B3B3B3] hover:text-white cursor-pointer btn-lift btn-press btn-focus"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <kbd
                className={`hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-semibold text-[#9A9A9A] bg-white/[0.05] border border-white/[0.1] rounded-md absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none transition-all duration-200 motion-reduce:transition-none ${
                  searchFocused ? 'opacity-0 scale-90' : 'opacity-100 scale-100'
                }`}
              >
                /
              </kbd>
            )}
          </form>

          {/* Recent Searches Dropdown */}
          {showHistoryDropdown && (
            <div
              role="listbox"
              aria-label="Recent searches"
              className="absolute left-0 right-0 min-w-[260px] mt-2 bg-[#242424] border border-[#7C7C7C]/30 rounded-md overflow-hidden z-40 origin-top menu-pop-in"
            >
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#7C7C7C]/20">
                <span className="text-label-sm font-label text-[#B3B3B3]">
                  Recent searches
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClearSearchHistory?.();
                    setHistoryOpen(false);
                  }}
                  className="text-[11px] font-semibold text-[#1ED760] hover:text-[#1ED760] hover:underline cursor-pointer btn-lift btn-press btn-focus"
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
                      className="flex items-center gap-2.5 flex-1 min-w-0 px-2 py-1.5 text-left text-sm text-white cursor-pointer btn-lift btn-press btn-focus"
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
                      className="p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 shrink-0 cursor-pointer btn-lift btn-press btn-focus"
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
            onClick={() => onNavigate({ type: 'account' })}
            aria-label="Settings and account"
            title="Settings"
            className="hidden sm:inline-flex w-[38px] h-[38px] rounded-full items-center justify-center bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[#B3B3B3] hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onCreatePlaylist}
            title="Create New Playlist"
            className="hidden xl:inline-flex items-center gap-1.5 h-[38px] px-4 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] hover:border-white/[0.2] text-xs font-semibold text-white whitespace-nowrap transition-all cursor-pointer btn-lift btn-press btn-focus"
          >
            <Plus className="w-3.5 h-3.5 text-[#1ED760]" />
            <span>New playlist</span>
          </button>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((o) => !o)}
                aria-label="Account menu"
                className="flex items-center gap-2 pl-1 pr-2.5 sm:pr-3 py-1 rounded-full bg-[#242424] hover:bg-[#242424]/80 border border-[#7C7C7C]/30 transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                <div className="relative w-7 h-7 rounded-full bg-[#1ED760] text-[#000000] font-extrabold text-xs flex items-center justify-center shrink-0">
                  {userInitial}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#121212] ${
                      syncStatus === 'error'
                        ? 'bg-[#FF4D4D]'
                        : syncStatus === 'syncing'
                        ? 'bg-[#B3B3B3]'
                        : 'bg-[#1ED760]'
                    }`}
                  />
                </div>
                <span className="hidden sm:block text-xs font-bold text-white max-w-[120px] truncate">
                  {displayUsername}
                </span>
                <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-[#B3B3B3]" />
              </button>

              {accountMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-64 bg-[#242424] border border-[#7C7C7C]/30 rounded-md p-2 z-40 origin-top-right menu-pop-in"
                >
                  <div className="px-3 py-2 border-b border-[#7C7C7C]/20">
                    <p className="text-xs font-bold text-white truncate">
                      {displayUsername}
                    </p>
                    <div className="flex items-center gap-1.5 mt-2 text-[11px]">
                      {syncStatus === 'syncing' ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin text-[#B3B3B3]" />
                          <span className="text-[#B3B3B3]">Syncing to cloud...</span>
                        </>
                      ) : syncStatus === 'error' ? (
                        <>
                          <CloudOff className="w-3 h-3 text-[#FF4D4D]" />
                          <span className="text-[#FF4D4D]/90 truncate" title={syncError}>
                            Sync error
                          </span>
                        </>
                      ) : (
                        <>
                          <Cloud className="w-3 h-3 text-[#1ED760]" />
                          <span className="text-[#1ED760]">Cloud synced</span>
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
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-white hover:bg-[#1C1C1C] transition-colors cursor-pointer btn-lift btn-press btn-focus"
                    >
                      <Heart className="w-3.5 h-3.5 text-[#1ED760]" />
                      <span>Liked Songs</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onNavigate({ type: 'account' });
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-white hover:bg-[#1C1C1C] transition-colors cursor-pointer btn-lift btn-press btn-focus"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#B3B3B3]" />
                      <span>Account &amp; Settings</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onNavigate({ type: 'support' });
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-white hover:bg-[#1C1C1C] transition-colors cursor-pointer btn-lift btn-press btn-focus"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-[#B3B3B3]" />
                      <span>Support &amp; Shortcuts</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-[#FF4D4D] hover:bg-[#FF4D4D]/15 transition-colors cursor-pointer btn-lift btn-press btn-focus"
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
              className="h-[38px] px-4 sm:px-5 rounded-full bg-white hover:bg-[#F2F2F2] text-[#000000] text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shadow-[0_2px_14px_rgba(255,255,255,0.14)] transition-colors cursor-pointer btn-lift btn-press btn-focus"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Mobile Navigation Pills */}
      <nav
        aria-label="Mobile quick navigation"
        className="flex md:hidden items-center gap-2 mt-2.5 pr-8 overflow-x-auto pb-0.5 no-scrollbar max-w-full shelf-fade"
      >
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'search', label: 'Search', icon: Search },
          { id: 'library', label: 'Library', icon: Library },
          { id: 'liked', label: 'Liked', icon: Heart },
          { id: 'episodes', label: 'Episodes', icon: Bookmark },
          { id: 'account', label: 'Settings', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeView.type === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate({ type: tab.id })}
              className={`flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer btn-lift btn-press btn-focus ${
                isActive
                  ? 'bg-[#1ED760] text-[#000000]'
                  : 'bg-[#242424] text-[#B3B3B3] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}



