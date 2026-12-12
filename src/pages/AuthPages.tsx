import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, ShieldAlert, UserCheck, Wrench } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_OUT_EXPO, MotionReveal, SPRING_SNAPPY } from '../components/ui/MotionPrimitives';
import { Button, Field, Input, SelectDropdown, Textarea } from '../components/ui/Primitives';
import type { AuthUser, Branch, ServiceCategory } from '../types/domain';

export function LoginPage() {
  const { apiFetch, setSession, pushToast } = useAuth();
  const { lang } = useI18n();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // First-run SuperAdmin claim state
  const [adminClaimed, setAdminClaimed] = useState<boolean>(true);
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPhone, setClaimPhone] = useState('');
  const [claimPassword, setClaimPassword] = useState('');

  useEffect(() => {
    fetch('/api/v1/auth/admin-status')
      .then((r) => r.json())
      .then((data) => setAdminClaimed(Boolean(data.claimed)))
      .catch(() => {});
  }, []);

  const redirectForRole = (role: AuthUser['role']) => {
    if (role === 'Technician') navigate('/technician');
    else if (role === 'Customer') navigate('/my-requests');
    else navigate('/admin');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ accessToken: string; user: AuthUser }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      setSession(res.accessToken, res.user);
      pushToast('success', lang === 'ar' ? `مرحباً ${res.user.fullName}` : `Welcome back, ${res.user.fullName}`);
      redirectForRole(res.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ accessToken: string; user: AuthUser }>('/api/v1/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify({
          fullName: claimName,
          email: claimEmail,
          phone: claimPhone,
          password: claimPassword,
        }),
      });
      setSession(res.accessToken, res.user);
      setAdminClaimed(true);
      pushToast('success', lang === 'ar' ? 'تم تفعيل حساب مدير النظام بنجاح' : 'Super Admin account claimed and signed in');
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <MotionReveal className="border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900 p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">
            {lang === 'ar' ? 'تسجيل الدخول إلى صلحلي' : 'Sign In to Sal7lyy'}
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
            {lang === 'ar'
              ? 'ادخل برقم الموبايل أو البريد الإلكتروني للوصول لبوابة العميل أو الفني أو الإدارة.'
              : 'Access your Customer, Technician, or Operations portal.'}
          </p>
        </div>

        <AnimatePresence initial={false}>
          {error && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
              className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {!showClaimForm ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <Field label={lang === 'ar' ? 'رقم الهاتف أو البريد الإلكتروني' : 'Phone Number or Email'}>
              <Input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="01xxxxxxxxx / email@example.com"
              />
            </Field>

            <Field label={lang === 'ar' ? 'كلمة المرور' : 'Password'}>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>

            <Button type="submit" size="lg" fullWidth loading={loading}>
              {loading ? (lang === 'ar' ? 'جاري الدخول...' : 'Signing in...') : lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleClaimAdmin} className="space-y-3.5">
            <div className="p-3 rounded-lg bg-[#fedd16]/15 border border-[#fedd16]/40 text-xs text-neutral-900 dark:text-neutral-100">
              {lang === 'ar'
                ? 'إعداد أولي لمرة واحدة: قم بإنشاء حساب مدير النظام الرئيسي (SuperAdmin) وتأمينه بكلمة مرور.'
                : 'First-run bootstrap: create and lock the initial Super Admin account.'}
            </div>
            <input
              type="text"
              required
              value={claimName}
              onChange={(e) => setClaimName(e.target.value)}
              placeholder={lang === 'ar' ? 'اسم مدير النظام' : 'Admin Full Name'}
              className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm"
            />
            <input
              type="email"
              value={claimEmail}
              onChange={(e) => setClaimEmail(e.target.value)}
              placeholder="admin@sal7lyy.net"
              className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm"
            />
            <input
              type="tel"
              required
              value={claimPhone}
              onChange={(e) => setClaimPhone(e.target.value)}
              placeholder="01000000000"
              className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm font-mono-tabular"
            />
            <input
              type="password"
              required
              value={claimPassword}
              onChange={(e) => setClaimPassword(e.target.value)}
              placeholder={lang === 'ar' ? 'كلمة مرور قوية (8+ أحرف)' : 'Strong Password (8+ chars)'}
              className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 h-10 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black font-bold text-sm"
              >
                {lang === 'ar' ? 'تفعيل لوحة الإدارة' : 'Claim Super Admin'}
              </button>
              <button
                type="button"
                onClick={() => setShowClaimForm(false)}
                className="px-4 h-10 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold"
              >
                {lang === 'ar' ? 'رجوع' : 'Back'}
              </button>
            </div>
          </form>
        )}

        {!adminClaimed && !showClaimForm && (
          <div className="p-3.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {lang === 'ar' ? 'لم يتم تفعيل حساب مدير النظام بعد.' : 'Initial Super Admin not claimed yet.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowClaimForm(true)}
              className="px-3 py-1.5 rounded bg-neutral-950 dark:bg-[#fedd16] text-white dark:text-black text-xs font-bold whitespace-nowrap shrink-0"
            >
              {lang === 'ar' ? 'تفعيل الإدارة' : 'Claim Admin'}
            </button>
          </div>
        )}

        <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs">
          <Link to="/register" className="font-bold hover:underline">
            {lang === 'ar' ? 'إنشاء حساب جديد' : 'Create an Account'}
          </Link>
          <Link to="/forgot-password" className="text-neutral-500 hover:underline">
            {lang === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot Password?'}
          </Link>
        </div>
      </MotionReveal>
    </div>
  );
}

export function RegisterPage() {
  const { apiFetch, setSession, pushToast } = useAuth();
  const { lang, pick } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [role, setRole] = useState<'Customer' | 'Technician'>(
    searchParams.get('role') === 'Technician' ? 'Technician' : 'Customer'
  );
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState('male');
  const [specialtyCategoryId, setSpecialtyCategoryId] = useState('cat-electricity');
  const [branchId, setBranchId] = useState('br-asyut');
  const [experienceYears, setExperienceYears] = useState('3');
  const [bio, setBio] = useState('');

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/v1/catalog/categories').then((r) => r.json()),
      fetch('/api/v1/catalog/coverage').then((r) => r.json()),
    ]).then(([c, cov]) => {
      setCategories(c.categories || []);
      setBranches((cov.branches || []).filter((b: Branch) => b.status === 'active'));
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ accessToken: string; user: AuthUser }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          phone,
          email: email || undefined,
          password,
          role,
          gender,
          specialtyCategoryId,
          branchId,
          experienceYears: Number(experienceYears),
          bio,
        }),
      });
      setSession(res.accessToken, res.user);
      pushToast('success', lang === 'ar' ? 'تم إنشاء الحساب بنجاح' : 'Account created successfully');
      navigate(role === 'Technician' ? '/technician' : '/my-requests');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <MotionReveal className="border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900 p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">
            {lang === 'ar' ? 'إنشاء حساب في صلحلي' : 'Register on Sal7lyy'}
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
            {lang === 'ar' ? 'اختر نوع الحساب وأدخل بياناتك الأساسية.' : 'Select your account role and complete registration.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {(['Customer', 'Technician'] as const).map((r) => {
            const active = role === r;
            const Icon = r === 'Customer' ? UserCheck : Wrench;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`relative p-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                  active ? 'text-black border-[#fedd16]' : 'border-neutral-200 dark:border-neutral-700'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="auth-role-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-[7px] bg-[#fedd16]"
                  />
                )}
                <Icon className="relative z-10 w-4 h-4" />
                <span className="relative z-10">
                  {r === 'Customer'
                    ? lang === 'ar'
                      ? 'عميل (منزل / شركة)'
                      : 'Customer'
                    : lang === 'ar'
                    ? 'فني صيانة'
                    : 'Technician'}
                </span>
              </button>
            );
          })}
        </div>

        <AnimatePresence initial={false}>
          {error && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
              className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={lang === 'ar' ? 'الاسم بالكامل' : 'Full Name'}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01xxxxxxxxx"
              className="font-mono-tabular"
            />
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={lang === 'ar' ? 'البريد (اختياري)' : 'Email (optional)'}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={lang === 'ar' ? 'كلمة المرور (8+ أحرف)' : 'Password (8+ chars)'}
            />
            <SelectDropdown
              fullWidth
              value={gender}
              onChange={setGender}
              options={[
                { value: 'male', label: lang === 'ar' ? 'ذكر' : 'Male' },
                { value: 'female', label: lang === 'ar' ? 'أنثى' : 'Female' },
              ]}
            />
          </div>

          <AnimatePresence initial={false}>
            {role === 'Technician' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                className="space-y-3 pt-3 border-t border-neutral-200 dark:border-neutral-800 overflow-visible"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <SelectDropdown
                    fullWidth
                    value={specialtyCategoryId}
                    onChange={setSpecialtyCategoryId}
                    options={categories.map((c) => ({
                      value: c.id,
                      label: pick(c.name_ar, c.name_en),
                    }))}
                  />
                  <SelectDropdown
                    fullWidth
                    value={branchId}
                    onChange={setBranchId}
                    options={branches.map((b) => ({
                      value: b.id,
                      label: pick(b.name_ar, b.name_en),
                    }))}
                  />
                </div>
                <Input
                  type="number"
                  min={0}
                  max={45}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  placeholder={lang === 'ar' ? 'سنوات الخبرة' : 'Years of Experience'}
                />
                <Textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={lang === 'ar' ? 'نبذة عن خبراتك المهنية والشهادات' : 'Brief summary of trade experience & certificates'}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <Button type="submit" size="lg" fullWidth loading={loading}>
            {loading
              ? lang === 'ar'
                ? 'جاري التسجيل...'
                : 'Creating Account...'
              : lang === 'ar'
              ? 'تسجيل الحساب'
              : 'Create Account'}
          </Button>
        </form>

        <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs text-center">
          <Link to="/login" className="font-bold hover:underline">
            {lang === 'ar' ? 'لديك حساب بالفعل؟ تسجيل الدخول' : 'Already have an account? Sign In'}
          </Link>
        </div>
      </MotionReveal>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { lang } = useI18n();
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState(false);

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <MotionReveal className="border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900 p-6 sm:p-8 space-y-4">
        <KeyRound className="w-7 h-7 text-[#eab308]" />
        <h1 className="font-display text-2xl font-bold">
          {lang === 'ar' ? 'استعادة كلمة المرور' : 'Reset Password'}
        </h1>
        <p className="text-xs text-neutral-600 dark:text-neutral-400">
          {lang === 'ar'
            ? 'أدخل رقم الهاتف المسجل أو تواصل مع خدمة العملاء على 01505820795 للتحقق وإعادة التعيين.'
            : 'Enter your registered phone number or contact Sal7lyy support on 01505820795 for identity reset.'}
        </p>

        {sent ? (
          <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
            {lang === 'ar'
              ? 'تم تسجيل طلب الاستعادة. في حال تفعيل بوابة الرسائل النصية سيصلك رمز التحقق، أو تواصل عبر واتساب +201094410342.'
              : 'Recovery request logged. Contact support via WhatsApp +201094410342 if SMS gateway is pending.'}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSent(true);
            }}
            className="space-y-3"
          >
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01xxxxxxxxx"
              className="w-full h-11 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm font-mono-tabular"
            />
            <button
              type="submit"
              className="w-full h-11 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] text-black font-bold text-sm"
            >
              {lang === 'ar' ? 'إرسال طلب الاستعادة' : 'Request Recovery'}
            </button>
          </form>
        )}
      </MotionReveal>
    </div>
  );
}
