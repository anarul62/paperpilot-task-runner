import { useEffect, useState } from 'react';
import { externalGameFrame } from '@/lib/game-frame';

export function GameFrame({ url }: { url: string }) {
  const [origin, setOrigin] = useState('');
  useEffect(() => { setOrigin(window.location.origin); }, []);
  if (!origin) return <p className="p-6 text-center text-sm text-white/70">লোড হচ্ছে…</p>;
  const frame = externalGameFrame(url, origin);
  if (!frame) return <p className="p-6 text-center text-sm text-red-300">গেমের জন্য বাইরের সাইটের সঠিক লিংক দিন</p>;
  return (
    <iframe
      src={frame.url}
      sandbox={frame.sandbox}
      title="Game"
      className="h-full w-full border-0"
      allow="autoplay; fullscreen; clipboard-write; payment"
      allowFullScreen
    />
  );
}