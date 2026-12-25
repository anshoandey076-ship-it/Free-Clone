import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Moon, Contrast } from 'lucide-react';

const ThemeContext = createContext(null);

const THEMES = {
  dark: {
    name: 'Spotify Dark',
    icon: 'moon',
    colors: {
      bgBase: '#121212',
      bgSurface: '#121212',
      bgCard: '#1C1C1C',
      bgCardHover: '#242424',
      textPrimary: '#FFFFFF',
      textSecondary: '#FFFFFF',
      textMuted: '#B3B3B3',
      border: 'rgba(124,124,124,0.3)',
      borderHover: '#7C7C7C',
      accent: '#1ED760',
      accentBright: '#1ED760',
      accentDim: 'rgba(30,215,96,0.12)',
      overlay: 'rgba(0,0,0,0.8)',
      shadow: 'rgba(0,0,0,0.3)',
      inputBg: '#242424',
      inputBorder: 'rgba(124,124,124,0.3)',
      inputFocus: '#1ED760',
    }
  },
  highContrast: {
    name: 'High Contrast',
    icon: 'contrast',
    colors: {
      bgBase: '#000000',
      bgSurface: '#000000',
      bgCard: '#121212',
      bgCardHover: '#242424',
      textPrimary: '#FFFFFF',
      textSecondary: '#FFFFFF',
      textMuted: '#E5E5E5',
      border: '#FFFFFF',
      borderHover: '#1ED760',
      accent: '#1ED760',
      accentBright: '#1ED760',
      accentDim: 'rgba(30,215,96,0.2)',
      overlay: 'rgba(0,0,0,0.92)',
      shadow: 'rgba(255,255,255,0.15)',
      inputBg: '#121212',
      inputBorder: '#FFFFFF',
      inputFocus: '#1ED760',
    }
  }
};

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('catalyst_theme');
      if (saved && THEMES[saved]) return saved;
      if (window.matchMedia?.('(prefers-contrast: more)').matches) return 'highContrast';
    }
    return 'dark';
  });

  const [systemTheme, setSystemTheme] = useState('dark');

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemTheme(mediaQuery.matches ? 'dark' : 'light');
    const handler = (e) => setSystemTheme(e.matches ? 'dark' : 'light');
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const themeData = THEMES[theme] || THEMES.dark;
    const root = document.documentElement;

    Object.entries(themeData.colors).forEach(([key, value]) => {
      root.style.setProperty(`--${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`, value);
    });

    root.setAttribute('data-theme', theme);
    localStorage.setItem('catalyst_theme', theme);

    if (theme === 'highContrast') {
      document.body.classList.add('high-contrast');
    } else {
      document.body.classList.remove('high-contrast');
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const themes = Object.keys(THEMES);
      const currentIndex = themes.indexOf(prev);
      return themes[(currentIndex + 1) % themes.length];
    });
  }, []);

  const setThemeByName = useCallback((name) => {
    if (THEMES[name]) setTheme(name);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme: setThemeByName, toggleTheme, themes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

export function ThemeToggle() {
  const { theme, toggleTheme, themes } = useTheme();
  const currentTheme = themes[theme];
  const Icon = currentTheme.icon === 'contrast' ? Contrast : Moon;

  return (
    <button
      onClick={toggleTheme}
      className="relative p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer btn-lift btn-press btn-focus"
      aria-label={`Current theme: ${currentTheme.name}. Click to cycle.`}
      title={`Theme: ${currentTheme.name}`}
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
      <span className="sr-only">{currentTheme.name}</span>
    </button>
  );
}

export function ThemeSelector() {
  const { theme, setTheme, themes } = useTheme();

  return (
    <div className="flex flex-wrap items-center gap-2">
      {Object.entries(themes).map(([key, value]) => {
        const Icon = value.icon === 'contrast' ? Contrast : Moon;
        return (
          <button
            key={key}
            type="button"
            onClick={() => setTheme(key)}
            className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-colors cursor-pointer btn-lift btn-press btn-focus ${
              theme === key
                ? 'bg-[#1ED760]/15 border border-[#1ED760]/60 text-[#1ED760]'
                : 'bg-[#242424] hover:bg-[#2c2c2c] text-white border border-white/10'
            }`}
            aria-pressed={theme === key}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{value.name}</span>
          </button>
        );
      })}
    </div>
  );
}



