import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/i18n/context';
import type { Language } from '@/lib/i18n/translate';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import usFlag from '@/assets/language-flag-us.svg.asset.json';
import bdFlag from '@/assets/language-flag-bd.svg.asset.json';
import pkFlag from '@/assets/language-flag-pk.png.asset.json';

const options: { code: Language; label: string; flag: string }[] = [
  { code: 'en', label: 'English', flag: usFlag.url },
  { code: 'bn', label: 'বাংলা', flag: bdFlag.url },
  { code: 'ur', label: 'اردو', flag: pkFlag.url },
];
export function LanguageSelector() {
  const { language, setLanguage, available } = useLanguage();
  const shown = options.filter(option => available.includes(option.code));
  const [open, setOpen] = useState(false);
  const current = options.find(option => option.code === language) ?? options[1];
  if (!current || shown.length <= 1) return null;
  const flag = (option: typeof current) => <img alt="" aria-hidden="true" src={option.flag} width={24} height={24} className="h-6 w-6 shrink-0 rounded-full object-cover ring-1 ring-home-gold/40" />;
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button variant="ghost" size="sm" aria-label="Language" className="h-8 gap-1 px-1 text-home-gold" translate="no">
        {flag(current)}<ChevronDown className="h-3 w-3" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-44 border-home-gold/40 bg-home-bg bg-cover bg-top p-1.5" dir="ltr">
      {shown.map(option => <Button key={option.code} variant="ghost" onClick={() => { setLanguage(option.code); setOpen(false); }} className="flex w-full justify-start gap-3 font-semibold text-foreground [text-shadow:0_1px_2px_oklch(0_0_0/0.7)]" translate="no" aria-pressed={language === option.code}>
        {flag(option)}<span translate="no" className="flex-1 text-left">{option.label}</span>{language === option.code && <Check className="h-4 w-4 text-home-gold" />}
      </Button>)}
    </PopoverContent>
  </Popover>;
}