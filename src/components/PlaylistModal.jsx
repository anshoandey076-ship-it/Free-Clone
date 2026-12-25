import React, { useState } from 'react';
import { X } from 'lucide-react';
import ActionButton from './ActionButton';
import { useEscapeKey } from '../lib/useEscapeKey';

const ACCENTS = ['#1ED760', '#38bdf8', '#f472b6', '#a78bfa', '#fb923c', '#2dd4bf'];

export default function PlaylistModal({ isOpen, onClose, onCreate }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [accent, setAccent] = useState(ACCENTS[0]);

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate({
      name: trimmed,
      description: description.trim() || 'Custom user playlist',
      accent,
    });
    setName('');
    setDescription('');
    setAccent(ACCENTS[0]);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create New Playlist"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#1C1C1C] border border-[#7C7C7C]/30 rounded-md p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white">Create New Playlist</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 cursor-pointer btn-lift btn-press btn-focus"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#B3B3B3] mb-1.5">
              Playlist Name
            </label>
            <input
              type="text"
              autoFocus
              required
              maxLength={48}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Evening Drive"
              className="w-full bg-[#121212] border border-[#7C7C7C]/30 focus:border-[#1ED760] rounded-md px-3.5 py-2.5 text-sm text-white placeholder-[#B3B3B3] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#B3B3B3] mb-1.5">
              Description (optional)
            </label>
            <input
              type="text"
              maxLength={90}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description"
              className="w-full bg-[#121212] border border-[#7C7C7C]/30 focus:border-[#1ED760] rounded-md px-3.5 py-2.5 text-sm text-white placeholder-[#B3B3B3] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#B3B3B3] mb-2">
              Accent Color
            </label>
            <div className="flex items-center gap-2.5">
              {ACCENTS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setAccent(color)}
                  aria-label={`Select color ${color}`}
                  className={`w-7 h-7 rounded-full transition-transform cursor-pointer btn-lift btn-press btn-focus ${
                    accent === color ? 'scale-115 ring-2 ring-white' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-start justify-end gap-2.5 pt-2">
            <ActionButton
              type="button"
              variant="ghost"
              fullWidth={false}
              onClick={onClose}
              className="h-[42px] px-4"
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              fullWidth={false}
              disabled={!name.trim()}
              disabledReason={!name.trim() ? 'Enter a playlist name' : undefined}
              className="h-[42px] px-6"
            >
              Create
            </ActionButton>
          </div>
        </form>
      </div>
    </div>
  );
}




