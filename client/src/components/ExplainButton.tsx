import React, { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FINANCIAL_GLOSSARY, lt } from '../i18n/translations';
import { SpeakButton } from './VoiceControls';

type GlossaryKey = keyof typeof FINANCIAL_GLOSSARY;

const EXTRA_GLOSSARY: Record<
  string,
  {
    term: { hi: string; gu: string; en: string };
    meaning: { hi: string; gu: string; en: string };
    example: { hi: string; gu: string; en: string };
  }
> = {
  quarterlyEmi: {
    term: { hi: 'तिमाही किस्त (Quarterly EMI)', gu: 'ત્રિમાસિક હપ્તો (Quarterly EMI)', en: 'Quarterly Repayment (EMI)' },
    meaning: {
      hi: 'हर 3 महीने में बैंक को चुकाई जाने वाली निश्चित रकम (इसमें मूलधन और ब्याज दोनों शामिल होते हैं)।',
      gu: 'દર 3 મહિને બેંકને ચૂકવવાની નિશ્ચિત રકમ (મૂળ રકમ અને વ્યાજ બંને સામેલ).',
      en: 'Fixed amount paid every 3 months to the bank/agency, covering both principal and interest.',
    },
    example: {
      hi: 'जैसे 3 महीने में एक बार ₹35,000 भरना = हर महीने लगभग ₹11,700 अलग जोड़कर रखें।',
      gu: 'જેમ કે 3 મહિને ₹35,000 ભરવા = દર મહિને આશરે ₹11,700 અલગ રાખવા.',
      en: 'For example, saving ~₹11,700 every month makes paying a ₹35,000 quarterly installment stress-free.',
    },
  },
  grossMargin: {
    term: { hi: 'सकल मुनाफा (Gross Margin)', gu: 'કુલ નફો (Gross Margin)', en: 'Gross Margin' },
    meaning: {
      hi: 'बिक्री मूल्य में से सिर्फ माल/कच्चे माल की खरीद लागत घटाने के बाद बचने वाला हिस्सा।',
      gu: 'વેચાણ કિંમતમાંથી માત્ર માલની ખરીદ કિંમત બાદ કર્યા પછી બચતી રકમ.',
      en: 'Money left after subtracting only the direct purchase or raw material cost from the selling price.',
    },
    example: {
      hi: '₹68 में दूध बेचें और ₹50 में खरीदें → ₹18 सकल मुनाफा (26.5%)।',
      gu: '₹68 માં દૂધ વેચો અને ₹50 માં ખરીદો → ₹18 કુલ નફો (26.5%).',
      en: 'Sell milk at ₹68, buy at ₹50 → ₹18 gross margin per litre (26.5%).',
    },
  },
  opportunityScore: {
    term: { hi: 'अवसर स्कोर (Opportunity Score)', gu: 'તક સ્કોર (Opportunity Score)', en: 'Opportunity Score' },
    meaning: {
      hi: 'मांग, प्रतिस्पर्धा, बजट, स्थान और मौसमी स्थिरता को मिलाकर 100 में से तुलनात्मक अंक। यह सफलता की गारंटी नहीं है।',
      gu: 'માંગ, હરીફાઈ, બજેટ, સ્થળ અને મોસમી સ્થિરતાના આધારે 100 માંથી તુલનાત્મક ગુણ. આ સફળતાની ગેરંટી નથી.',
      en: 'A transparent score out of 100 combining demand, competition, budget, location & stability. It is NOT a probability of success.',
    },
    example: {
      hi: '75/100 का अर्थ है कि आपके बजट व डेटा में यह विकल्प संतुलित दिखता है — पर गाँव में प्रत्यक्ष जाँच ज़रूर करें।',
      gu: '75/100 નો અર્થ છે કે આ વિકલ્પ સંતુલિત લાગે છે — છતાં ગામમાં જાતે તપાસ કરો.',
      en: '75/100 means strong alignment with available inputs — still verify footfall locally before investing.',
    },
  },
};

export const ExplainButton: React.FC<{
  concept: GlossaryKey | 'quarterlyEmi' | 'grossMargin' | 'opportunityScore';
  compact?: boolean;
}> = ({ concept, compact = false }) => {
  const { language } = useApp();
  const [open, setOpen] = useState(false);

  const entry =
    concept in FINANCIAL_GLOSSARY
      ? { ...FINANCIAL_GLOSSARY[concept as GlossaryKey], example: undefined }
      : EXTRA_GLOSSARY[concept];

  if (!entry) return null;

  const label =
    language === 'gu' ? 'આ સમજાવો' : language === 'en' ? 'Explain this' : 'इसे समझें';

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`inline-flex items-center gap-1 rounded-full border border-forest/25 bg-white hover:bg-forest-tint text-forest font-bold transition-colors ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
        }`}
        aria-label={label}
      >
        <HelpCircle className="h-3.5 w-3.5 shrink-0" />
        {!compact && <span>{label}</span>}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-cream p-5 shadow-2xl border-2 border-forest/20 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-lg font-extrabold text-forest">{lt(entry.term, language)}</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl p-1 hover:bg-forest-tint"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm sm:text-base text-charcoal leading-relaxed bg-white rounded-2xl p-3.5 border border-forest/10">
              {lt(entry.meaning, language)}
            </p>
            {entry.example && (
              <div className="text-xs sm:text-sm text-amber-950 bg-saffron-light/60 rounded-2xl p-3 border border-saffron/40">
                <b>{language === 'gu' ? 'ઉદાહરણ:' : language === 'en' ? 'Example:' : 'उदाहरण:'}</b>{' '}
                {lt(entry.example, language)}
              </div>
            )}
            <div className="flex items-center justify-between pt-1">
              <SpeakButton
                text={`${lt(entry.term, language)}. ${lt(entry.meaning, language)}`}
                compact
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn-primary !min-h-[40px] !py-1.5 !px-4 !text-sm"
              >
                {language === 'gu' ? 'સમજાઈ ગયું' : language === 'en' ? 'Got it' : 'समझ गया'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
