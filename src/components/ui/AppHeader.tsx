import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react';
import { Bell, BellRing, ChevronDown, Globe, LayoutDashboard, LogOut, Menu, Monitor, Moon, Plus, Sun, User, Volume2, VolumeX, X } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { playAlertSound, useAlertPrefs } from '../../lib/alerts';
import { Dropdown, DropdownDivider, DropdownItem, Tooltip } from './Primitives';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from './MotionPrimitives';

export function AppHeader() {
  const { preference, cycleTheme } = useTheme();
  const { lang, toggleLang, t, pick } = useI18n();
  const { user, notifications, unreadCount, markAllNotificationsRead, logout, pushToast } = useAuth();
  const { prefs, permission, updatePrefs, enableBrowserPush } = useAlertPrefs();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest > 12;
    if (next !== scrolled) setScrolled(next);
  });

  const ThemeIcon = preference === 'dark' ? Moon : preference === 'light' ? Sun : Monitor;
  const themeLabel =
    preference === 'light'
      ? t.common.themeLight
      : preference === 'dark'
      ? t.common.themeDark
      : t.common.themeSystem;

  const portalRoute =
    user?.role === 'Technician'
      ? '/technician'
      : user && ['SuperAdmin', 'OperationsManager', 'Dispatcher', 'CustomerSupport', 'BranchManager'].includes(user.role)
      ? '/admin'
      : '/my-requests';

  const portalLabel =
    user?.role === 'Technician'
      ? t.nav.techPortal
      : user && ['SuperAdmin', 'OperationsManager', 'Dispatcher', 'CustomerSupport', 'BranchManager'].includes(user.role)
      ? t.nav.adminPortal
      : t.nav.customerPortal;

  const desktopLinks = [
    { to: '/dashboard', label: t.nav.dashboard },
    { to: '/services', label: t.nav.services },
    { to: '/business', label: t.nav.business },
    { to: '/academy', label: t.nav.academy },
    { to: '/coverage', label: t.nav.coverage },
    { to: '/about', label: t.nav.about },
  ];

  const mobileLinks = [
    { to: '/', label: t.nav.home },
    { to: '/dashboard', label: t.nav.dashboard },
    { to: '/services', label: t.nav.services },
    { to: '/how-it-works', label: t.nav.howItWorks },
    { to: '/business', label: t.nav.business },
    { to: '/technicians/join', label: lang === 'ar' ? 'انضم كفني' : 'Join as Tech' },
    { to: '/academy', label: t.nav.academy },
    { to: '/coverage', label: t.nav.coverage },
    { to: '/about', label: t.nav.about },
    { to: '/faq', label: lang === 'ar' ? 'الأسئلة الشائعة' : 'FAQ' },
    { to: '/contact', label: t.nav.contact },
  ];

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-shadow duration-200 backdrop-blur-md ${
        scrolled
          ? 'border-neutral-200/90 dark:border-neutral-800/90 bg-white/95 dark:bg-neutral-950/95 shadow-sm'
          : 'border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-neutral-950/90'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2 text-neutral-950 dark:text-white whitespace-nowrap shrink-0 group"
        >
          <motion.img
            whileHover={{ rotate: -6, scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
            src="/assets/brand/logos/logo.png"
            alt={t.brandName}
            className="w-8 h-8 rounded object-contain bg-[#fedd16] p-0.5"
          />
          <span className="font-display font-bold text-base sm:text-lg tracking-tight">{t.brandName}</span>
        </Link>

        {/* Zone 2: Concise single-line navigation with sliding underline */}
        <nav className="hidden lg:flex items-center gap-5 xl:gap-6 text-sm font-medium text-neutral-600 dark:text-neutral-300">
          {desktopLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-neutral-950 dark:hover:text-white ${
                  isActive ? 'text-neutral-950 dark:text-white font-semibold' : ''
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    {item.to === '/dashboard' && <LayoutDashboard className="w-3.5 h-3.5 text-[#eab308]" />}
                    <span>{item.label}</span>
                  </span>
                  {isActive && (
                    <motion.span
                      layoutId="header-nav-underline"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#fedd16]"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Actions & Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Tooltip content={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={toggleLang}
              aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
              className="h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </motion.button>
          </Tooltip>

          <Tooltip content={themeLabel}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={cycleTheme}
              aria-label={`Theme: ${preference}`}
              className="h-9 w-9 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors inline-flex items-center justify-center shrink-0 overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={preference}
                  initial={{ opacity: 0, rotate: -25, scale: 0.75 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 25, scale: 0.75 }}
                  transition={{ duration: 0.14, ease: EASE_OUT_EXPO }}
                  className="inline-flex items-center justify-center"
                >
                  <ThemeIcon className="w-4 h-4" />
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </Tooltip>

          {user && (
            <Dropdown
              align="end"
              panelClassName="w-80 p-2.5"
              trigger={
                <Tooltip content={lang === 'ar' ? 'الإشعارات' : 'Notifications'}>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    aria-label="Notifications"
                    className="h-9 w-9 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors inline-flex items-center justify-center relative shrink-0"
                  >
                    <Bell className="w-4 h-4" />
                    <AnimatePresence>
                      {unreadCount > 0 && (
                        <motion.span
                          initial={{ scale: 0.4, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.4, opacity: 0 }}
                          transition={SPRING_SNAPPY}
                          className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-[#fedd16] text-black text-[10px] font-bold flex items-center justify-center"
                        >
                          {unreadCount}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </Tooltip>
              }
            >
              {(close) => (
                <div>
                  <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-neutral-200 dark:border-neutral-800 px-1">
                    <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                      {lang === 'ar' ? 'الإشعارات والتنبيهات' : 'Notifications & Alerts'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const next = !prefs.soundEnabled;
                          updatePrefs({ soundEnabled: next });
                          if (next) playAlertSound('chat', true);
                        }}
                        title={lang === 'ar' ? 'تفعيل أو كتم صوت التنبيهات' : 'Toggle alert sounds'}
                        className={`p-1 rounded-md border text-[11px] transition-colors ${
                          prefs.soundEnabled
                            ? 'border-[#fedd16] bg-[#fedd16]/15 text-neutral-900 dark:text-[#fedd16]'
                            : 'border-neutral-200 dark:border-neutral-700 text-neutral-400'
                        }`}
                      >
                        {prefs.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] text-neutral-600 dark:text-neutral-400 hover:underline whitespace-nowrap"
                      >
                        {lang === 'ar' ? 'قراءة الكل' : 'Mark read'}
                      </button>
                    </div>
                  </div>
                  {permission !== 'unsupported' && permission !== 'granted' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await enableBrowserPush();
                        if (res === 'granted') {
                          playAlertSound('dispatch', true);
                          pushToast(
                            'success',
                            lang === 'ar' ? 'تم تفعيل إشعارات المتصفح الفورية' : 'Browser push notifications enabled'
                          );
                        } else if (res === 'denied') {
                          pushToast(
                            'error',
                            lang === 'ar'
                              ? 'تم حظر الإشعارات من إعدادات المتصفح'
                              : 'Notifications are blocked in browser site settings'
                          );
                        }
                      }}
                      className="w-full mb-2 px-2.5 py-2 rounded-lg bg-[#fedd16]/20 hover:bg-[#fedd16]/30 border border-[#fedd16]/50 text-xs font-bold text-neutral-900 dark:text-[#fedd16] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {permission === 'denied'
                          ? lang === 'ar'
                            ? 'الإشعارات محظورة من المتصفح'
                            : 'Push Blocked in Browser Settings'
                          : lang === 'ar'
                            ? 'تفعيل إشعارات سطح المكتب والصوت'
                            : 'Enable Desktop Push Alerts'}
                      </span>
                    </button>
                  )}
                  <div className="max-h-64 overflow-y-auto space-y-1.5">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-neutral-500 py-4 text-center">
                        {lang === 'ar' ? 'لا توجد إشعارات حالياً' : 'No notifications yet'}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            close();
                            if (n.link) navigate(n.link);
                          }}
                          className={`w-full text-start p-2 rounded-lg text-xs border transition-colors ${
                            n.is_read
                              ? 'border-transparent text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                              : 'border-[#fedd16]/50 bg-[#fedd16]/10 text-neutral-900 dark:text-neutral-100'
                          }`}
                        >
                          <div className="font-semibold">{pick(n.title_ar, n.title_en)}</div>
                          <div className="opacity-80 mt-0.5">{pick(n.body_ar, n.body_en)}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </Dropdown>
          )}

          {user ? (
            <div className="hidden sm:inline-flex">
              <Dropdown
                align="end"
                panelClassName="w-56"
                trigger={(open) => (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span className="max-w-28 truncate">{user.fullName}</span>
                    <motion.span
                      animate={{ rotate: open ? 180 : 0 }}
                      transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                      className="inline-flex"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </motion.span>
                  </motion.button>
                )}
              >
                {(close) => (
                  <>
                    <div className="px-3 py-2">
                      <div className="text-xs font-bold text-neutral-900 dark:text-white truncate">{user.fullName}</div>
                      <div className="text-[11px] font-mono-tabular text-neutral-500">{user.role}</div>
                    </div>
                    <DropdownDivider />
                    <DropdownItem
                      icon={LayoutDashboard}
                      label={t.nav.dashboard}
                      onClick={() => {
                        close();
                        navigate('/dashboard');
                      }}
                    />
                    <DropdownItem
                      icon={User}
                      label={portalLabel}
                      onClick={() => {
                        close();
                        navigate(portalRoute);
                      }}
                    />
                    <DropdownItem
                      icon={Plus}
                      label={t.nav.requestMaintenance}
                      onClick={() => {
                        close();
                        navigate('/request');
                      }}
                    />
                    <DropdownDivider />
                    <DropdownItem
                      icon={LogOut}
                      label={t.nav.logout}
                      danger
                      onClick={() => {
                        close();
                        logout();
                        navigate('/');
                      }}
                    />
                  </>
                )}
              </Dropdown>
            </div>
          ) : (
            <motion.div whileTap={{ scale: 0.96 }} className="hidden sm:inline-flex">
              <Link
                to="/login"
                className="inline-flex items-center h-9 px-4 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                {t.nav.login}
              </Link>
            </motion.div>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
            className="lg:hidden h-9 w-9 rounded-lg border border-neutral-200 dark:border-neutral-800 inline-flex items-center justify-center text-neutral-700 dark:text-neutral-200 shrink-0 overflow-hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={mobileOpen ? 'close' : 'menu'}
                initial={{ opacity: 0, rotate: -90, scale: 0.8 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 90, scale: 0.8 }}
                transition={{ duration: 0.14, ease: EASE_OUT_EXPO }}
                className="inline-flex"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
            className="lg:hidden overflow-hidden border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950"
          >
            <div className="px-4 py-4 space-y-2">
              <div className="grid grid-cols-2 gap-2 text-sm font-medium">
                {mobileLinks.map((item, idx) => (
                  <motion.div
                    key={item.to}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, delay: idx * 0.018, ease: EASE_OUT_EXPO }}
                  >
                    <Link
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className="block px-3 py-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 hover:border-[#fedd16] transition-colors"
                    >
                      {item.label}
                    </Link>
                  </motion.div>
                ))}
              </div>
              <div className="pt-2 flex flex-wrap gap-2">
                <Link
                  to="/request"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2.5 px-4 rounded-lg bg-[#fedd16] text-black font-bold text-sm"
                >
                  {t.nav.requestMaintenance}
                </Link>
                {user ? (
                  <>
                    <Link
                      to={portalRoute}
                      onClick={() => setMobileOpen(false)}
                      className="py-2.5 px-4 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-semibold"
                    >
                      {portalLabel}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setMobileOpen(false);
                      }}
                      className="py-2.5 px-4 rounded-lg border border-rose-300 text-rose-600 text-sm font-semibold"
                    >
                      {t.nav.logout}
                    </button>
                  </>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="py-2.5 px-4 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-semibold"
                  >
                    {t.nav.login}
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
