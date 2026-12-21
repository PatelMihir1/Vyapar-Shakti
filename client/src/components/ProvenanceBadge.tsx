import React from 'react';
import { useApp } from '../context/AppContext';

export type ProvenanceType =
  | 'VERIFIED_DATA'
  | 'USER_PROVIDED'
  | 'HISTORICAL_DATA'
  | 'MODEL_ESTIMATE'
  | 'UNAVAILABLE_DATA';

const META: Record<
  ProvenanceType,
  { cls: string; en: string; hi: string; gu: string }
> = {
  VERIFIED_DATA: {
    cls: 'bg-forest-tint text-forest border-forest/25',
    en: 'VERIFIED DATA',
    hi: 'सत्यापित डेटा',
    gu: 'ચકાસાયેલ ડેટા',
  },
  USER_PROVIDED: {
    cls: 'bg-sky-100 text-sky-900 border-sky-300',
    en: 'USER PROVIDED',
    hi: 'आपकी जानकारी',
    gu: 'તમારી માહિતી',
  },
  HISTORICAL_DATA: {
    cls: 'bg-indigo-50 text-indigo-900 border-indigo-200',
    en: 'HISTORICAL DATA',
    hi: 'ऐतिहासिक डेटा',
    gu: 'ઐતિહાસિક ડેટા',
  },
  MODEL_ESTIMATE: {
    cls: 'bg-saffron-light text-amber-950 border-saffron/40',
    en: 'MODEL ESTIMATE',
    hi: 'मॉडल अनुमान',
    gu: 'મોડલ અંદાજ',
  },
  UNAVAILABLE_DATA: {
    cls: 'bg-stone-100 text-stone-700 border-stone-300',
    en: 'UNAVAILABLE DATA',
    hi: 'अनुपलब्ध डेटा',
    gu: 'ઉપલબ્ધ નથી',
  },
};

export const ProvenanceBadge: React.FC<{ type: ProvenanceType; className?: string }> = ({
  type,
  className = '',
}) => {
  const { language } = useApp();
  const info = META[type] || META.MODEL_ESTIMATE;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide ${info.cls} ${className}`}
    >
      {info[language]}
    </span>
  );
};
