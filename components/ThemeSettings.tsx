import React, { useState, useEffect } from 'react';
import Card from './common/Card';
import { db } from '../firebaseConfig';

interface ThemeSettingsProps {
  userId: string;
}

type ThemeMode = 'light' | 'dark' | 'auto';
type ColorScheme = 'default' | 'ocean' | 'forest' | 'sunset' | 'lavender' | 'monochrome';
type SeasonalTheme = 'none' | 'spring' | 'summer' | 'autumn' | 'winter' | 'holiday';

interface ThemePreferences {
  mode: ThemeMode;
  colorScheme: ColorScheme;
  seasonalTheme: SeasonalTheme;
}

const ThemeSettings: React.FC<ThemeSettingsProps> = ({ userId }) => {
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [colorScheme, setColorScheme] = useState<ColorScheme>('default');
  const [seasonalTheme, setSeasonalTheme] = useState<SeasonalTheme>('none');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadThemeSettings();
  }, [userId]);

  useEffect(() => {
    if (!loading) {
      applyTheme();
    }
  }, [themeMode, colorScheme, seasonalTheme, loading]);

  const loadThemeSettings = async () => {
    try {
      const docRef = db.collection('users').doc(userId);
      const doc = await docRef.get();
      
      if (doc.exists) {
        const data = doc.data();
        const themePrefs = data?.themePreferences as ThemePreferences | undefined;
        
        if (themePrefs) {
          setThemeMode(themePrefs.mode || 'light');
          setColorScheme(themePrefs.colorScheme || 'default');
          setSeasonalTheme(themePrefs.seasonalTheme || 'none');
        }
      }
    } catch (error) {
      console.error('Error loading theme settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveThemeSettings = async (mode: ThemeMode, scheme: ColorScheme, seasonal: SeasonalTheme) => {
    setSaving(true);
    try {
      const themePreferences: ThemePreferences = {
        mode,
        colorScheme: scheme,
        seasonalTheme: seasonal
      };
      
      await db.collection('users').doc(userId).set(
        { themePreferences },
        { merge: true }
      );
      
      // Also save to localStorage for quick access
      localStorage.setItem(`theme-${userId}`, JSON.stringify(themePreferences));
    } catch (error) {
      console.error('Error saving theme settings:', error);
    } finally {
      setSaving(false);
    }
  };

  const applyTheme = () => {
    const root = document.documentElement;
    const body = document.body;
    
    // Apply dark mode
    if (themeMode === 'dark') {
      body.classList.add('dark');
      body.style.backgroundColor = '#1F2937';
      body.style.color = '#F9FAFB';
    } else if (themeMode === 'light') {
      body.classList.remove('dark');
      body.style.backgroundColor = '#F9FAFB';
      body.style.color = '#111827';
    } else {
      // Auto mode - check system preference
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        body.classList.add('dark');
        body.style.backgroundColor = '#1F2937';
        body.style.color = '#F9FAFB';
      } else {
        body.classList.remove('dark');
        body.style.backgroundColor = '#F9FAFB';
        body.style.color = '#111827';
      }
    }

    // Apply color scheme with CSS variables
    const colorSchemes = {
      default: { 
        primary: '#4F46E5', 
        primaryLight: '#6366F1',
        secondary: '#7C3AED', 
        accent: '#EC4899',
        gradient: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)'
      },
      ocean: { 
        primary: '#0EA5E9', 
        primaryLight: '#38BDF8',
        secondary: '#06B6D4', 
        accent: '#14B8A6',
        gradient: 'linear-gradient(135deg, #0EA5E9 0%, #06B6D4 100%)'
      },
      forest: { 
        primary: '#059669', 
        primaryLight: '#10B981',
        secondary: '#10B981', 
        accent: '#84CC16',
        gradient: 'linear-gradient(135deg, #059669 0%, #10B981 100%)'
      },
      sunset: { 
        primary: '#F97316', 
        primaryLight: '#FB923C',
        secondary: '#F59E0B', 
        accent: '#EF4444',
        gradient: 'linear-gradient(135deg, #F97316 0%, #F59E0B 100%)'
      },
      lavender: { 
        primary: '#8B5CF6', 
        primaryLight: '#A78BFA',
        secondary: '#A78BFA', 
        accent: '#C084FC',
        gradient: 'linear-gradient(135deg, #8B5CF6 0%, #A78BFA 100%)'
      },
      monochrome: { 
        primary: '#64748B', 
        primaryLight: '#94A3B8',
        secondary: '#475569', 
        accent: '#334155',
        gradient: 'linear-gradient(135deg, #64748B 0%, #475569 100%)'
      }
    };

    const colors = colorSchemes[colorScheme];
    
    // Set CSS variables
    root.style.setProperty('--color-primary', colors.primary);
    root.style.setProperty('--color-primary-light', colors.primaryLight);
    root.style.setProperty('--color-secondary', colors.secondary);
    root.style.setProperty('--color-accent', colors.accent);
    root.style.setProperty('--gradient-primary', colors.gradient);

    // Apply to common Tailwind classes by updating style
    const style = document.getElementById('dynamic-theme-styles');
    if (style) {
      style.remove();
    }
    
    const newStyle = document.createElement('style');
    newStyle.id = 'dynamic-theme-styles';
    newStyle.innerHTML = `
      .bg-indigo-600 { background-color: ${colors.primary} !important; }
      .bg-indigo-100 { background-color: ${colors.primary}22 !important; }
      .bg-indigo-50 { background-color: ${colors.primary}11 !important; }
      .hover\\:bg-indigo-700:hover { background-color: ${colors.primaryLight} !important; }
      .text-indigo-600 { color: ${colors.primary} !important; }
      .text-indigo-700 { color: ${colors.primaryLight} !important; }
      .border-indigo-600 { border-color: ${colors.primary} !important; }
      .border-indigo-500 { border-color: ${colors.primary} !important; }
      .ring-indigo-500 { --tw-ring-color: ${colors.primary} !important; }
      .from-indigo-50 { --tw-gradient-from: ${colors.primary}11 !important; }
      .to-purple-50 { --tw-gradient-to: ${colors.secondary}11 !important; }
      .bg-purple-600 { background-color: ${colors.secondary} !important; }
      .text-purple-600 { color: ${colors.secondary} !important; }
      .from-blue-500 { --tw-gradient-from: ${colors.primary} !important; }
      .to-purple-500 { --tw-gradient-to: ${colors.secondary} !important; }
    `;
    document.head.appendChild(newStyle);

    // Apply seasonal theme
    root.setAttribute('data-seasonal-theme', seasonalTheme);
    
    // Seasonal decorative effects
    applySeasonalEffects(seasonalTheme);
  };

  const applySeasonalEffects = (seasonal: SeasonalTheme) => {
    const root = document.documentElement;
    
    // Remove previous seasonal classes
    root.classList.remove('seasonal-spring', 'seasonal-summer', 'seasonal-autumn', 'seasonal-winter', 'seasonal-holiday');
    
    if (seasonal !== 'none') {
      root.classList.add(`seasonal-${seasonal}`);
    }
  };

  const handleModeChange = (mode: ThemeMode) => {
    setThemeMode(mode);
    saveThemeSettings(mode, colorScheme, seasonalTheme);
  };

  const handleSchemeChange = (scheme: ColorScheme) => {
    setColorScheme(scheme);
    saveThemeSettings(themeMode, scheme, seasonalTheme);
  };

  const handleSeasonalChange = (seasonal: SeasonalTheme) => {
    setSeasonalTheme(seasonal);
    saveThemeSettings(themeMode, colorScheme, seasonal);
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

  if (loading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 rounded w-1/3"></div>
          <div className="grid grid-cols-3 gap-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6 bg-gradient-to-br from-indigo-50 to-purple-50">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <span className="text-2xl">🎨</span>
            <span>Theme Customization</span>
          </h3>
          <p className="text-sm text-gray-600 mt-1">Personalize your study experience</p>
        </div>
        {saving && (
          <div className="flex items-center gap-2 text-sm text-blue-600">
            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>Saving...</span>
          </div>
        )}
      </div>

      {/* Dark Mode Toggle */}
      <div className="mb-6">
        <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
          <span className="text-lg">💡</span>
          Display Mode
        </h4>
        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={() => handleModeChange('light')}
            className={`p-4 rounded-xl border-2 transition-all shadow-sm hover:shadow-md ${
              themeMode === 'light'
                ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                : 'border-gray-200 hover:border-blue-300 bg-white'
            }`}
          >
            <div className="text-3xl mb-2">☀️</div>
            <div className="text-sm font-semibold text-gray-700">Light</div>
          </button>
          <button
            onClick={() => handleModeChange('dark')}
            className={`p-4 rounded-xl border-2 transition-all shadow-sm hover:shadow-md ${
              themeMode === 'dark'
                ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                : 'border-gray-200 hover:border-blue-300 bg-white'
            }`}
          >
            <div className="text-3xl mb-2">🌙</div>
            <div className="text-sm font-semibold text-gray-700">Dark</div>
          </button>
          <button
            onClick={() => handleModeChange('auto')}
            className={`p-4 rounded-xl border-2 transition-all shadow-sm hover:shadow-md ${
              themeMode === 'auto'
                ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                : 'border-gray-200 hover:border-blue-300 bg-white'
            }`}
          >
            <div className="text-3xl mb-2">🔄</div>
            <div className="text-sm font-semibold text-gray-700">Auto</div>
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Auto mode follows your system preferences
        </p>
      </div>

      {/* Color Schemes */}
      <div className="mb-6">
        <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
          <span className="text-lg">🎨</span>
          Color Scheme
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {colorSchemeOptions.map((option) => (
            <button
              key={option.id}
              onClick={() => handleSchemeChange(option.id as ColorScheme)}
              className={`p-4 rounded-xl border-2 transition-all text-left shadow-sm hover:shadow-md ${
                colorScheme === option.id
                  ? 'border-blue-500 bg-white ring-2 ring-blue-200'
                  : 'border-gray-200 hover:border-blue-300 bg-white'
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
        <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
          <span className="text-lg">🌟</span>
          Seasonal Theme
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {seasonalOptions.map((option) => (
            <button
              key={option.id}
              onClick={() => handleSeasonalChange(option.id as SeasonalTheme)}
              className={`p-4 rounded-xl border-2 transition-all text-left shadow-sm hover:shadow-md ${
                seasonalTheme === option.id
                  ? 'border-blue-500 bg-white ring-2 ring-blue-200'
                  : 'border-gray-200 hover:border-blue-300 bg-white'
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
      <div className="p-5 bg-white rounded-xl border-2 border-gray-200 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-lg">👁️</span>
          <div className="text-sm font-semibold text-gray-700">Live Preview</div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg border border-gray-200">
            <div className="w-full h-3 rounded-full mb-2 shadow-sm" style={{ backgroundColor: 'var(--color-primary)' }}></div>
            <div className="w-3/4 h-2 rounded-full bg-gray-300"></div>
            <div className="w-1/2 h-2 rounded-full bg-gray-200 mt-1"></div>
          </div>
          <div className="p-3 bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg border border-gray-200">
            <div className="w-full h-3 rounded-full mb-2 shadow-sm" style={{ backgroundColor: 'var(--color-secondary)' }}></div>
            <div className="w-2/3 h-2 rounded-full bg-gray-300"></div>
            <div className="w-1/3 h-2 rounded-full bg-gray-200 mt-1"></div>
          </div>
        </div>
        <div className="mt-3 text-xs text-gray-500 text-center">
          Colors update instantly across the entire application
        </div>
      </div>
    </Card>
  );
};

export default ThemeSettings;
