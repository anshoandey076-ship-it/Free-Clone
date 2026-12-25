import { useEffect } from 'react';

/**
 * Invokes `onClose` when the user presses Escape while `isOpen` is true.
 */
export function useEscapeKey(isOpen, onClose) {
  useEffect(() => {
    if (!isOpen || !onClose) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);
}
