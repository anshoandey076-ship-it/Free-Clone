import React from 'react';
import {
  Home,
  Search,
  Library,
  Heart,
  Plus,
  ListMusic,
  X,
  AudioLines,
  PanelLeftClose,
  PanelLeftOpen,
  Podcast,
  Bookmark,
  Settings,
  HelpCircle,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'library', label: 'Library', icon: Library },
];

function PrimaryNav({ activeType, collapsed, onSelect }) {
  const itemRefs = React.useRef({});
  const [indicator, setIndicator] = React.useState({ top: 0, height: 0, visible: false });

  React.useLayoutEffect(() => {
    const activeEl = itemRefs.current[activeType];
    if (!activeEl) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setIndicator({
      top: activeEl.offsetTop,
      height: activeEl.offsetHeight,
      visible: true,
    });
  }, [activeType, collapsed]);

  return (
    <nav className="relative space-y-1" aria-label="Main navigation">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 rounded-md bg-[#242424] transition-[transform,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{
          top: 0,
          height: indicator.height,
          transform: `translate3d(0, ${indicator.top}px, 0)`,
          opacity: indicator.visible ? 1 : 0,
        }}
      >
        <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#1ED760]" />
      </span>

      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeType === item.id;
        return (
          <button
            key={item.id}
            ref={(el) => {
              itemRefs.current[item.id] = el;
            }}
            type="button"
            onClick={() => onSelect({ type: item.id })}
            title={item.label}
            aria-label={item.label}
            className={`relative z-[1] w-full flex items-center ${
              collapsed ? 'justify-center px-2' : 'px-3'
            } py-2 rounded-md text-nav-link font-label font-spotify-ui transition-[color,background-color] duration-200 cursor-pointer btn-lift btn-press btn-focus ${
              isActive
                ? 'text-white'
                : 'text-[#B3B3B3] hover:text-white hover:bg-[#242424]/50'
            }`}
          >
            <Icon
              className={`w-5 h-5 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${
                isActive ? 'text-[#1ED760] scale-105' : 'scale-100'
              }`}
            />
            {!collapsed && (
              <span
                className={`grid transition-[grid-template-columns,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  isActive
                    ? 'grid-cols-[1fr] opacity-100 ml-3'
                    : 'grid-cols-[0fr] opacity-0 ml-0'
                }`}
              >
                <span className="overflow-hidden whitespace-nowrap text-label-md font-label font-spotify-ui">
                  {item.label}
                </span>
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

export default function Sidebar({
  activeView,
  onNavigate,
  playlists,
  likedCount,
  savedEpisodesCount = 0,
  onCreatePlaylist,
  mobileOpen,
  onCloseMobile,
  isCollapsed = false,
  onToggleCollapse,
}) {
  const [libraryFilter, setLibraryFilter] = React.useState('all');

  const handleNav = (view) => {
    onNavigate(view);
    if (onCloseMobile) onCloseMobile();
  };

  const sidebarContent = (collapsed = false) => (
    <div className="flex flex-col h-full gap-3 select-none">
      {/* Primary Navigation Card */}
      <div className="bg-[#1C1C1C] rounded-md p-3">
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center py-1.5' : 'justify-between px-2 py-1.5'
          } mb-2`}
        >
          <button
            type="button"
            onClick={() => handleNav({ type: 'home' })}
            title="VibeStream Home"
            className="flex items-center gap-2.5 text-left group cursor-pointer btn-lift btn-press btn-focus"
          >
            <div className="relative w-9 h-9 rounded-md bg-[#1ED760] flex items-center justify-center shrink-0">
              <AudioLines className="w-5 h-5 text-[#000000] stroke-[2.5]" />
            </div>
            {!collapsed && (
              <div>
                <span className="text-label-lg font-label font-spotify-ui text-white block leading-none">
                  VibeStream
                </span>
                <span className="text-body-sm text-[#B3B3B3] block mt-0.5 leading-none">
                  Music &amp; Podcasts
                </span>
              </div>
            )}
          </button>

          {!collapsed && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="md:hidden p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <PrimaryNav
          activeType={activeView.type}
          collapsed={collapsed}
          onSelect={handleNav}
        />
      </div>

      {/* Library: Liked Songs + Episodes + Created Playlists */}
      <div className="bg-[#1C1C1C] rounded-md p-2 flex-1 flex flex-col min-h-0">
        <div
          className={`flex items-center ${
            collapsed ? 'flex-col gap-2 py-1' : 'justify-between px-2 py-1.5'
          } mb-2`}
        >
          <button
            type="button"
            onClick={() =>
              collapsed && onToggleCollapse
                ? onToggleCollapse()
                : handleNav({ type: 'library' })
            }
            title={collapsed ? 'Expand Library' : 'Your Library'}
            aria-label={collapsed ? 'Expand Library' : 'Your Library'}
            className="flex items-center gap-2 text-sm text-label-md font-label font-spotify-ui text-[#B3B3B3] hover:text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-5 h-5" />
            ) : (
              <>
                <Library className="w-4 h-4" />
                <span className="text-label-md font-label font-spotify-ui">Your Library</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-1">
            {!collapsed && onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title="Collapse Library"
                aria-label="Collapse Library"
                className="hidden md:flex p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer btn-lift btn-press btn-focus"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onCreatePlaylist();
                if (onCloseMobile) onCloseMobile();
              }}
              title="Create playlist"
              aria-label="Create playlist"
              className="p-1.5 rounded-full text-[#B3B3B3] hover:text-[#000000] hover:bg-[#1ED760] transition-colors cursor-pointer btn-lift btn-press btn-focus"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Library Filter Chips */}
        {!collapsed && (
          <div className="flex items-center gap-1.5 px-2 pb-2 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'All' },
              { id: 'playlists', label: 'Playlists' },
              { id: 'podcasts', label: 'Podcasts' },
            ].map((chip) => {
              const active = libraryFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setLibraryFilter(chip.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer btn-lift btn-press btn-focus ${
                    active
                      ? 'bg-white text-[#000000]'
                      : 'bg-[#242424] text-white hover:bg-[#242424]/80'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
          {/* Liked Songs */}
          {(libraryFilter === 'all' || libraryFilter === 'playlists') && (
            <button
              type="button"
              onClick={() => handleNav({ type: 'liked' })}
              title={collapsed ? `Liked Songs (${likedCount})` : undefined}
              className={`group w-full flex items-center ${
                collapsed ? 'justify-center p-1.5' : 'gap-3 p-2'
              } rounded-md text-left transition-colors cursor-pointer btn-lift btn-press btn-focus ${
                activeView.type === 'liked'
                  ? 'bg-[#242424] text-white'
                  : 'hover:bg-[#242424]/70 text-[#B3B3B3] hover:text-white'
              }`}
            >
              <div className="w-11 h-11 rounded-sm bg-[#242424] border border-[#1ED760]/40 flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5 text-[#1ED760] fill-[#1ED760]" />
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-semibold truncate ${
                      activeView.type === 'liked' ? 'text-[#1ED760]' : 'text-white'
                    }`}
                  >
                    Liked Songs
                  </p>
                  <p className="text-xs text-[#B3B3B3] truncate">
                    Playlist · {likedCount} {likedCount === 1 ? 'song' : 'songs'}
                  </p>
                </div>
              )}
            </button>
          )}

          {/* Your Episodes (Podcasts) */}
          {(libraryFilter === 'all' || libraryFilter === 'podcasts') && (
            <button
              type="button"
              onClick={() => handleNav({ type: 'episodes' })}
              title={collapsed ? `Your Episodes (${savedEpisodesCount})` : undefined}
              className={`group w-full flex items-center ${
                collapsed ? 'justify-center p-1.5' : 'gap-3 p-2'
              } rounded-md text-left transition-colors cursor-pointer btn-lift btn-press btn-focus ${
                activeView.type === 'episodes'
                  ? 'bg-[#242424] text-white'
                  : 'hover:bg-[#242424]/70 text-[#B3B3B3] hover:text-white'
              }`}
            >
              <div className="w-11 h-11 rounded-sm bg-[#242424] border border-[#7C7C7C]/30 flex items-center justify-center shrink-0">
                <Bookmark className="w-5 h-5 text-[#1ED760]" />
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-semibold truncate ${
                      activeView.type === 'episodes' ? 'text-[#1ED760]' : 'text-white'
                    }`}
                  >
                    Your Episodes
                  </p>
                  <p className="text-xs text-[#B3B3B3] truncate">
                    Podcasts · {savedEpisodesCount} saved
                  </p>
                </div>
              )}
            </button>
          )}

          {/* Created Playlists Header */}
          {(libraryFilter === 'all' || libraryFilter === 'playlists') && !collapsed && (
            <div className="pt-3 pb-1 px-2 flex items-center justify-between">
              <span className="text-label-sm font-label text-[#B3B3B3]">
                Created playlists
              </span>
              <button
                type="button"
                onClick={() => {
                  onCreatePlaylist();
                  if (onCloseMobile) onCloseMobile();
                }}
                className="text-xs font-semibold text-[#1ED760] hover:underline cursor-pointer btn-lift btn-press btn-focus"
              >
                + New
              </button>
            </div>
          )}

          {libraryFilter !== 'podcasts' && playlists.length === 0 ? (
            !collapsed && (
              <div className="mx-1 mt-1 p-3 rounded-md bg-[#242424] border border-dashed border-[#7C7C7C]/40 text-center">
                <p className="text-xs text-[#B3B3B3]">No playlists yet.</p>
                <button
                  type="button"
                  onClick={() => {
                    onCreatePlaylist();
                    if (onCloseMobile) onCloseMobile();
                  }}
                  className="mt-2 px-4 py-1.5 rounded-full bg-white text-[#000000] text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer btn-lift btn-press btn-focus"
                >
                  Create one
                </button>
              </div>
            )
          ) : libraryFilter !== 'podcasts' ? (
            playlists.map((pl) => {
              const isSelected =
                activeView.type === 'playlist' && activeView.id === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => handleNav({ type: 'playlist', id: pl.id })}
                  title={collapsed ? `${pl.name} (${pl.songIds.length})` : undefined}
                  className={`group w-full flex items-center ${
                    collapsed ? 'justify-center p-1.5' : 'gap-3 p-2'
                  } rounded-md text-left transition-colors cursor-pointer btn-lift btn-press btn-focus ${
                    isSelected
                      ? 'bg-[#242424] text-white'
                      : 'hover:bg-[#242424]/70 text-[#B3B3B3] hover:text-white'
                  }`}
                >
                  <div
                    className="w-11 h-11 rounded-sm flex items-center justify-center shrink-0 bg-[#242424] border border-[#7C7C7C]/20"
                  >
                    <ListMusic
                      className="w-5 h-5"
                      style={{ color: pl.accent || '#1ED760' }}
                    />
                  </div>
                  {!collapsed && (
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-semibold truncate ${
                          isSelected ? 'text-[#1ED760]' : 'text-white'
                        }`}
                      >
                        {pl.name}
                      </p>
                      <p className="text-xs text-[#B3B3B3] truncate">
                        {pl.songIds.length}{' '}
                        {pl.songIds.length === 1 ? 'song' : 'songs'}
                      </p>
                    </div>
                  )}
                </button>
              );
            })
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={() => handleNav({ type: 'section', slug: 'popular-podcasts' })}
                className="w-full mt-2 p-3 rounded-md bg-[#242424] hover:bg-[#242424]/80 text-left flex items-center gap-2.5 cursor-pointer btn-lift btn-press btn-focus"
              >
                <Podcast className="w-4 h-4 text-[#1ED760] shrink-0" />
                <span className="text-xs font-medium text-white">Browse podcasts</span>
              </button>
            )
          )}
        </div>
        {/* Mobile Drawer Footer Navigation */}
        {!collapsed && (
          <div className="md:hidden pt-2 mt-2 border-t border-[#7C7C7C]/20 flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleNav({ type: 'account' })}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#242424] text-xs font-semibold text-white cursor-pointer btn-lift btn-press btn-focus"
            >
              <Settings className="w-3.5 h-3.5 text-[#B3B3B3]" />
              <span>Settings</span>
            </button>
            <button
              type="button"
              onClick={() => handleNav({ type: 'support' })}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#242424] text-xs font-semibold text-white cursor-pointer btn-lift btn-press btn-focus"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#B3B3B3]" />
              <span>Help</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex shrink-0 flex-col h-full p-3 lg:p-4 bg-[#121212] transition-[width] duration-200 ${
          isCollapsed ? 'md:w-[88px]' : 'md:w-[216px] lg:w-[252px] xl:w-[272px]'
        }`}
      >
        {sidebarContent(isCollapsed)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/80"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-76 max-w-[85vw] h-full bg-[#121212] p-6 border-r border-[#7C7C7C]/30">
            {sidebarContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}



