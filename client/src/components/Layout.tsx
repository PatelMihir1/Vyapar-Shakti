import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Home,
  Compass,
  Calculator,
  Landmark,
  FileText,
  HelpCircle,
  Menu,
  X,
  MessageSquare,
  User,
  RotateCcw,
  Volume2,
  MapPin,
  CalendarClock,
  Globe,
  AlertCircle,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useVoice } from '../context/VoiceContext';
import { lt, UI_TEXT } from '../i18n/translations';
import { Language } from '../types';
import { VyaparShaktiLogo } from './VyaparShaktiLogo';
import { MicButton, SpeakButton } from './VoiceControls';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { language, setLanguage, user, helpOpen, setHelpOpen, lastHelpText } = useApp();
  const { speak, repeatLast, voiceError, clearError } = useVoice();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const navigate = useNavigate();

  useEffect(() => {
    const onUp = () => setIsOnline(true);
    const onDown = () => setIsOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  const headerLinks = [
    { to: '/', label: UI_TEXT.nav.home, icon: Home },
    { to: '/find-business', label: UI_TEXT.nav.findBusiness, icon: Compass },
    { to: '/reports', label: { hi: 'मेरा बिजनेस प्लान', gu: 'મારો બિઝનેસ પ્લાન', en: 'My Business Plan' }, icon: FileText },
  ];

  const allDrawerLinks = [
    { to: '/', label: UI_TEXT.nav.home, icon: Home },
    { to: '/find-business', label: UI_TEXT.nav.findBusiness, icon: Compass },
    { to: '/market-analysis', label: UI_TEXT.nav.market, icon: MapPin },
    { to: '/feasibility', label: UI_TEXT.nav.feasibility, icon: Calculator },
    { to: '/loan-assistant', label: UI_TEXT.nav.loans, icon: Landmark },
    { to: '/repayment', label: UI_TEXT.nav.repayment, icon: CalendarClock },
    { to: '/reports', label: UI_TEXT.nav.reports, icon: FileText },
    { to: '/assistant', label: UI_TEXT.nav.assistant, icon: MessageSquare },
    { to: '/account', label: UI_TEXT.nav.account, icon: User },
  ];

  const handleGlobalVoiceRoute = (spoken: string) => {
    const t = spoken.toLowerCase();
    if (/loan|लोन|લોન|कर्ज|ब्याज|व्याज/.test(t)) {
      navigate('/loan-assistant');
    } else if (/market|बाजार|बज़ार|બજાર|competition/.test(t)) {
      navigate('/market-analysis');
    } else if (/report|रिपोर्ट|રિપોર્ટ|pdf/.test(t)) {
      navigate('/reports');
    } else if (/profit|नफा|मुनाफा|નફો|खर्च|feasib/.test(t)) {
      navigate('/feasibility');
    } else if (/emi|किस्त|હપ્તો|repay/.test(t)) {
      navigate('/repayment');
    } else {
      navigate(`/assistant?q=${encodeURIComponent(spoken)}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream text-charcoal pb-20 lg:pb-0 overflow-x-hidden">
      {/* Offline Notice for Rural Patchy Android Connectivity */}
      {!isOnline && (
        <div className="no-print sticky top-0 z-50 flex items-center justify-center gap-2 bg-charcoal px-3 py-2 text-xs sm:text-sm font-bold text-cream">
          <WifiOff className="h-4 w-4 shrink-0 text-saffron" />
          <span>
            {language === 'en'
              ? 'No internet connection — saved screens still open; live API & maps need signal.'
              : language === 'gu'
              ? 'ઇન્ટરનેટ બંધ છે — સેવ કરેલા પેજ ખુલશે; નકશો અને AI માટે નેટવર્ક જરૂરી છે.'
              : 'इंटरनेट बंद है — सेव पेज खुलते रहेंगे; मैप और ऑनलाइन सेवा के लिए नेटवर्क ज़रूरी है।'}
          </span>
        </div>
      )}

      {/* Global voice error banner */}
      {voiceError && (
        <div className="no-print sticky top-0 z-50 flex items-center justify-between gap-3 bg-amber-100 border-b border-saffron px-4 py-2.5 text-sm font-medium text-amber-950">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-800" />
            <span>{voiceError}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            className="rounded-lg px-2 py-1 text-xs font-bold hover:bg-amber-200"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <header className="no-print sticky top-0 z-40 border-b border-forest/10 bg-cream/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-3 sm:px-6">
          <div className="flex h-16 sm:h-20 items-center justify-between gap-2 sm:gap-3">
            <Link to="/" className="shrink-0">
              <VyaparShaktiLogo />
            </Link>

            {/* Desktop Nav — Simplified 4 main destinations: Home, Find Business, My Business Plan, Help */}
            <nav className="hidden lg:flex items-center gap-1.5">
              {headerLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `rounded-xl px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-forest text-cream shadow-sm'
                        : 'text-charcoal hover:bg-forest-tint hover:text-forest'
                    }`
                  }
                >
                  {lt(item.label, language)}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="rounded-xl px-4 py-2 text-sm font-bold text-charcoal hover:bg-forest-tint hover:text-forest transition-colors whitespace-nowrap"
              >
                {lt(UI_TEXT.nav.help, language)}
              </button>
            </nav>

            {/* Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Prominent 3-Language Selector: English | हिन्दी | ગુજરાતી */}
              <div className="inline-flex items-center rounded-xl border border-forest/20 bg-white p-0.5 shadow-sm">
                <Globe className="ml-1.5 h-3.5 w-3.5 text-forest hidden sm:block" />
                {(
                  [
                    { code: 'en', label: 'EN', full: 'English' },
                    { code: 'hi', label: 'हिन्दी', full: 'हिन्दी' },
                    { code: 'gu', label: 'ગુજરાતી', full: 'ગુજરાતી' },
                  ] as { code: Language; label: string; full: string }[]
                ).map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLanguage(l.code)}
                    title={l.full}
                    className={`rounded-lg px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-extrabold transition-colors whitespace-nowrap ${
                      language === l.code
                        ? 'bg-forest text-cream'
                        : 'text-charcoal-muted hover:bg-forest-tint hover:text-forest'
                    }`}
                  >
                    <span className="sm:hidden">{l.label}</span>
                    <span className="hidden sm:inline">{l.full}</span>
                  </button>
                ))}
              </div>

              <Link
                to="/account"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-forest-tint px-2.5 py-2 text-sm font-bold text-forest hover:bg-forest hover:text-cream transition-colors"
                title={lt(UI_TEXT.nav.account, language)}
              >
                <User className="h-4 w-4" />
                {user && <span className="hidden xl:inline max-w-[80px] truncate">{user.name.split(' ')[0]}</span>}
              </Link>

              <button
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                className="inline-flex lg:hidden items-center justify-center rounded-xl border border-forest/20 bg-white p-2 text-forest"
                aria-label="Menu"
              >
                {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Hamburger Dropdown */}
        {menuOpen && (
          <div className="lg:hidden border-t border-forest/10 bg-white px-4 py-3 shadow-lg">
            <div className="grid grid-cols-2 gap-2">
              {allDrawerLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold ${
                        isActive ? 'bg-forest text-cream' : 'bg-offwhite text-charcoal hover:bg-forest-tint'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{lt(item.label, language)}</span>
                  </NavLink>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <MicButton
                onResult={(txt) => {
                  setMenuOpen(false);
                  handleGlobalVoiceRoute(txt);
                }}
                label={lt(UI_TEXT.hero.ctaVoice, language)}
                className="flex-1"
              />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setHelpOpen(true);
                }}
                className="btn-secondary !py-2.5 !px-4 !text-sm"
              >
                <HelpCircle className="h-4 w-4" />
                {lt(UI_TEXT.nav.help, language)}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Persistent Floating Voice & Help Bar (Desktop) */}
      <div className="no-print fixed bottom-6 right-6 z-40 hidden lg:flex flex-col items-end gap-2.5">
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border-2 border-forest/20 bg-white px-4 py-2.5 text-sm font-bold text-forest shadow-lift hover:bg-forest-tint transition-all"
        >
          <HelpCircle className="h-5 w-5" />
          <span>{lt(UI_TEXT.nav.help, language)}</span>
        </button>
        <MicButton
          onResult={handleGlobalVoiceRoute}
          label={lt(UI_TEXT.hero.ctaVoice, language)}
          size="lg"
          className="!rounded-full shadow-lift"
        />
      </div>

      {/* Mobile Bottom Navigation — 4 main destinations, Android gesture-bar safe, 52px+ touch targets */}
      <nav
        className="no-print fixed bottom-0 left-0 right-0 z-40 flex lg:hidden items-center justify-around border-t border-forest/15 bg-white px-1 pt-1.5 shadow-[0_-4px_18px_rgba(0,0,0,0.08)]"
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
      >
        {[
          { to: '/', label: UI_TEXT.nav.home, icon: Home },
          { to: '/find-business', label: UI_TEXT.nav.findBusiness, icon: Compass },
          { to: '/reports', label: { hi: 'मेरा प्लान', gu: 'મારો પ્લાન', en: 'My Plan' }, icon: FileText },
          { to: '/assistant', label: UI_TEXT.nav.help, icon: HelpCircle },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 min-h-[52px] min-w-[68px] flex-1 rounded-xl px-1 py-1 text-[11px] font-bold transition-colors ${
                  isActive ? 'text-forest bg-forest-tint' : 'text-charcoal-muted active:bg-forest-tint/50'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-[78px]">{lt(item.label, language)}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Help Modal */}
      {helpOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-cream p-6 shadow-2xl border-2 border-forest/15">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-forest flex items-center gap-2">
                <HelpCircle className="h-6 w-6" />
                {lt(UI_TEXT.nav.help, language)}
              </h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-xl p-1.5 hover:bg-forest-tint"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-sm sm:text-base text-charcoal leading-relaxed bg-white p-4 rounded-2xl border border-forest/10">
              {lastHelpText}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => speak(lastHelpText)}
                className="btn-primary !py-2.5 !text-sm"
              >
                <Volume2 className="h-4 w-4" />
                {lt(UI_TEXT.common.listen, language)}
              </button>
              <button
                type="button"
                onClick={repeatLast}
                className="btn-secondary !py-2.5 !text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                {lt(UI_TEXT.common.repeat, language)}
              </button>
            </div>
            <div className="mt-3 space-y-2">
              <SpeakButton
                text={lt(UI_TEXT.common.disclaimerShort, language)}
                label={
                  language === 'en'
                    ? 'Listen to Disclaimer'
                    : language === 'gu'
                    ? 'અસ્વીકરણ સાંભળો'
                    : 'अस्वीकरण सुनें'
                }
                className="w-full justify-center"
              />
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(false);
                  navigate('/assistant');
                }}
                className="btn-saffron w-full !py-2.5 !text-sm"
              >
                <MessageSquare className="h-4 w-4" />
                {lt(UI_TEXT.nav.assistant, language)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setHelpOpen(false);
                  navigate(-1);
                }}
                className="w-full rounded-xl py-2 text-sm font-bold text-charcoal-muted hover:bg-forest-tint"
              >
                ← {lt(UI_TEXT.common.back, language)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="no-print mt-12 border-t border-forest/10 bg-forest text-cream">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <VyaparShaktiLogo inverted />
              <p className="mt-3 text-sm text-forest-tint/90 max-w-sm leading-relaxed">
                {lt(UI_TEXT.common.disclaimerShort, language)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm font-semibold">
              <Link to="/" className="hover:text-saffron">{lt(UI_TEXT.footer.about, language)}</Link>
              <Link to="/find-business" className="hover:text-saffron">{lt(UI_TEXT.footer.howItWorks, language)}</Link>
              <Link to="/market-analysis" className="hover:text-saffron">{lt(UI_TEXT.nav.market, language)}</Link>
              <Link to="/repayment" className="hover:text-saffron">{lt(UI_TEXT.nav.repayment, language)}</Link>
              <Link to="/assistant" className="hover:text-saffron">{lt(UI_TEXT.footer.contact, language)}</Link>
              <Link to="/account" className="hover:text-saffron">{lt(UI_TEXT.footer.privacy, language)}</Link>
              <Link to="/loan-assistant" className="hover:text-saffron">{lt(UI_TEXT.footer.terms, language)}</Link>
              <Link to="/reports" className="hover:text-saffron">{lt(UI_TEXT.footer.disclaimer, language)}</Link>
            </div>
            <div className="flex flex-col items-start md:items-end gap-3">
              <div className="text-xs font-bold uppercase tracking-wider text-saffron-light">
                {language === 'hi' ? 'भाषा चुनें' : language === 'gu' ? 'ભાષા પસંદ કરો' : 'Language'}
              </div>
              <div className="inline-flex rounded-xl bg-forest-dark p-1">
                {(
                  [
                    { code: 'en', label: 'English' },
                    { code: 'hi', label: 'हिन्दी' },
                    { code: 'gu', label: 'ગુજરાતી' },
                  ] as { code: Language; label: string }[]
                ).map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLanguage(l.code)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                      language === l.code ? 'bg-saffron text-charcoal' : 'text-cream/80 hover:text-white'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <div className="text-xs text-forest-tint/75">
                © {new Date().getFullYear()} Vyapar Shakti (व्यापार शक्ति)
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
