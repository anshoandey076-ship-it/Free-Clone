import { useState, useRef, useEffect } from 'react';
import { toWebpThumb, getFallbackThumb } from '../lib/imageUrl';
import { useEscapeKey } from '../lib/useEscapeKey';
import Button from './Button';
import ErrorState from './ErrorState';
import { X, Link2, Check, Twitter, Facebook, MessageSquare, Instagram, QrCode, Share2, Heart, ListMusic, Music, Send } from 'lucide-react';

export default function ShareSheet({
  isOpen,
  onClose,
  track,
  playlist,
  artist,
  type = 'track',
  onToggleLike,
  isLiked = false,
  playlists = [],
  onAddToPlaylist,
  onOpenArtist,
  onNotify,
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [qrCode, setQrCode] = useState(null);
  const qrCanvasRef = useRef(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = type === 'playlist' && playlist
    ? `${origin}/playlist/${encodeURIComponent(playlist.id)}`
    : type === 'artist' && artist
    ? `${origin}/artist/${encodeURIComponent(artist.id)}`
    : type === 'track' && track
    ? `${origin}/search?q=${encodeURIComponent(`${track.title} ${track.artist || ''}`.trim())}`
    : typeof window !== 'undefined'
    ? window.location.href
    : '';

  const shareTitle = type === 'track' && track
    ? `${track.title} by ${track.artist}`
    : type === 'playlist' && playlist
    ? `${playlist.name} playlist`
    : type === 'artist' && artist
    ? `${artist.name} on VibeStream`
    : 'VibeStream — Music & Podcasts';

  const shareText = type === 'track' && track
    ? `Listening to "${track.title}" by ${track.artist} on VibeStream`
    : type === 'playlist' && playlist
    ? `Check out "${playlist.name}" playlist on VibeStream`
    : type === 'artist' && artist
    ? `Discover ${artist.name} on VibeStream`
    : 'Check out VibeStream — Music & Podcasts';

  useEffect(() => {
    if (isOpen) {
      setQrCode(null);
      setCopyError('');
    }
  }, [isOpen, shareUrl]);

  const generateQRCode = () => {
    const url = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=${encodeURIComponent(shareUrl)}`;
    setQrCode(url);
  };

  const copyToClipboard = async () => {
    setCopyError('');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      onNotify?.('Link copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError('Could not copy link automatically. Select and copy the URL manually.');
    }
  };

  const nativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        onNotify?.('Share dialog opened');
      } catch (err) {
        if (err.name !== 'AbortError') {
          copyToClipboard();
        }
      }
    } else {
      copyToClipboard();
    }
  };

  const socialLinks = [
    {
      name: 'Twitter',
      icon: Twitter,
      url: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`,
      color: '#1DA1F2',
    },
    {
      name: 'Facebook',
      icon: Facebook,
      url: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
      color: '#1877F2',
    },
    {
      name: 'WhatsApp',
      icon: Send,
      url: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
      color: '#25D366',
    },
    {
      name: 'Copy for IG',
      icon: Instagram,
      url: '#copy',
      color: '#E4405F',
      copyOnly: true,
    },
    {
      name: 'Messages',
      icon: MessageSquare,
      url: `sms:?body=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
      color: '#007AFF',
    },
  ];

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <div
      data-overlay-modal="true"
      className="fixed inset-0 z-[60] flex items-end md:items-center justify-center bg-black/80 p-4 md:p-0"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm md:max-w-md max-h-[90dvh] overflow-y-auto bg-[#1C1C1C] rounded-md border border-[#7C7C7C]/30 animate-fade-in"
      >
        <div className="flex items-center justify-between p-4 border-b border-[#7C7C7C]/20">
          <h2 className="text-lg font-bold text-white">Share</h2>
          <Button
            variant="ghost"
            size="iconMd"
            onClick={onClose}
            aria-label="Close share sheet"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="p-4 space-y-5">
          {copyError && (
            <ErrorState
              title="Copy failed"
              message={copyError}
              onRetry={copyToClipboard}
              retryLabel="Try again"
              onDismiss={() => setCopyError('')}
            />
          )}
          {/* Content Preview */}
          <div className="flex items-center gap-4 p-3 bg-white/5 rounded-xl">
            {type === 'track' && track && (
              <>
                <img
                  src={toWebpThumb(track.cover, 128)}
                  alt={track.title}
                  width={56}
                  height={56}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const fb = getFallbackThumb(track.id);
                    if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
                  }}
                  className="w-14 h-14 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white truncate">{track.title}</p>
                  <p className="text-sm text-[#B3B3B3] truncate">{track.artist}</p>
                </div>
              </>
            )}
            {type === 'playlist' && playlist && (
              <>
                <div className="w-14 h-14 rounded-lg flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${playlist.accent || '#1ED760'}44, #121212)` }}>
                  <Music className="w-7 h-7" style={{ color: playlist.accent || '#1ED760' }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white truncate">{playlist.name}</p>
                  <p className="text-sm text-[#B3B3B3]">Playlist · {playlist.songIds?.length || 0} songs</p>
                </div>
              </>
            )}
            {type === 'artist' && artist && (
              <>
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#1ED760]/30 to-[#121212] flex items-center justify-center overflow-hidden">
                  {artist.avatar ? (
                    <img
                      src={toWebpThumb(artist.avatar, 128)}
                      alt={artist.name}
                      width={56}
                      height={56}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-2xl font-bold text-white">{artist.name[0]}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white truncate">{artist.name}</p>
                  <p className="text-sm text-[#B3B3B3]">Artist</p>
                </div>
              </>
            )}
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={nativeShare}
              className="col-span-3 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1ED760] hover:bg-[#1ED760] text-black font-bold transition-colors btn-lift btn-press btn-focus"
            >
              <Share2 className="w-5 h-5" />
              <span>Share via...</span>
            </button>
            <button
              type="button"
              onClick={copyToClipboard}
              data-success={copied || undefined}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-colors cursor-pointer btn-lift btn-press btn-focus ${
                copied
                  ? 'bg-[#1ED760]/15 border-[#1ED760] text-[#1ED760]'
                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-white'
              }`}
            >
              {copied ? <Check className="w-5 h-5 text-[#1ED760]" /> : <Link2 className="w-5 h-5 text-white" />}
              <span className="text-xs font-medium">{copied ? 'Copied!' : 'Copy Link'}</span>
            </button>
            <button
              onClick={generateQRCode}
              className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-colors btn-lift btn-press btn-focus"
            >
              <QrCode className="w-5 h-5 text-white" />
              <span className="text-xs font-medium text-white">QR Code</span>
            </button>

          </div>

          {/* QR Code Modal */}
          {qrCode && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4" onClick={() => setQrCode(null)}>
              <div className="bg-[#1C1C1C] border border-[#7C7C7C]/30 rounded-md p-6 text-center max-w-sm w-full animate-fade-in" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-white">QR Code</h3>
                  <button
                    type="button"
                    onClick={() => setQrCode(null)}
                    aria-label="Close QR code"
                    className="p-2 rounded-full text-[#B3B3B3] hover:text-white hover:bg-[#242424] cursor-pointer btn-lift btn-press btn-focus"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="w-[220px] h-[220px] mx-auto mb-4 rounded-md bg-white/5 overflow-hidden flex items-center justify-center">
                  <img src={qrCode} alt="QR Code" width={220} height={220} decoding="async" className="w-[220px] h-[220px] object-contain" />
                </div>
                <p className="text-sm text-[#B3B3B3]">Scan to open in VibeStream</p>
                <button
                  onClick={copyToClipboard}
                  data-success={copied || undefined}
                  className="mt-4 w-full px-4 py-2 rounded-xl bg-[#1ED760] hover:bg-[#1ED760] text-black font-bold btn-lift btn-press btn-focus"
                >
                  Copy Link
                </button>
              </div>
            </div>
          )}

          {/* Social Links */}
          <div className="pt-4 border-t border-[#7C7C7C]/20">
            <p className="text-label-sm font-label text-[#B3B3B3] mb-3">Share to</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {socialLinks.map((social) =>
                social.copyOnly ? (
                  <button
                    key={social.name}
                    type="button"
                    onClick={copyToClipboard}
                    className="w-11 h-11 rounded-full flex items-center justify-center text-white bg-[#242424] hover:opacity-90 transition-opacity cursor-pointer btn-lift btn-press btn-focus"
                    aria-label={`${social.name} link`}
                    title="Copy link to share"
                  >
                    <social.icon className="w-5 h-5" />
                  </button>
                ) : (
                  <a
                    key={social.name}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-11 h-11 rounded-full flex items-center justify-center text-white bg-[#242424] hover:opacity-90 transition-opacity btn-lift btn-press btn-focus"
                    aria-label={`Share on ${social.name}`}
                  >
                    <social.icon className="w-5 h-5" />
                  </a>
                )
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="pt-4 border-t border-white/10 space-y-2">
            {type === 'track' && track && (
              <button
                onClick={() => { onToggleLike?.(track); }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-colors btn-lift btn-press btn-focus"
              >
                <Heart className={`w-5 h-5 ${isLiked ? 'text-[#1ED760] fill-[#1ED760]' : 'text-[#1ED760]'}`} />
                <span>{isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}</span>
              </button>
            )}

            {type === 'track' && track && playlists.length > 0 && (
              <div className="rounded-xl bg-white/5 border border-white/10 overflow-hidden">
                <div className="px-4 py-2 text-label-sm font-label text-[#B3B3B3] border-b border-[#7C7C7C]/20 flex items-center gap-2">
                  <ListMusic className="w-3.5 h-3.5 text-[#1ED760]" />
                  <span>Add to Playlist</span>
                </div>
                <div className="max-h-36 overflow-y-auto">
                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      onClick={() => { onAddToPlaylist?.(pl.id, track); }}
                      className="w-full text-left px-4 py-2.5 text-sm text-white hover:bg-white/10 transition-colors btn-lift btn-press btn-focus"
                    >
                      {pl.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {type === 'track' && track?.artistId && (
              <button
                onClick={() => onOpenArtist?.(track.artistId)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-colors btn-lift btn-press btn-focus"
              >
                <Music className="w-5 h-5 text-[#1ED760]" />
                <span>Go to Artist</span>
              </button>
            )}

            {type === 'artist' && artist?.id && (
              <button
                onClick={() => onOpenArtist?.(artist.id)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-colors btn-lift btn-press btn-focus"
              >
                <Music className="w-5 h-5 text-[#1ED760]" />
                <span>Open Artist</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}



