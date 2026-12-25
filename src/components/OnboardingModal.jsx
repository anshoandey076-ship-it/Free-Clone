import React, { useState, useEffect } from 'react';
import { ChevronRight, ChevronLeft, Check, Music, Heart, Globe, Zap, Moon, Sun, Contrast } from 'lucide-react';

const LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', flag: '🇮🇳' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', flag: '🇮🇳' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', flag: '🇮🇳' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', flag: '🇮🇳' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', flag: '🇮🇳' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', flag: '🇮🇳' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', flag: '🇮🇳' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', flag: '🇮🇳' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷' },
];

const MOODS = [
  { id: 'focus', name: 'Focus', icon: '🎯', color: '#3B82F6', desc: 'Deep work & study' },
  { id: 'workout', name: 'Workout', icon: '💪', color: '#EF4444', desc: 'High energy beats' },
  { id: 'chill', name: 'Chill', icon: '🌊', color: '#06B6D4', desc: 'Relax & unwind' },
  { id: 'party', name: 'Party', icon: '🎉', color: '#F59E0B', desc: 'Dance & celebrate' },
  { id: 'commute', name: 'Commute', icon: '🚌', color: '#8B5CF6', desc: 'Travel companions' },
  { id: 'sleep', name: 'Sleep', icon: '🌙', color: '#6366F1', desc: 'Wind down gently' },
  { id: 'devotional', name: 'Devotional', icon: '🕉️', color: '#F97316', desc: 'Spiritual & calm' },
  { id: 'bollywood', name: 'Bollywood', icon: '🎬', color: '#EC4899', desc: 'Hindi hits & classics' },
];

export default function OnboardingModal({ isOpen, onComplete, onSkip }) {
  const [step, setStep] = useState(0);
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const [selectedMoods, setSelectedMoods] = useState([]);
  const [theme, setTheme] = useState('dark');

  const steps = [
    { title: 'Welcome to VibeStream', subtitle: 'Music and podcasts in one dark interface' },
    { title: 'Choose Your Language', subtitle: 'Customize your listening preferences' },
    { title: 'Pick Your Vibes', subtitle: 'Select moods you love (pick 3+)' },
    { title: 'Choose Display Mode', subtitle: 'Spotify Dark or High Contrast' },
    { title: "You're All Set", subtitle: 'Start discovering music and podcasts' },
  ];

  if (!isOpen) return null;

  const handleNext = () => {
    if (step === 1 && !selectedLanguage) return;
    if (step === 2 && selectedMoods.length < 3) return;
    if (step < steps.length - 1) {
      setStep((prev) => prev + 1);
    } else {
      completeOnboarding();
    }
  };

  const handleBack = () => {
    if (step > 0) setStep((prev) => prev - 1);
  };

  const completeOnboarding = () => {
    const prefs = {
      language: selectedLanguage,
      moods: selectedMoods,
      theme,
      onboarded: true,
      timestamp: Date.now(),
    };
    localStorage.setItem('catalyst_onboarding', JSON.stringify(prefs));
    onComplete(prefs);
  };

  const handleSkip = () => {
    localStorage.setItem('catalyst_onboarding', JSON.stringify({ onboarded: true, skipped: true }));
    onSkip();
  };

  const currentStep = steps[step];
  const progress = ((step + 1) / steps.length) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#1C1C1C] rounded-md border border-[#7C7C7C]/30 animate-fade-in">
        {/* Progress Bar */}
        <div className="h-1 bg-white/10">
          <div
            className="h-full bg-[#1ED760] transition-colors duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="p-6 space-y-6">
          {/* Step Indicator */}
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white">{currentStep.title}</h2>
            <span className="text-xs text-[#B3B3B3]">
              Step {step + 1} of {steps.length}
            </span>
          </div>

          <p className="text-[#B3B3B3]">{currentStep.subtitle}</p>

          {/* Step Content */}
          <div className="space-y-4">
            {step === 0 && (
              <div className="text-center py-8">
                <div className="w-24 h-24 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-[#1ED760] to-[#14833b] flex items-center justify-center shadow-xl">
                  <Music className="w-12 h-12 text-black" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">VibeStream Audio</h3>
                <p className="text-[#B3B3B3] mb-6">
                  Stream music and podcasts with synced playlists in a high-contrast dark interface.
                </p>
                <div className="space-y-3 text-left">
                  <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg">
                    <Check className="w-5 h-5 text-[#1ED760] shrink-0" />
                    <span className="text-sm text-white">Instant music &amp; artist search</span>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg">
                    <Check className="w-5 h-5 text-[#1ED760] shrink-0" />
                    <span className="text-sm text-white">Synced playlists across devices</span>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg">
                    <Check className="w-5 h-5 text-[#1ED760] shrink-0" />
                    <span className="text-sm text-white">Podcast speed &amp; resume tracking</span>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg">
                    <Check className="w-5 h-5 text-[#1ED760] shrink-0" />
                    <span className="text-sm text-white">10-band equalizer &amp; synced lyrics</span>
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="max-h-64 overflow-y-auto space-y-2">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => setSelectedLanguage(lang.code)}
                    className={`w-full flex items-center gap-4 p-3 rounded-xl text-left transition-colors btn-lift btn-press btn-focus ${
                      selectedLanguage === lang.code
                        ? 'bg-[#1ED760]/20 border border-[#1ED760]/50'
                        : 'bg-white/5 hover:bg-white/10 border border-white/5'
                    }`}
                  >
                    <span className="text-2xl">{lang.flag}</span>
                    <div className="flex-1 text-left">
                      <p className="font-semibold text-white">{lang.name}</p>
                      <p className="text-xs text-[#B3B3B3]">{lang.nativeName}</p>
                    </div>
                    {selectedLanguage === lang.code && (
                      <Check className="w-5 h-5 text-[#1ED760]" />
                    )}
                  </button>
                ))}
              </div>
            )}

            {step === 2 && (
              <div className="grid grid-cols-2 gap-3">
                {MOODS.map((mood) => (
                  <button
                    key={mood.id}
                    onClick={() => setSelectedMoods((prev) =>
                      prev.includes(mood.id)
                        ? prev.filter((m) => m !== mood.id)
                        : [...prev, mood.id]
                    )}
                    className={`relative aspect-square rounded-xl overflow-hidden p-4 text-left transition-colors btn-lift btn-press btn-focus ${
                      selectedMoods.includes(mood.id)
                        ? 'ring-2 ring-white scale-[1.02]'
                        : 'bg-white/5 hover:bg-white/10'
                    }`}
                    style={{ borderColor: mood.color }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-br opacity-10" style={{ backgroundColor: mood.color }} />
                    <span className="text-3xl relative z-10 block mb-2">{mood.icon}</span>
                    <p className="relative z-10 font-bold text-white">{mood.name}</p>
                    <p className="relative z-10 text-xs text-[#B3B3B3]">{mood.desc}</p>
                    {selectedMoods.includes(mood.id) && (
                      <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#1ED760] flex items-center justify-center">
                        <Check className="w-4 h-4 text-black" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}

            {step === 3 && (
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'dark', name: 'Dark', icon: Moon, desc: 'Easy on eyes' },
                  { id: 'light', name: 'Light', icon: Sun, desc: 'Bright & clean' },
                  { id: 'highContrast', name: 'High Contrast', icon: Contrast, desc: 'Maximum visibility' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id)}
                    className={`relative p-4 rounded-xl text-center transition-colors btn-lift btn-press btn-focus ${
                      theme === t.id
                        ? 'bg-[#1ED760]/20 border-2 border-[#1ED760]'
                        : 'bg-white/5 hover:bg-white/10 border border-white/5'
                    }`}
                  >
                    <t.icon className="w-8 h-8 mx-auto mb-2 text-white" />
                    <p className="font-semibold text-white">{t.name}</p>
                    <p className="text-xs text-[#B3B3B3] mt-1">{t.desc}</p>
                    {theme === t.id && (
                      <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#1ED760] flex items-center justify-center">
                        <Check className="w-4 h-4 text-black" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}

            {step === 4 && (
              <div className="text-center py-8">
                <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-[#1ED760]/20 flex items-center justify-center">
                  <Check className="w-10 h-10 text-[#1ED760]" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">You&apos;re all set</h3>
                <p className="text-[#B3B3B3] mb-6">
                  Your preferences have been saved. Start exploring trending tracks,
                  create playlists, and discover new artists.
                </p>
                <div className="space-y-2 text-left text-sm">
                  <p className="text-[#B3B3B3]"><span className="text-white font-medium">Language:</span> {LANGUAGES.find(l => l.code === selectedLanguage)?.name}</p>
                  <p className="text-[#B3B3B3]"><span className="text-white font-medium">Moods:</span> {selectedMoods.slice(0, 3).map(m => MOODS.find(md => md.id === m)?.name).join(', ')}{selectedMoods.length > 3 ? ` +${selectedMoods.length - 3} more` : ''}</p>
                  <p className="text-[#B3B3B3]"><span className="text-white font-medium">Theme:</span> {['Dark', 'Light', 'High Contrast'][{dark: 0, light: 1, highContrast: 2}[theme]]}</p>
                </div>
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-white/10">
            <button
              onClick={handleBack}
              disabled={step === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors btn-lift btn-press btn-focus"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>

            <div className="flex items-center gap-3">
              {step < steps.length - 1 && (
                <button
                  onClick={handleSkip}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-[#B3B3B3] hover:text-white hover:bg-white/5 transition-colors btn-lift btn-press btn-focus"
                >
                  Skip
                </button>
              )}
              <button
                onClick={handleNext}
                disabled={
                  (step === 1 && !selectedLanguage) ||
                  (step === 2 && selectedMoods.length < 3)
                }
                className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#1ED760] hover:bg-[#1ED760] text-black font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-colors btn-lift btn-press btn-focus"
              >
                {step === steps.length - 1 ? 'Get Started' : 'Continue'}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}



