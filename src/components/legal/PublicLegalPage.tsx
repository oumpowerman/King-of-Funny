import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useChannelBrand } from '../../hooks/useChannelBrand';
import {
  APP_LEGAL_META,
  LEGAL_DOCUMENTS,
  LegalLanguageMode,
  LegalRouteKind,
} from '../../constants/legalDocuments';

interface PublicLegalPageProps {
  kind: LegalRouteKind;
  onNavigateLegal: (nextKind: LegalRouteKind) => void;
  onEnterApp: () => void;
}

const VIEW_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const PublicLegalPage: React.FC<PublicLegalPageProps> = ({
  kind,
  onNavigateLegal,
  onEnterApp,
}) => {
  const [langMode, setLangMode] = useState<LegalLanguageMode>('bilingual');
  const { brand, logoSrc } = useChannelBrand();
  const docSpec = LEGAL_DOCUMENTS[kind];

  useEffect(() => {
    const prefix = kind === 'terms' ? 'Terms of Service' : 'Privacy Policy';
    document.title = `${prefix} | ${brand.channelName}`;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [brand.channelName, kind]);

  const showEn = langMode === 'bilingual' || langMode === 'en';
  const showTh = langMode === 'bilingual' || langMode === 'th';

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(`legal-sec-${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-dvh w-full ios-pastel-canvas text-slate-900 flex flex-col">
      {/* Sticky Single-Row Editorial Navigation Bar */}
      <header className="sticky top-0 z-20 ios-glass-shell border-b border-white/85 w-full overflow-x-clip">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand + Return to App */}
          <div className="flex items-center gap-2.5 min-w-0">
            <a
              href="/dashboard"
              onClick={(e) => {
                e.preventDefault();
                onEnterApp();
              }}
              className="flex items-center gap-2.5 min-w-0 group focus-visible:outline-none"
              title={`กลับเข้าสู่ระบบจัดการ ${brand.channelName}`}
            >
              <img
                src={logoSrc}
                alt={`โลโก้${brand.channelName}`}
                className="w-8 h-8 object-contain rounded-lg shrink-0"
                onError={(e) => {
                  e.currentTarget.src = '/logo.png';
                }}
              />
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-900 tracking-tight truncate">
                  {brand.channelName}
                </div>
                <div className="hidden sm:block text-[11px] font-mono text-slate-500 truncate">
                  {brand.channelSubtitle || APP_LEGAL_META.appNameEn}
                </div>
              </div>
            </a>
          </div>

          {/* Center: Route Switcher (/privacy <-> /terms) */}
          <nav
            aria-label="Legal document navigation"
            className="flex items-center gap-1 p-1 rounded-xl bg-white/75 border border-slate-200/80 shrink-0"
          >
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigateLegal('privacy');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                kind === 'privacy'
                  ? 'ios-primary-btn text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Privacy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigateLegal('terms');
              }}
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                kind === 'terms'
                  ? 'ios-primary-btn text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Terms
            </a>
          </nav>

          {/* Right: Language Toggle + Enter App */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className="hidden md:flex items-center gap-0.5 p-1 rounded-xl bg-white/75 border border-slate-200/80"
              role="group"
              aria-label="Display language"
            >
              {(
                [
                  { id: 'bilingual', label: 'TH+EN' },
                  { id: 'en', label: 'EN' },
                  { id: 'th', label: 'ไทย' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLangMode(opt.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    langMode === opt.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onEnterApp}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200/90 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="hidden sm:inline">เข้าสู่แอป</span>
              <span className="sm:hidden">App</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Editorial Reading Column */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-6">
        <motion.article
          key={kind}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: VIEW_EASE }}
          className="space-y-6"
        >
          {/* Document Title Header Card */}
          <section className="ios-glass-panel border border-white/90 rounded-2xl p-5 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-indigo-700">
                {kind === 'privacy' ? (
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 shrink-0" />
                )}
                <span>{docSpec.kicker}</span>
              </span>

              {/* Mobile Language Selector */}
              <div
                className="flex md:hidden items-center gap-0.5 p-1 rounded-xl bg-white/80 border border-slate-200/80"
                role="group"
                aria-label="Display language"
              >
                {(
                  [
                    { id: 'bilingual', label: 'TH+EN' },
                    { id: 'en', label: 'EN' },
                    { id: 'th', label: 'ไทย' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLangMode(opt.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      langMode === opt.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              {showEn && (
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {docSpec.headingEn}
                </h1>
              )}
              {showTh && (
                <p
                  className={
                    showEn
                      ? 'text-lg sm:text-xl font-bold text-indigo-900'
                      : 'text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight'
                  }
                >
                  {docSpec.headingTh}
                </p>
              )}
            </div>

            <div className="space-y-1.5 max-w-3xl text-sm text-slate-600 leading-relaxed">
              {showEn && <p>{docSpec.subtitleEn}</p>}
              {showTh && <p className="text-slate-700">{docSpec.subtitleTh}</p>}
            </div>

            {/* Quiet Unboxed Metadata Row */}
            <div className="pt-3 border-t border-slate-200/75 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
              <span>App: {APP_LEGAL_META.appFullTitle}</span>
              <span aria-hidden="true">·</span>
              <span>Effective: {docSpec.effectiveDate}</span>
              <span aria-hidden="true">·</span>
              <a
                href={`mailto:${APP_LEGAL_META.contactEmail}`}
                className="text-indigo-700 hover:underline inline-flex items-center gap-1"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>{APP_LEGAL_META.contactEmail}</span>
              </a>
            </div>

            {/* Compact Table of Contents Jump Strip */}
            <div className="pt-2 flex flex-wrap items-center gap-1.5">
              {docSpec.sections.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => scrollToSection(sec.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/80 hover:bg-indigo-50 border border-slate-200/80 hover:border-indigo-200 text-xs text-slate-700 hover:text-indigo-900 transition-colors cursor-pointer"
                >
                  <span className="font-mono text-[11px] font-bold text-indigo-600 tabular-nums">
                    {sec.number}
                  </span>
                  <span className="truncate max-w-[190px]">
                    {langMode === 'th' ? sec.titleTh : sec.titleEn}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Numbered Legal Clauses */}
          <div className="ios-glass-panel border border-white/90 rounded-2xl divide-y divide-slate-200/75">
            {docSpec.sections.map((sec) => (
              <section
                key={sec.id}
                id={`legal-sec-${sec.id}`}
                className="p-5 sm:p-8 scroll-mt-20 space-y-4"
              >
                <div className="flex items-start gap-3">
                  <span className="font-mono tabular-nums text-xs font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2 py-1 rounded-lg shrink-0 mt-0.5">
                    {sec.number}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    {showEn && (
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                        {sec.titleEn}
                      </h2>
                    )}
                    {showTh && (
                      <p
                        className={
                          showEn
                            ? 'text-sm font-bold text-indigo-900'
                            : 'text-base sm:text-lg font-extrabold text-slate-900'
                        }
                      >
                        {sec.titleTh}
                      </p>
                    )}
                  </div>
                </div>

                {/* English & Thai Paragraphs */}
                {(sec.paragraphsEn?.length || sec.paragraphsTh?.length) && (
                  <div className="max-w-3xl space-y-3 text-sm leading-relaxed text-slate-700">
                    {showEn &&
                      sec.paragraphsEn?.map((p, idx) => (
                        <p key={`en-${idx}`} className="text-slate-800">
                          {p}
                        </p>
                      ))}
                    {showTh &&
                      sec.paragraphsTh?.map((p, idx) => (
                        <p key={`th-${idx}`} className="text-slate-600">
                          {p}
                        </p>
                      ))}
                  </div>
                )}

                {/* Google API Limited Use Compliance Highlight */}
                {sec.limitedUseNotice && (
                  <div className="rounded-xl bg-emerald-50/85 border border-emerald-200/90 p-4 space-y-2 max-w-3xl">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-900">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Google API Limited Use Compliance Statement</span>
                    </div>
                    {showEn && (
                      <p className="text-sm font-semibold text-emerald-950 leading-relaxed">
                        {sec.limitedUseNotice.en}
                      </p>
                    )}
                    {showTh && (
                      <p className="text-sm text-emerald-900 leading-relaxed">
                        {sec.limitedUseNotice.th}
                      </p>
                    )}
                  </div>
                )}

                {/* Exact OAuth Scopes Breakdown Table */}
                {sec.scopes && sec.scopes.length > 0 && (
                  <div className="max-w-3xl overflow-x-auto rounded-xl border border-slate-200/90 bg-white/85">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600">
                          <th className="py-2.5 px-3.5 font-bold whitespace-nowrap">
                            Google OAuth Scope
                          </th>
                          <th className="py-2.5 px-3.5 font-bold">
                            Purpose / วัตถุประสงค์การใช้งาน
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80">
                        {sec.scopes.map((item) => (
                          <tr key={item.scope} className="align-top">
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <code className="block font-mono text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-1 rounded-md border border-indigo-200/70 w-fit">
                                {item.scope}
                              </code>
                              <span className="block text-[11px] text-slate-500 mt-1">
                                {item.accessLabel}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 space-y-1.5 leading-relaxed">
                              {showEn && (
                                <p className="text-slate-800">{item.purposeEn}</p>
                              )}
                              {showTh && (
                                <p className="text-slate-600">{item.purposeTh}</p>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Bullets */}
                {(sec.bulletsEn?.length || sec.bulletsTh?.length) && (
                  <div className="max-w-3xl grid grid-cols-1 gap-3">
                    {showEn && sec.bulletsEn && (
                      <ul className="space-y-1.5 text-sm text-slate-800 list-disc pl-5 leading-relaxed">
                        {sec.bulletsEn.map((item, idx) => (
                          <li key={`ben-${idx}`}>{item}</li>
                        ))}
                      </ul>
                    )}
                    {showTh && sec.bulletsTh && (
                      <ul className="space-y-1.5 text-sm text-slate-600 list-disc pl-5 leading-relaxed">
                        {sec.bulletsTh.map((item, idx) => (
                          <li key={`bth-${idx}`}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Document Footer */}
          <footer className="ios-glass-panel border border-white/90 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Globe className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="font-semibold text-slate-800">
                {APP_LEGAL_META.appFullTitle}
              </span>
              <span aria-hidden="true">·</span>
              <a
                href={APP_LEGAL_META.homePageUrl}
                onClick={(e) => {
                  e.preventDefault();
                  onEnterApp();
                }}
                className="text-indigo-700 hover:underline font-mono"
              >
                {APP_LEGAL_META.domainUrl}
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-3 font-semibold">
              <a
                href={kind === 'privacy' ? '/terms' : '/privacy'}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateLegal(kind === 'privacy' ? 'terms' : 'privacy');
                }}
                className="inline-flex items-center gap-1 text-indigo-700 hover:underline"
              >
                <span>
                  {kind === 'privacy'
                    ? 'Terms of Service (/terms)'
                    : 'Privacy Policy (/privacy)'}
                </span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <span className="text-slate-300" aria-hidden="true">
                |
              </span>
              <a
                href={`mailto:${APP_LEGAL_META.contactEmail}`}
                className="text-slate-700 hover:text-indigo-700 hover:underline font-mono"
              >
                {APP_LEGAL_META.contactEmail}
              </a>
            </div>
          </footer>
        </motion.article>
      </main>
    </div>
  );
};
