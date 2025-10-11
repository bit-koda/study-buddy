import React, { useState, useEffect } from 'react';
import Card from './common/Card';

interface ThemeSettingsProps {
  userId: string;
}

type ThemeMode = 'light' | 'dark' | 'auto';
type ColorScheme = 'default' | 'ocean' | 'forest' | 'sunset' | 'lavender' | 'monochrome';
type SeasonalTheme = 'none' | 'spring' | 'summer' | 'autumn' | 'winter' | 'holiday';

const ThemeSettings: React.FC<ThemeSettingsProps> = ({ userId }) => {
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [colorScheme, setColorScheme] = useState<ColorScheme>('default');
  const [seasonalTheme, setSeasonalTheme] = useState<SeasonalTheme>('none');

  useEffect(() => {
    loadThemeSettings();
  }, [userId]);

  useEffect(() => {
    applyTheme();
  }, [themeMode, colorScheme, seasonalTheme]);

  const loadThemeSettings = () => {
    const saved = localStorage.getItem(`theme-${userId}`);
    if (saved) {
      const settings = JSON.parse(saved);
      setThemeMode(settings.mode || 'light');
      setColorScheme(settings.colorScheme || 'default');
      setSeasonalTheme(settings.seasonalTheme || 'none');
    }
  };

  const saveThemeSettings = (mode: ThemeMode, scheme: ColorScheme, seasonal: SeasonalTheme) => {
    const settings = {
      mode,
      colorScheme: scheme,
      seasonalTheme: seasonal
    };
    localStorage.setItem(`theme-${userId}`, JSON.stringify(settings));
  };

  const applyTheme = () => {
    const root = document.documentElement;
    
    // Apply dark mode
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else if (themeMode === 'light') {
      root.classList.remove('dark');
    } else {
      // Auto mode - check system preference
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    }

    // Apply color scheme
    const colorSchemes = {
      default: { primary: '#4F46E5', secondary: '#7C3AED', accent: '#EC4899' },
      ocean: { primary: '#0EA5E9', secondary: '#06B6D4', accent: '#14B8A6' },
      forest: { primary: '#059669', secondary: '#10B981', accent: '#84CC16' },
      sunset: { primary: '#F97316', secondary: '#F59E0B', accent: '#EF4444' },
      lavender: { primary: '#8B5CF6', secondary: '#A78BFA', accent: '#C084FC' },
      monochrome: { primary: '#64748B', secondary: '#475569', accent: '#334155' }
    };

    const colors = colorSchemes[colorScheme];
    root.style.setProperty('--color-primary', colors.primary);
    root.style.setProperty('--color-secondary', colors.secondary);
    root.style.setProperty('--color-accent', colors.accent);

    // Apply seasonal theme (decorative effects)
    root.setAttribute('data-seasonal-theme', seasonalTheme);

    saveThemeSettings(themeMode, colorScheme, seasonalTheme);
  };

  const handleModeChange = (mode: ThemeMode) => {
    setThemeMode(mode);
  };

  const handleSchemeChange = (scheme: ColorScheme) => {
    setColorScheme(scheme);
  };

  const handleSeasonalChange = (seasonal: SeasonalTheme) => {
    setSeasonalTheme(seasonal);
  };

  const colorSchemeOptions = [
    { id: 'default', name: 'Default Blue', colors: ['#4F46E5', '#7C3AED', '#EC4899'], icon: '💙' },
    { id: 'ocean', name: 'Ocean Breeze', colors: ['#0EA5E9', '#06B6D4', '#14B8A6'], icon: '🌊' },
    { id: 'forest', name: 'Forest Green', colors: ['#059669', '#10B981', '#84CC16'], icon: '🌲' },
    { id: 'sunset', name: 'Sunset Orange', colors: ['#F97316', '#F59E0B', '#EF4444'], icon: '🌅' },
    { id: 'lavender', name: 'Lavender Dream', colors: ['#8B5CF6', '#A78BFA', '#C084FC'], icon: '💜' },
    { id: 'monochrome', name: 'Monochrome', colors: ['#64748B', '#475569', '#334155'], icon: '⚫' }
  ];

  const seasonalOptions = [
    { id: 'none', name: 'None', icon: '🎨', description: 'No seasonal effects' },
    { id: 'spring', name: 'Spring', icon: '🌸', description: 'Cherry blossoms & pastels' },
    { id: 'summer', name: 'Summer', icon: '☀️', description: 'Bright & sunny vibes' },
    { id: 'autumn', name: 'Autumn', icon: '🍂', description: 'Warm fall colors' },
    { id: 'winter', name: 'Winter', icon: '❄️', description: 'Cool & cozy blues' },
    { id: 'holiday', name: 'Holiday', icon: '🎄', description: 'Festive decorations' }
  ];

  return (
    <Card className="p-6">
      <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2 mb-6">
        <span className="text-2xl">🎨</span>
        <span>Theme Settings</span>
      </h3>

      {/* Dark Mode Toggle */}
      <div className="mb-8">
        <h4 className="font-semibold text-gray-900 mb-3">Display Mode</h4>
        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={() => handleModeChange('light')}
            className={`p-4 rounded-lg border-2 transition-all ${
              themeMode === 'light'
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <div className="text-3xl mb-2">☀️</div>
            <div className="text-sm font-semibold">Light</div>
          </button>
          <button
            onClick={() => handleModeChange('dark')}
            className={`p-4 rounded-lg border-2 transition-all ${
              themeMode === 'dark'
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <div className="text-3xl mb-2">🌙</div>
            <div className="text-sm font-semibold">Dark</div>
          </button>
          <button
            onClick={() => handleModeChange('auto')}
            className={`p-4 rounded-lg border-2 transition-all ${
              themeMode === 'auto'
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <div className="text-3xl mb-2">🔄</div>
            <div className="text-sm font-semibold">Auto</div>
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Auto mode follows your system preferences
        </p>
      </div>

      {/* Color Schemes */}
      <div className="mb-8">
        <h4 className="font-semibold text-gray-900 mb-3">Color Scheme</h4>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {colorSchemeOptions.map((option) => (
            <button
              key={option.id}
              onClick={() => handleSchemeChange(option.id as ColorScheme)}
              className={`p-4 rounded-lg border-2 transition-all text-left ${
                colorScheme === option.id
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="text-2xl">{option.icon}</span>
                <span className="text-sm font-semibold">{option.name}</span>
              </div>
              <div className="flex gap-1">
                {option.colors.map((color, idx) => (
                  <div
                    key={idx}
                    className="w-full h-2 rounded"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Seasonal Themes */}
      <div className="mb-6">
        <h4 className="font-semibold text-gray-900 mb-3">Seasonal Theme</h4>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {seasonalOptions.map((option) => (
            <button
              key={option.id}
              onClick={() => handleSeasonalChange(option.id as SeasonalTheme)}
              className={`p-4 rounded-lg border-2 transition-all text-left ${
                seasonalTheme === option.id
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="text-3xl mb-2">{option.icon}</div>
              <div className="text-sm font-semibold mb-1">{option.name}</div>
              <div className="text-xs text-gray-600">{option.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Preview */}
      <div className="p-4 bg-gradient-to-r from-gray-50 to-gray-100 rounded-lg border-2 border-gray-200">
        <div className="text-sm text-gray-600 mb-2">Current Theme Preview</div>
        <div className="flex gap-2">
          <div className="flex-1 p-3 bg-white rounded shadow-sm">
            <div className="w-full h-2 rounded mb-2" style={{ backgroundColor: 'var(--color-primary)' }}></div>
            <div className="w-3/4 h-2 rounded bg-gray-200"></div>
          </div>
          <div className="flex-1 p-3 bg-white rounded shadow-sm">
            <div className="w-full h-2 rounded mb-2" style={{ backgroundColor: 'var(--color-secondary)' }}></div>
            <div className="w-2/3 h-2 rounded bg-gray-200"></div>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default ThemeSettings;
