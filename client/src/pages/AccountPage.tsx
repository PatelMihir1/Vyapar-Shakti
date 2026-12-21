import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, LogOut, Trash2, FileText, Compass, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, setAuthToken } from '../services/api';
import { formatINR, lt, UI_TEXT } from '../i18n/translations';
import { Language } from '../types';

export const AccountPage: React.FC = () => {
  const { language, setLanguage, user, setUser, logout, updateDraft } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [villageOrTown, setVillageOrTown] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);

  const loadAccountData = async () => {
    try {
      const [p, r] = await Promise.all([api.listPlans(), api.listReports()]);
      setPlans(p.plans || []);
      setReports(r.reports || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user) loadAccountData();
  }, [user]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    try {
      if (mode === 'login') {
        const res = await api.login({ email, password });
        setAuthToken(res.token);
        setUser(res.user);
        setMsg(language === 'en' ? 'Welcome back!' : 'सफलतापूर्वक लॉगिन हो गया!');
      } else {
        const res = await api.register({
          name,
          email,
          password,
          preferredLanguage: language,
          villageOrTown,
        });
        setAuthToken(res.token);
        setUser(res.user);
        setMsg(language === 'en' ? 'Account created!' : 'आपका खाता बन गया!');
      }
    } catch (e: any) {
      setErr(e.message || 'Authentication failed.');
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Delete your account and all saved plans? This cannot be undone.')) return;
    try {
      await api.deleteAccount();
      logout();
      setPlans([]);
      setReports([]);
      setMsg('Account and saved data deleted.');
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-forest flex items-center gap-2">
        <User className="h-7 w-7" />
        {lt(UI_TEXT.nav.account, language)}
      </h1>

      {msg && (
        <div className="rounded-2xl bg-forest-tint border border-forest/20 p-3 text-sm font-bold text-forest flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          {msg}
        </div>
      )}
      {err && <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-sm font-bold text-red-800">{err}</div>}

      {!user ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleAuth} className="md:col-span-7 card-surface p-6 sm:p-8 space-y-4">
            <div className="flex gap-2 rounded-2xl bg-offwhite p-1 border border-forest/10">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 rounded-xl py-2.5 text-sm font-extrabold ${
                  mode === 'login' ? 'bg-forest text-cream' : 'text-charcoal-muted'
                }`}
              >
                {language === 'en' ? 'Login' : language === 'gu' ? 'લોગિન' : 'लॉगिन'}
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 rounded-xl py-2.5 text-sm font-extrabold ${
                  mode === 'register' ? 'bg-forest text-cream' : 'text-charcoal-muted'
                }`}
              >
                {language === 'en' ? 'Create Account' : 'नया खाता बनाएं'}
              </button>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-bold mb-1">{language === 'en' ? 'Full Name' : 'पूरा नाम'}</label>
                  <input required value={name} onChange={(e) => setName(e.target.value)} className="input-friendly" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{language === 'en' ? 'Village / Town' : 'गाँव / कस्बा'}</label>
                  <input value={villageOrTown} onChange={(e) => setVillageOrTown(e.target.value)} className="input-friendly" />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold mb-1">Email</label>
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input-friendly" />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">{language === 'en' ? 'Password' : 'पासवर्ड'}</label>
              <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="input-friendly" />
            </div>

            <button type="submit" className="btn-primary w-full">
              {mode === 'login' ? (language === 'en' ? 'Sign In' : 'लॉगिन करें') : language === 'en' ? 'Register Free' : 'खाता बनाएं'}
            </button>
          </form>

          <div className="md:col-span-5 card-surface p-6 space-y-3 bg-forest-tint/40 border border-forest/15">
            <ShieldCheck className="h-8 w-8 text-forest" />
            <h2 className="text-lg font-extrabold text-charcoal">
              {language === 'en' ? 'Registration is Optional' : 'खाता बनाना वैकल्पिक है'}
            </h2>
            <p className="text-sm text-charcoal-muted leading-relaxed">
              {language === 'en'
                ? 'You can freely use business discovery, loan calculators, market analysis and reports without logging in. Create an account only when you want to save and revisit plans later.'
                : 'बिना लॉगिन किए भी आप सभी टूल, लोन कैलकुलेटर और रिपोर्ट उपयोग कर सकते हैं। खाता सिर्फ़ अपनी योजनाएं सुरक्षित रखने के लिए है।'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="card-surface p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xl font-extrabold text-forest">{user.name}</div>
              <div className="text-sm text-charcoal-muted">
                {user.email} {user.villageOrTown ? `• ${user.villageOrTown}` : ''}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="input-friendly !w-auto !py-2 !text-sm"
              >
                <option value="hi">हिन्दी</option>
                <option value="gu">ગુજરાતી</option>
                <option value="en">English</option>
              </select>
              <button type="button" onClick={logout} className="btn-secondary !py-2 !px-4 !text-sm">
                <LogOut className="h-4 w-4" /> {language === 'en' ? 'Logout' : language === 'gu' ? 'લોગઆઉટ' : 'लॉगआउट'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="card-surface p-5 space-y-3">
              <h2 className="text-lg font-extrabold text-charcoal flex items-center gap-2">
                <Compass className="h-5 w-5 text-forest" />
                {language === 'en' ? 'Saved Business Plans' : 'सेव की गई व्यवसाय योजनाएं'} ({plans.length})
              </h2>
              {plans.length === 0 ? (
                <p className="text-sm text-charcoal-muted">No saved plans yet. Start from Find a Business.</p>
              ) : (
                <div className="space-y-2.5">
                  {plans.map((p) => (
                    <div key={p.id} className="rounded-2xl bg-offwhite p-3.5 border border-forest/10 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-charcoal">{p.title}</div>
                        <div className="text-xs text-charcoal-muted">
                          {p.status} • {p.availableMargin ? formatINR(p.availableMargin) : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          updateDraft({
                            planId: p.id,
                            locationName: p.locationName || '',
                            availableMargin: p.availableMargin || 100000,
                            businessType: p.businessType || 'dairy',
                          });
                          navigate('/loan-assistant');
                        }}
                        className="btn-primary !py-1.5 !px-3 !text-xs"
                      >
                        Open
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card-surface p-5 space-y-3">
              <h2 className="text-lg font-extrabold text-charcoal flex items-center gap-2">
                <FileText className="h-5 w-5 text-forest" />
                {language === 'en' ? 'Saved Reports' : 'पिछली रिपोर्ट'} ({reports.length})
              </h2>
              {reports.length === 0 ? (
                <p className="text-sm text-charcoal-muted">No saved reports yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {reports.map((r) => (
                    <div key={r.id} className="rounded-2xl bg-offwhite p-3.5 border border-forest/10 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-charcoal">{r.title}</div>
                        <div className="text-xs text-charcoal-muted">
                          {new Date(r.createdAt).toLocaleDateString('en-IN')} {r.isDemo ? '• DEMO' : ''}
                        </div>
                      </div>
                      <a href={`/api/reports/${r.id}/pdf`} className="btn-secondary !py-1.5 !px-3 !text-xs">
                        PDF
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card-surface p-5 border border-rose-200 bg-rose-50/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-extrabold text-rose-900">
                {language === 'en' ? 'Privacy Control' : 'गोपनीयता नियंत्रण'}
              </div>
              <div className="text-xs text-rose-800">
                {language === 'en'
                  ? 'Permanently delete your account and all saved plans/reports.'
                  : 'अपना खाता और सभी सेव की गई योजनाएं स्थायी रूप से हटाएं।'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
            >
              <Trash2 className="h-4 w-4" />
              {language === 'en' ? 'Delete My Data' : language === 'gu' ? 'મારો ડેટા કાઢી નાખો' : 'मेरा डेटा हटाएं'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
