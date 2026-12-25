import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  Check,
  Music,
  Moon,
  Contrast,
  Target,
  Zap,
  Waves,
  Disc3,
  Compass,
  Headphones,
  Film,
  Radio,
} from 'lucide-react';

const LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', badge: 'EN' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', badge: 'HI' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', badge: 'TA' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', badge: 'TE' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', badge: 'BN' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', badge: 'MR' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', badge: 'GU' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', badge: 'KN' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', badge: 'ML' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', badge: 'PA' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', badge: 'ES' },
  { code: 'fr', name: 'French', nativeName: 'Français', badge: 'FR' },
];

const MOODS = [
  { id: 'focus', name: 'Focus', Icon: Target, desc: 'Deep work & study' },
  { id: 'workout', name: 'Workout', Icon: Zap, desc: 'High energy beats' },
  { id: 'chill', name: 'Chill', Icon: Waves, desc: 'Relax & unwind' },
  { id: 'party', name: 'Party', Icon: Disc3, desc: 'Upbeat rhythms' },
  { id: 'commute', name: 'Commute', Icon: Compass, desc: 'Travel companions' },
  { id: 'sleep', name: 'Sleep', Icon: Moon, desc: 'Wind down gently' },
  { id: 'devotional', name: 'Acoustic', Icon: Headphones, desc: 'Calm & unplugged' },
  { id: 'bollywood', name: 'Cinema', Icon: Film, desc: 'Soundtracks & hits' },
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
                <div className="w-20 h-20 mx-auto mb-6 rounded-xl bg-[#242424] border border-[#1ED760]/40 flex items-center justify-center">
                  <Radio className="w-10 h-10 text-[#1ED760]" />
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
                    <span className="w-9 h-9 rounded-md bg-[#242424] border border-white/10 flex items-center justify-center text-xs font-bold text-[#B3B3B3] shrink-0">
                      {lang.badge}
                    </span>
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
                {MOODS.map((mood) => {
                  const MoodIcon = mood.Icon;
                  const active = selectedMoods.includes(mood.id);
                  return (
                    <button
                      key={mood.id}
                      type="button"
                      onClick={() => setSelectedMoods((prev) =>
                        prev.includes(mood.id)
                          ? prev.filter((m) => m !== mood.id)
                          : [...prev, mood.id]
                      )}
                      className={`relative rounded-md p-4 text-left transition-colors cursor-pointer btn-lift btn-press btn-focus ${
                        active
                          ? 'bg-[#242424] border border-[#1ED760]'
                          : 'bg-[#242424]/70 hover:bg-[#242424] border border-white/[0.08]'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-md bg-[#1C1C1C] flex items-center justify-center mb-3">
                        <MoodIcon className={`w-4 h-4 ${active ? 'text-[#1ED760]' : 'text-[#B3B3B3]'}`} />
                      </div>
                      <p className="font-bold text-white">{mood.name}</p>
                      <p className="text-xs text-[#B3B3B3] mt-0.5">{mood.desc}</p>
                      {active && (
                        <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-[#1ED760] flex items-center justify-center">
                          <Check className="w-3.5 h-3.5 text-black" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {step === 3 && (
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'dark', name: 'Spotify Dark', icon: Moon, desc: 'Calm low-light canvas' },
                  { id: 'highContrast', name: 'High Contrast', icon: Contrast, desc: 'Crisp borders & maximum legibility' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`relative p-4 rounded-md text-center transition-colors cursor-pointer btn-lift btn-press btn-focus ${
                      theme === t.id
                        ? 'bg-[#242424] border border-[#1ED760]'
                        : 'bg-[#242424]/70 hover:bg-[#242424] border border-white/[0.08]'
                    }`}
                  >
                    <t.icon className={`w-7 h-7 mx-auto mb-2 ${theme === t.id ? 'text-[#1ED760]' : 'text-white'}`} />
                    <p className="font-semibold text-white">{t.name}</p>
                    <p className="text-xs text-[#B3B3B3] mt-1">{t.desc}</p>
                    {theme === t.id && (
                      <div className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[#1ED760] flex items-center justify-center">
                        <Check className="w-3.5 h-3.5 text-black" />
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
                  <p className="text-[#B3B3B3]"><span className="text-white font-medium">Theme:</span> {theme === 'highContrast' ? 'High Contrast' : 'Spotify Dark'}</p>
                </div>
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-white/10">
            <button
              onClick={handleBack}
              disabled={step === 0}
              data-disabled-reason={step === 0 ? 'You are on the first step' : undefined}
              title={step === 0 ? 'You are on the first step' : 'Previous step'}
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
              {(() => {
                const nextDisabledReason =
                  step === 1 && !selectedLanguage
                    ? 'Select a language to continue'
                    : step === 2 && selectedMoods.length < 3
                    ? `Pick ${3 - selectedMoods.length} more mood${3 - selectedMoods.length === 1 ? '' : 's'} to continue`
                    : undefined;
                return (
                  <button
                    onClick={handleNext}
                    disabled={Boolean(nextDisabledReason)}
                    data-disabled-reason={nextDisabledReason}
                    title={nextDisabledReason || (step === steps.length - 1 ? 'Finish setup' : 'Next step')}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#1ED760] hover:bg-[#1ED760] text-black font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-colors btn-lift btn-press btn-focus"
                  >
                    {step === steps.length - 1 ? 'Get Started' : 'Continue'}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}



