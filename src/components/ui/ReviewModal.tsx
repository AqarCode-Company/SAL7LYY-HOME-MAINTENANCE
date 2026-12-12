import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Loader2, Star, Trash2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import type { MaintenanceRequest, TechnicianReview } from '../../types/domain';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from './MotionPrimitives';

interface ReviewModalProps {
  request: MaintenanceRequest | null;
  onClose: () => void;
  onSubmitted: (review: TechnicianReview) => void;
}

function StarRow({
  label,
  value,
  onChange,
  size = 'md',
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  size?: 'sm' | 'md';
}) {
  const [hovered, setHovered] = useState<number>(0);
  const active = hovered || value;
  const iconCls = size === 'sm' ? 'w-5 h-5' : 'w-7 h-7';

  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs sm:text-sm font-semibold text-neutral-800 dark:text-neutral-200">{label}</span>
      <div className="flex items-center gap-1" onMouseLeave={() => setHovered(0)}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= active;
          return (
            <motion.button
              key={star}
              type="button"
              whileHover={{ scale: 1.16 }}
              whileTap={{ scale: 0.85 }}
              transition={{ duration: 0.12 }}
              onMouseEnter={() => setHovered(star)}
              onClick={() => onChange(star)}
              aria-label={`${label}: ${star} / 5`}
              className="p-0.5 rounded focus:outline-none focus:ring-2 focus:ring-[#fedd16]"
            >
              <Star
                className={`${iconCls} transition-colors ${
                  filled
                    ? 'fill-[#fedd16] text-[#eab308]'
                    : 'text-neutral-300 dark:text-neutral-700'
                }`}
              />
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

export function ReviewModal({ request, onClose, onSubmitted }: ReviewModalProps) {
  const { apiFetch, pushToast } = useAuth();
  const { lang, pick } = useI18n();

  const [rating, setRating] = useState<number>(5);
  const [punctuality, setPunctuality] = useState<number>(5);
  const [quality, setQuality] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [photos, setPhotos] = useState<Array<{ name: string; dataUrl: string }>>([]);
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, onClose]);

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    setErrorMsg(null);
    const remaining = 4 - photos.length;
    if (remaining <= 0) {
      setErrorMsg(lang === 'ar' ? 'الحد الأقصى 4 صور للتقييم الواحد.' : 'Maximum 4 photos per review.');
      return;
    }

    const pickedFiles = Array.from(fileList).slice(0, remaining);
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];

    for (const file of pickedFiles) {
      if (!allowedMimes.includes(file.type)) {
        setErrorMsg(
          lang === 'ar'
            ? 'يرجى اختيار صور بصيغة JPG أو PNG أو WEBP فقط.'
            : 'Please upload JPG, PNG, or WEBP images only.'
        );
        continue;
      }
      if (file.size > 2 * 1024 * 1024) {
        setErrorMsg(
          lang === 'ar'
            ? `الصورة "${file.name}" تتجاوز الحد المسموح (2 ميجابايت).`
            : `Image "${file.name}" exceeds the 2 MB limit.`
        );
        continue;
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('File read error'));
        reader.readAsDataURL(file);
      });

      setPhotos((prev) => (prev.length < 4 ? [...prev, { name: file.name, dataUrl }] : prev));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!request) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ review: TechnicianReview }>(`/api/v1/requests/${request.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          rating,
          punctualityRating: punctuality,
          qualityRating: quality,
          comment: comment.trim(),
          photos: photos.map((p) => p.dataUrl),
        }),
      });
      pushToast(
        'success',
        lang === 'ar' ? 'شكراً لتقييمك! تم حفظ التقييم والصور بنجاح.' : 'Thank you! Your review & photos were submitted.'
      );
      onSubmitted(res.review);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Review failed';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {request && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
              <div>
                <div className="font-mono-tabular text-xs font-bold text-neutral-500">
                  {request.reference_code} · {pick(request.category_name_ar, request.category_name_en)}
                </div>
                <h2 id="review-modal-title" className="font-display font-bold text-lg mt-0.5">
                  {lang === 'ar' ? 'تقييم الفني بعد إتمام الخدمة' : 'Rate Technician & Completed Work'}
                </h2>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.88 }}
                transition={{ duration: 0.15 }}
                onClick={onClose}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {request.technician_name && (
            <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <div>
                <div className="text-xs text-neutral-500">{lang === 'ar' ? 'الفني المنفذ' : 'Assigned Technician'}</div>
                <div className="font-bold text-sm mt-0.5">{request.technician_name}</div>
              </div>
              <div className="font-mono-tabular text-xs font-bold text-[#eab308]">
                {rating} / 5
              </div>
            </div>
          )}

          <div className="space-y-3 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/50">
            <StarRow
              label={lang === 'ar' ? 'التقييم العام للخدمة' : 'Overall Satisfaction'}
              value={rating}
              onChange={setRating}
            />
            <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
              <StarRow
                label={lang === 'ar' ? 'الالتزام بالمواعيد' : 'Punctuality & Arrival'}
                value={punctuality}
                onChange={setPunctuality}
                size="sm"
              />
              <StarRow
                label={lang === 'ar' ? 'جودة الإصلاح والنظافة' : 'Repair Quality & Cleanliness'}
                value={quality}
                onChange={setQuality}
                size="sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
              {lang === 'ar' ? 'ملاحظاتك عن الخدمة (اختياري)' : 'Your Feedback (Optional)'}
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'شاركنا رأيك في دقة الموعد، كفاءة الفني، ونظافة المكان بعد الصيانة...'
                  : 'Share details on arrival time, technical skill, and post-repair cleanup...'
              }
              className="w-full p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#fedd16]"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-neutral-700 dark:text-neutral-300">
                {lang === 'ar' ? 'صور الأعمال المنفذة (حتى 4 صور)' : 'Completion Photos (Up to 4)'}
              </span>
              <span className="font-mono-tabular text-neutral-500">{photos.length}/4</span>
            </div>

            <motion.div
              animate={{ scale: dragOver ? 1.015 : 1 }}
              transition={{ duration: 0.14 }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                processFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
                dragOver
                  ? 'border-[#fedd16] bg-[#fedd16]/10'
                  : 'border-neutral-300 dark:border-neutral-700 hover:border-[#fedd16]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  processFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <Camera className="w-6 h-6 mx-auto text-neutral-400 mb-1.5" />
              <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {lang === 'ar' ? 'اسحب الصور هنا أو اضغط للاختيار' : 'Drag & drop photos or click to browse'}
              </div>
              <div className="text-[11px] text-neutral-500 mt-0.5">
                JPG, PNG, WEBP · {lang === 'ar' ? 'بحد أقصى 2 ميجابايت للصورة' : 'Max 2 MB each'}
              </div>
            </motion.div>

            {photos.length > 0 && (
              <div className="grid grid-cols-4 gap-2 pt-1">
                <AnimatePresence initial={false}>
                  {photos.map((photo, idx) => (
                    <motion.div
                      key={`${photo.name}-${idx}`}
                      layout
                      initial={{ opacity: 0, scale: 0.88 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                      className="relative group aspect-square rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800"
                    >
                      <img
                        src={photo.dataUrl}
                        alt={photo.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={lang === 'ar' ? 'حذف الصورة' : 'Remove photo'}
                        className="absolute top-1 end-1 p-1 rounded-md bg-black/70 text-white hover:bg-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          <AnimatePresence initial={false}>
            {errorMsg && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: EASE_OUT_EXPO }}
                className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300"
              >
                {errorMsg}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-200 dark:border-neutral-800">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 whitespace-nowrap shrink-0"
            >
              {lang === 'ar' ? 'لاحقاً' : 'Cancel'}
            </motion.button>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#fedd16] hover:bg-[#e5c60d] disabled:opacity-60 text-black text-xs font-bold whitespace-nowrap shrink-0"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{lang === 'ar' ? 'إرسال التقييم والصور' : 'Submit Review'}</span>
            </motion.button>
          </div>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
