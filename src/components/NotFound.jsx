import React from 'react';
import { AlertTriangle, ArrowLeft, Home, Search } from 'lucide-react';
import Button from './Button';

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
        <Button
          variant="primary"
          size="md"
          onClick={() => onNavigate?.({ type: 'home' })}
        >
          <Home className="w-4 h-4" />
          <span>Go Home</span>
        </Button>
        <Button
          variant="secondary"
          size="md"
          onClick={() => onNavigate?.({ type: 'search' })}
        >
          <Search className="w-4 h-4" />
          <span>Search</span>
        </Button>
        <Button
          variant="ghost"
          size="md"
          onClick={() => {
            if (window.history.length > 1) window.history.back();
            else onNavigate?.({ type: 'home' });
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Go Back</span>
        </Button>
      </div>
    </div>
  );
}
