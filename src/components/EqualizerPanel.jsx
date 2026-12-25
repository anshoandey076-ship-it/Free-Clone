import React, { useRef, useEffect, useState } from 'react';
import { SlidersHorizontal, Zap, Music, Headphones, Film, Mic, RotateCcw, X } from 'lucide-react';
import { useEscapeKey } from '../lib/useEscapeKey';
import { useButtonFeedback } from '../lib/useButtonFeedback';

const EQ_PRESETS = {
  flat: { name: 'Flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], icon: SlidersHorizontal },
  bass: { name: 'Bass Boost', gains: [6, 4, 2, 0, -2, -4, -4, -4, -4, -4], icon: Zap },
  acoustic: { name: 'Acoustic', gains: [2, 2, 1, 0, 0, 1, 2, 2, 2, 1], icon: Music },
  classical: { name: 'Classical', gains: [3, 2, 1, 0, 0, 0, 1, 2, 3, 3], icon: Film },
  dance: { name: 'Dance', gains: [4, 3, 1, 0, -1, 0, 1, 2, 3, 4], icon: Zap },
  deep: { name: 'Deep', gains: [5, 4, 3, 2, 1, 0, -1, -2, -2, -3], icon: Headphones },
  hiphop: { name: 'Hip Hop', gains: [5, 3, 1, 0, -1, -1, 0, 1, 3, 4], icon: Mic },
  jazz: { name: 'Jazz', gains: [3, 2, 1, 0, 1, 2, 3, 2, 1, 0], icon: Music },
  lounge: { name: 'Lounge', gains: [2, 2, 1, 0, 0, 0, 1, 2, 2, 1], icon: Headphones },
  pop: { name: 'Pop', gains: [-1, 0, 1, 2, 3, 2, 1, 0, -1, -1], icon: Music },
  rock: { name: 'Rock', gains: [4, 3, 1, -2, -3, -2, 0, 2, 4, 4], icon: Zap },
  spoken: { name: 'Spoken Word', gains: [0, 0, 0, 2, 4, 4, 2, 0, 0, 0], icon: Mic },
  treble: { name: 'Treble Boost', gains: [-4, -4, -3, -2, -1, 0, 1, 2, 3, 4], icon: Zap },
  vocal: { name: 'Vocal', gains: [0, 0, 1, 2, 3, 3, 2, 1, 0, 0], icon: Mic },
};

const FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export function useEqualizer(audioRef) {
  const audioContextRef = useRef(null);
  const filtersRef = useRef([]);
  const sourceRef = useRef(null);
  const isEnabledRef = useRef(false);
  const presetRef = useRef('flat');

  const initAudioContext = () => {
    if (audioContextRef.current) return audioContextRef.current;

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();

    audioContextRef.current = ctx;
    filtersRef.current = FREQUENCIES.map((freq) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = 1;
      filter.gain.value = 0;
      return filter;
    });

    for (let i = 0; i < filtersRef.current.length - 1; i++) {
      filtersRef.current[i].connect(filtersRef.current[i + 1]);
    }

    return ctx;
  };

  const connect = () => {
    if (!audioRef.current) return;

    try {
      const ctx = initAudioContext();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      // HTMLMediaElement audio source can only be created ONCE per audio element.
      if (!sourceRef.current) {
        try {
          sourceRef.current = ctx.createMediaElementSource(audioRef.current);
          sourceRef.current.connect(filtersRef.current[0]);
          filtersRef.current[filtersRef.current.length - 1].connect(ctx.destination);
        } catch (err) {
          console.warn('Media element source already connected or failed:', err);
        }
      }
      isEnabledRef.current = true;
    } catch (e) {
      console.warn('Web Audio API not supported or failed:', e);
    }
  };

  const disconnect = () => {
    isEnabledRef.current = false;
  };

  const setPreset = (presetName) => {
    const preset = EQ_PRESETS[presetName];
    if (!preset) return;
    if (audioContextRef.current?.state === 'suspended') {
      audioContextRef.current.resume().catch(() => {});
    }
    presetRef.current = presetName;
    filtersRef.current.forEach((filter, i) => {
      if (filter?.gain) {
        filter.gain.value = preset.gains[i];
      }
    });
  };

  const setGain = (index, gain) => {
    if (audioContextRef.current?.state === 'suspended') {
      audioContextRef.current.resume().catch(() => {});
    }
    if (filtersRef.current[index]?.gain) {
      filtersRef.current[index].gain.value = Math.max(-12, Math.min(12, gain));
    }
  };

  const getGains = () => {
    return filtersRef.current.map((f) => f?.gain?.value ?? 0);
  };

  return {
    connect,
    disconnect,
    setPreset,
    setGain,
    getGains,
    currentPreset: presetRef.current,
    isEnabled: isEnabledRef.current,
  };
}

export default function EqualizerPanel({ isOpen, audioRef, onClose }) {
  const [activePreset, setActivePreset] = useState('flat');
  const [customGains, setCustomGains] = useState(FREQUENCIES.map(() => 0));
  const [isCustom, setIsCustom] = useState(false);
  const eq = useEqualizer(audioRef);
  const eqRef = useRef(eq);
  eqRef.current = eq;
  const resetFeedback = useButtonFeedback(900);

  useEffect(() => {
    if (!isOpen) return;
    try {
      eqRef.current.connect();
      eqRef.current.setPreset(activePreset);
      setCustomGains(eqRef.current.getGains());
    } catch (e) {
      console.warn('Equalizer init error:', e);
    }
  }, [isOpen, audioRef]);

  const handlePresetChange = (preset) => {
    setActivePreset(preset);
    setIsCustom(false);
    if (eqRef.current) {
      eqRef.current.setPreset(preset);
      setCustomGains(eqRef.current.getGains());
    }
  };

  const handleGainChange = (index, value) => {
    const numValue = Math.round(value);
    const next = [...customGains];
    next[index] = numValue;
    setCustomGains(next);
    if (eqRef.current) {
      eqRef.current.setGain(index, numValue);
      const preset = Object.entries(EQ_PRESETS).find(([, p]) =>
        p.gains.every((g, i) => g === next[i])
      );
      setActivePreset(preset ? preset[0] : 'flat');
      setIsCustom(!preset);
    }
  };

  const handleReset = () => {
    handlePresetChange('flat');
    resetFeedback.triggerSuccess();
  };

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <div
      data-overlay-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Equalizer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col bg-[#1C1C1C] border border-[#7C7C7C]/30 rounded-md animate-fade-in"
      >
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5 text-[#1ED760]" />
          Equalizer
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={handleReset}
            data-success={resetFeedback.isSuccess || undefined}
            title="Reset equalizer to Flat"
            className="px-3 py-1.5 rounded-full bg-[#1E1E1E] hover:bg-[#282828] text-xs font-semibold text-white border border-white/10 transition-colors btn-lift btn-press btn-focus"
          >
            <RotateCcw className="w-3.5 h-3.5 inline-block mr-1" />
            Flat
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors btn-lift btn-press btn-focus"
            aria-label="Close equalizer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
        {/* Presets */}
        <section>
          <h3 className="text-label-sm font-label text-[#B3B3B3] mb-3">Presets</h3>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {Object.entries(EQ_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                onClick={() => handlePresetChange(key)}
                className={`relative px-3 py-2.5 rounded-md text-left text-sm font-medium transition-colors cursor-pointer btn-lift btn-press btn-focus ${
                  activePreset === key && !isCustom
                    ? 'bg-[#242424] border border-[#1ED760] text-[#1ED760]'
                    : 'bg-[#242424] hover:bg-[#242424]/80 text-white border border-transparent'
                }`}
              >
                <preset.icon className="w-4 h-4 mb-1" />
                <span className="block">{preset.name}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Custom 10-band EQ */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-label-sm font-label text-[#B3B3B3]">
              {isCustom ? 'Custom' : 'Manual'}
            </h3>
            {isCustom && (
              <span className="text-xs text-[#1ED760]">Modified from {EQ_PRESETS[activePreset]?.name || 'Flat'}</span>
            )}
          </div>
          <div className="overflow-x-auto pb-2 no-scrollbar">
            <div className="flex items-end justify-between gap-2 h-44 px-2 min-w-[480px] sm:min-w-0">
              {FREQUENCIES.map((freq, i) => (
                <div key={freq} className="flex flex-col items-center justify-end gap-2 flex-1 min-w-[40px] h-full">
                  <div className="relative w-10 h-28 flex items-center justify-center">
                    <input
                      type="range"
                      min="-12"
                      max="12"
                      value={customGains[i]}
                      onChange={(e) => handleGainChange(i, e.target.value)}
                      className="spotify-slider w-28 h-2 -rotate-90 origin-center"
                      style={{
                        background: `linear-gradient(to right, #1ED760 ${((customGains[i] + 12) / 24) * 100}%, #4d4d4d ${((customGains[i] + 12) / 24) * 100}%)`,
                      }}
                      aria-label={`${freq} Hz gain`}
                    />
                  </div>
                  <span className="text-[11px] tabular-nums text-[#B3B3B3]">
                    {customGains[i] > 0 ? '+' : ''}{customGains[i]}
                  </span>
                  <span className="text-[11px] text-[#B3B3B3] font-medium">
                    {freq >= 1000 ? `${freq / 1000}k` : freq}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Volume Normalization */}
        <section className="pt-4 border-t border-white/10">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-white">Volume Normalization</p>
              <p className="text-xs text-[#B3B3B3]">Not available in this build (no loudness normalization engine wired).</p>
            </div>
            <span className="text-[11px] font-semibold text-[#A7A7A7] bg-white/[0.06] px-2.5 py-1 rounded-full border border-white/10 shrink-0">
              Unavailable
            </span>
          </div>
        </section>
      </div>
      </div>
    </div>
  );
}
