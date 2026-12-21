import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getAuthToken, setAuthToken } from '../services/api';
import { ActiveDraft, CategoryItem, Language, UserProfile } from '../types';

const DEFAULT_DRAFT: ActiveDraft = {
  locationName: 'Anand, Gujarat',
  availableMargin: 100000,
  businessType: 'dairy',
  selectedBusinessTitle: '',
  hasSpace: true,
  experienceLevel: 'BEGINNER',
  dailyCustomers: 65,
  sellingPrice: 68,
  productCost: 50,
  workingDaysPerMonth: 26,
  rent: 3500,
  electricity: 2800,
  transport: 3200,
  employees: 6000,
  otherExpenses: 1500,
  workingCapitalMonths: 2,
  moratoriumInterestMode: 'ACCRUED_SEPARATELY',
  radiusKm: 5,
  selectedLocation: null,
  existingEquipment: '',
  preferredScale: 'SMALL',
  observedHouseholds: null,
  observedCompetitorsCount: null,
  manualCompetitors: [],
};

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  user: UserProfile | null;
  setUser: (u: UserProfile | null) => void;
  logout: () => void;
  draft: ActiveDraft;
  updateDraft: (patch: Partial<ActiveDraft>) => void;
  resetDraft: () => void;
  categories: CategoryItem[];
  lastHelpText: string;
  setLastHelpText: (txt: string) => void;
  helpOpen: boolean;
  setHelpOpen: (v: boolean) => void;
  systemStatus: {
    aiConfigured: boolean | null;
    aiProvider?: string;
    aiModel?: string;
    cloudSttConfigured: boolean;
    cloudTtsConfigured: boolean;
    storageMode: string;
  };
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('vs_lang') || localStorage.getItem('av_lang');
    if (saved === 'hi' || saved === 'gu' || saved === 'en') return saved;
    return 'hi'; // Hindi default for first-time users
  });

  const [user, setUser] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [lastHelpText, setLastHelpText] = useState(
    'व्यापार शक्ति में आपका स्वागत है। शुरुआत करने के लिए "मेरा व्यवसाय खोजें" दबाएं या बोलकर बताएं।'
  );
  const [systemStatus, setSystemStatus] = useState({
    aiConfigured: null as boolean | null,
    aiProvider: 'huggingface',
    aiModel: 'Qwen/Qwen2.5-7B-Instruct',
    cloudSttConfigured: false,
    cloudTtsConfigured: false,
    storageMode: 'checking',
  });

  const [draft, setDraft] = useState<ActiveDraft>(() => {
    try {
      const saved = localStorage.getItem('vs_draft') || localStorage.getItem('av_draft');
      if (saved) return { ...DEFAULT_DRAFT, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_DRAFT;
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('vs_lang', lang);
    document.documentElement.lang = lang;
    if (user) {
      api.updatePreferences({ preferredLanguage: lang }).catch(() => {});
    }
  };

  const updateDraft = (patch: Partial<ActiveDraft>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem('vs_draft', JSON.stringify(next));
      return next;
    });
  };

  const resetDraft = () => {
    setDraft(DEFAULT_DRAFT);
    localStorage.setItem('vs_draft', JSON.stringify(DEFAULT_DRAFT));
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
  };

  useEffect(() => {
    document.documentElement.lang = language;
    api
      .getCategories()
      .then((res) => setCategories(res.categories))
      .catch(() => {});
    api
      .health()
      .then((res) => {
        setSystemStatus({
          aiConfigured: Boolean(res.ai?.configured),
          aiProvider: res.ai?.provider || 'huggingface',
          aiModel: res.ai?.model || 'Qwen/Qwen2.5-7B-Instruct',
          cloudSttConfigured: Boolean(res.speech?.cloudSttConfigured),
          cloudTtsConfigured: Boolean(res.speech?.cloudTtsConfigured),
          storageMode: res.storageMode,
        });
      })
      .catch(() => {
        setSystemStatus((s) => ({ ...s, aiConfigured: false, storageMode: 'offline' }));
      });
    if (getAuthToken()) {
      api
        .me()
        .then((res) => setUser(res.user))
        .catch(() => setAuthToken(null));
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        user,
        setUser,
        logout,
        draft,
        updateDraft,
        resetDraft,
        categories,
        lastHelpText,
        setLastHelpText,
        helpOpen,
        setHelpOpen,
        systemStatus,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
