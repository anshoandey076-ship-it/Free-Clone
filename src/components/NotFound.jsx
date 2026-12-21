import React from 'react';
import { AlertTriangle, ArrowLeft, Home, Search } from 'lucide-react';

export default function NotFound({ onNavigate }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 sm:px-6 py-12">
      <div className="w-16 h-16 rounded-full bg-[#1C1C1C] border border-[#FF4D4D]/40 flex items-center justify-center mb-6 text-[#FF4D4D]">
        <AlertTriangle className="w-8 h-8" />
      </div>
      <h1 className="text-4xl sm:text-5xl font-spotify-title font-bold text-white mb-2">
        404
      </h1>
      <p className="text-body-lg text-[#B3B3B3] mb-8 max-w-md mx-auto">
        Page not found. The track, artist, or podcast you are looking for isn&apos;t here.
      </p>
      <div className="flex flex-wrap gap-3 justify-center">
        <button
          type="button"
          onClick={() => onNavigate?.({ type: 'home' })}
          className="btn-primary h-[44px] px-6 btn-lift btn-press btn-focus"
        >
          <Home className="w-4 h-4" />
          <span>Go Home</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate?.({ type: 'search' })}
          className="btn-secondary h-[44px] px-6 btn-lift btn-press btn-focus"
        >
          <Search className="w-4 h-4" />
          <span>Search</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) window.history.back();
            else onNavigate?.({ type: 'home' });
          }}
          className="btn-tertiary h-[44px] px-5 btn-lift btn-press btn-focus"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Go Back</span>
        </button>
      </div>
    </div>
  );
}
