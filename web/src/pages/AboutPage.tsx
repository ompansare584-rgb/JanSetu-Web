import { Code2, GraduationCap, Shield } from 'lucide-react';
import { useJanSetu } from '../context/JanSetuContext';
import { t } from '../localization/translations';

export function AboutPage() {
  const { language } = useJanSetu();

  return (
    <div data-testid="about_screen" className="p-4 space-y-4 pb-10">
      <div className="flex items-center gap-3 pt-1">
        <div className="w-[52px] h-[52px] rounded-[14px] bg-primary flex items-center justify-center overflow-hidden p-1.5 shrink-0">
          <img
            src="/assets/ic_jansetu_logo.jpg"
            alt="JanSetu Logo"
            className="w-full h-full object-contain rounded-lg"
          />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-deepBlue">
            {t('app_name', language)}
          </h1>
          <p className="text-xs font-semibold text-tealAccent">
            {t('tagline', language)}
          </p>
        </div>
      </div>

      <section className="jansetu-card p-4 space-y-2">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-primary" />
          <h2 className="text-base font-bold text-deepBlue">
            {t('about_mission_title', language)}
          </h2>
        </div>
        <p className="text-sm text-textPrimary leading-relaxed">
          {t('about_mission_text', language)}
        </p>
      </section>

      <section className="jansetu-card p-4 space-y-2">
        <div className="flex items-center gap-2">
          <Code2 className="w-5 h-5 text-deepBlue" />
          <h2 className="text-base font-bold text-deepBlue">
            {t('about_tech_title', language)}
          </h2>
        </div>
        <p className="text-sm text-textPrimary leading-relaxed">
          {t('about_tech_text', language)}
        </p>
      </section>

      <section className="rounded-2xl bg-slateTint border border-borderLight p-4 space-y-2">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-textSecondary" />
          <h2 className="text-sm font-bold text-deepBlue">
            {t('about_disclaimer_title', language)}
          </h2>
        </div>
        <p className="text-xs text-textSecondary leading-relaxed">
          {t('about_disclaimer_text', language)}
        </p>
        <p className="text-[11px] text-textSecondary leading-relaxed">
          {t('prototype_notice', language)}
        </p>
      </section>
    </div>
  );
}
