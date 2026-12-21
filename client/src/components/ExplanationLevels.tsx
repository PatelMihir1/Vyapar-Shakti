import React, { useState } from 'react';
import { Lightbulb, Calculator, FileText } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { lt, UI_TEXT } from '../i18n/translations';
import { LocalizedText } from '../types';
import { SpeakButton } from './VoiceControls';

interface Props {
  level1: LocalizedText;
  level2: LocalizedText;
  level3: LocalizedText;
  extraDetailNode?: React.ReactNode;
}

export const ExplanationLevels: React.FC<Props> = ({ level1, level2, level3, extraDetailNode }) => {
  const { language } = useApp();
  const [active, setActive] = useState<1 | 2 | 3>(1);

  const currentText = active === 1 ? lt(level1, language) : active === 2 ? lt(level2, language) : lt(level3, language);

  return (
    <div className="card-surface overflow-hidden border-2 border-forest/15">
      <div className="grid grid-cols-3 border-b border-forest/10 bg-offwhite">
        {[
          { id: 1 as const, label: UI_TEXT.common.level1, icon: Lightbulb },
          { id: 2 as const, label: UI_TEXT.common.level2, icon: Calculator },
          { id: 3 as const, label: UI_TEXT.common.level3, icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActive(tab.id)}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 px-2 sm:px-4 py-3 text-xs sm:text-sm font-bold transition-colors ${
                isActive
                  ? 'bg-forest text-cream'
                  : 'text-charcoal-muted hover:bg-forest-tint hover:text-forest'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-center leading-tight">{lt(tab.label, language)}</span>
            </button>
          );
        })}
      </div>

      <div className="p-4 sm:p-5 bg-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="flex-1 text-base sm:text-lg font-semibold text-charcoal leading-relaxed">
            {currentText}
          </p>
          <SpeakButton text={currentText} />
        </div>
        {active === 3 && extraDetailNode && <div className="mt-4 pt-4 border-t border-forest/10">{extraDetailNode}</div>}
      </div>
    </div>
  );
};
