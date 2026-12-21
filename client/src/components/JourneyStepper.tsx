import React from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Wallet,
  Lightbulb,
  Store,
  BarChart3,
  Landmark,
  FileText,
  Check,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { lt } from '../i18n/translations';

interface JourneyStepperProps {
  currentStep: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  onStepClick?: (step: number) => void;
}

const STEPS = [
  { num: 1, to: '/find-business?step=1', icon: MapPin, label: { en: 'Location', hi: 'स्थान', gu: 'સ્થળ' } },
  { num: 2, to: '/find-business?step=2', icon: Wallet, label: { en: 'Capital', hi: 'पूंजी', gu: 'મૂડી' } },
  { num: 3, to: '/find-business?step=3', icon: Lightbulb, label: { en: 'Business', hi: 'व्यवसाय', gu: 'વ્યવસાય' } },
  { num: 4, to: '/market-analysis', icon: Store, label: { en: 'Market', hi: 'बाजार', gu: 'બજાર' } },
  { num: 5, to: '/feasibility', icon: BarChart3, label: { en: 'Feasibility', hi: 'जाँच', gu: 'તપાસ' } },
  { num: 6, to: '/loan-assistant', icon: Landmark, label: { en: 'Finance', hi: 'लोन/EMI', gu: 'લોન/EMI' } },
  { num: 7, to: '/reports', icon: FileText, label: { en: 'Report', hi: 'रिपोर्ट', gu: 'રિપોર્ટ' } },
] as const;

export const JourneyStepper: React.FC<JourneyStepperProps> = ({ currentStep, onStepClick }) => {
  const { language } = useApp();

  return (
    <div className="no-print mb-5 overflow-x-auto pb-1">
      <div className="min-w-[540px] rounded-2xl bg-white border border-forest/15 px-3 py-2.5 shadow-sm">
        <div className="flex items-center justify-between gap-1">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const isActive = s.num === currentStep;
            const isDone = s.num < currentStep;
            const content = (
              <div className="flex flex-col items-center gap-1 min-w-[66px]">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all ${
                    isActive
                      ? 'bg-forest border-forest text-cream shadow-sm scale-105'
                      : isDone
                      ? 'bg-forest-tint border-forest/40 text-forest'
                      : 'bg-offwhite border-forest/15 text-charcoal-muted'
                  }`}
                >
                  {isDone ? <Check className="h-4 w-4 stroke-[2.5]" /> : <Icon className="h-4 w-4" />}
                </div>
                <span
                  className={`text-[11px] font-bold leading-tight text-center ${
                    isActive ? 'text-forest font-extrabold' : isDone ? 'text-charcoal' : 'text-charcoal-muted'
                  }`}
                >
                  {s.num}. {lt(s.label, language)}
                </span>
              </div>
            );

            return (
              <React.Fragment key={s.num}>
                {onStepClick && s.num <= 3 ? (
                  <button
                    type="button"
                    onClick={() => onStepClick(s.num)}
                    className="rounded-xl p-1 hover:bg-forest-tint/50 transition-colors"
                  >
                    {content}
                  </button>
                ) : (
                  <Link
                    to={s.to}
                    className="rounded-xl p-1 hover:bg-forest-tint/50 transition-colors"
                  >
                    {content}
                  </Link>
                )}
                {idx < STEPS.length - 1 && (
                  <div
                    className={`h-0.5 flex-1 rounded-full mb-4 ${
                      isDone ? 'bg-forest' : 'bg-forest/15'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
};
