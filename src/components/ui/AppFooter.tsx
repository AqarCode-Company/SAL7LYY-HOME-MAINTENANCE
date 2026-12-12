import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { MapPin, Phone, MessageCircle } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import { Tooltip } from './Primitives';
import { EASE_OUT_EXPO } from './MotionPrimitives';

export function AppFooter() {
  const { lang, setLang, t } = useI18n();

  return (
    <footer className="border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-700 dark:text-neutral-300 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-2.5 mb-3">
            <img
              src="/assets/brand/logos/logo.png"
              alt={t.brandName}
              className="w-9 h-9 rounded bg-[#fedd16] p-0.5 object-contain"
            />
            <span className="font-display font-bold text-xl text-neutral-950 dark:text-white">
              {t.brandName}
            </span>
          </div>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            {lang === 'ar'
              ? 'أول شركة ومنصة متخصصة في خدمات الصيانة المنزلية والتجارية في صعيد مصر.'
              : 'Upper Egypt’s first home and commercial maintenance platform with vetted technicians and fixed pricing.'}
          </p>
          <div className="mt-4 flex items-center gap-2.5">
            <Tooltip content="Facebook">
              <motion.a
                whileHover={{ y: -2, scale: 1.05 }}
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.14, ease: EASE_OUT_EXPO }}
                href="https://www.facebook.com/sal7lyy/"
                target="_blank"
                rel="noreferrer"
                aria-label="Sal7lyy on Facebook"
                className="w-9 h-9 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-center text-neutral-700 dark:text-neutral-300 hover:border-[#fedd16] hover:text-neutral-950 dark:hover:text-[#fedd16] transition-colors"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                  <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.7V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H8v3h2.4v8h3.1Z" />
                </svg>
              </motion.a>
            </Tooltip>
            <Tooltip content="Instagram">
              <motion.a
                whileHover={{ y: -2, scale: 1.05 }}
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.14, ease: EASE_OUT_EXPO }}
                href="https://instagram.com/sal7lyyy"
                target="_blank"
                rel="noreferrer"
                aria-label="Sal7lyy on Instagram"
                className="w-9 h-9 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-center text-neutral-700 dark:text-neutral-300 hover:border-[#fedd16] hover:text-neutral-950 dark:hover:text-[#fedd16] transition-colors"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </motion.a>
            </Tooltip>
            <Tooltip content="LinkedIn">
              <motion.a
                whileHover={{ y: -2, scale: 1.05 }}
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.14, ease: EASE_OUT_EXPO }}
                href="https://www.linkedin.com/company/sal7lyy/"
                target="_blank"
                rel="noreferrer"
                aria-label="Sal7lyy on LinkedIn"
                className="w-9 h-9 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex items-center justify-center text-neutral-700 dark:text-neutral-300 hover:border-[#fedd16] hover:text-neutral-950 dark:hover:text-[#fedd16] transition-colors"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                  <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.16 8.22C14.37 8.22 13.48 9.21 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45C13.42 11.78 14.03 11.09 15.07 11.09C16.41 11.09 17.06 12.11 17.06 13.6V19.5H20.44V13.02Z" />
                </svg>
              </motion.a>
            </Tooltip>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold text-neutral-950 dark:text-white mb-3">
            {lang === 'ar' ? 'روابط المنصة' : 'Platform'}
          </h3>
          <ul className="space-y-2 text-sm">
            <li><Link to="/services" className="hover:underline">{t.nav.services}</Link></li>
            <li><Link to="/how-it-works" className="hover:underline">{t.nav.howItWorks}</Link></li>
            <li><Link to="/business" className="hover:underline">{t.nav.business}</Link></li>
            <li><Link to="/academy" className="hover:underline">{t.nav.academy}</Link></li>
            <li><Link to="/technicians/join" className="hover:underline">{lang === 'ar' ? 'انضم كفني' : 'Become a Technician'}</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold text-neutral-950 dark:text-white mb-3">
            {lang === 'ar' ? 'السياسات والدعم' : 'Policies & Support'}
          </h3>
          <ul className="space-y-2 text-sm">
            <li><Link to="/coverage" className="hover:underline">{t.nav.coverage}</Link></li>
            <li><Link to="/faq" className="hover:underline">{lang === 'ar' ? 'الأسئلة الشائعة' : 'FAQ'}</Link></li>
            <li><Link to="/support" className="hover:underline">{lang === 'ar' ? 'الدعم والشكاوى' : 'Support Center'}</Link></li>
            <li><Link to="/privacy" className="hover:underline">{lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}</Link></li>
            <li><Link to="/terms" className="hover:underline">{lang === 'ar' ? 'الشروط والأحكام' : 'Terms of Service'}</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold text-neutral-950 dark:text-white mb-3">
            {lang === 'ar' ? 'تواصل مباشر (موثق)' : 'Verified Contact'}
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li className="flex items-start gap-2">
              <Phone className="w-4 h-4 mt-0.5 shrink-0 text-[#eab308]" />
              <a href="tel:01505820795" className="font-mono-tabular hover:underline">
                01505820795
              </a>
            </li>
            <li className="flex items-start gap-2">
              <MessageCircle className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <a href="https://wa.me/+201094410342" target="_blank" rel="noreferrer" className="font-mono-tabular hover:underline">
                +201094410342
              </a>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-neutral-500" />
              <span>
                {lang === 'ar'
                  ? 'ش الجلاء بجوار مستشفى العقاد، أسيوط، مصر'
                  : 'Al-Galaa St. next to Al-Akkad Hospital, Asyut, Egypt'}
              </span>
            </li>
          </ul>
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang('ar')}
              className={`px-3 py-1 rounded text-xs font-semibold border ${
                lang === 'ar'
                  ? 'bg-[#fedd16] text-black border-[#fedd16]'
                  : 'border-neutral-300 dark:border-neutral-700'
              }`}
            >
              العربية
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1 rounded text-xs font-semibold border ${
                lang === 'en'
                  ? 'bg-[#fedd16] text-black border-[#fedd16]'
                  : 'border-neutral-300 dark:border-neutral-700'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-neutral-200 dark:border-neutral-800 py-4 px-4 sm:px-6 text-xs text-neutral-500 dark:text-neutral-400 flex flex-col sm:flex-row items-center justify-between max-w-7xl mx-auto gap-2">
        <span>
          © {new Date().getFullYear()} Sal7lyy (صلحلي). {lang === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}
        </span>
        <a
          href="https://play.google.com/store/apps/details?id=com.salally"
          target="_blank"
          rel="noreferrer"
          className="hover:underline font-medium"
        >
          Google Play: com.salally
        </a>
      </div>
    </footer>
  );
}
