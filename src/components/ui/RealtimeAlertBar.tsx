import { BellRing, ChevronDown, Radio, Volume2, VolumeX, Wrench, MessageCircle, Zap } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { notifyRealtimeEvent, playAlertSound, useAlertPrefs } from '../../lib/alerts';
import { Button, Dropdown, DropdownItem, Switch, Tooltip } from './Primitives';

export function RealtimeAlertBar({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { sseConnected, pushToast } = useAuth();
  const { lang } = useI18n();
  const { prefs, permission, updatePrefs, enableBrowserPush } = useAlertPrefs();

  const handleEnablePush = async () => {
    const res = await enableBrowserPush();
    if (res === 'granted') {
      playAlertSound('dispatch', true);
      notifyRealtimeEvent({
        dedupKey: `test-enable-${Date.now()}`,
        kind: 'dispatch',
        playAudio: false,
        title: lang === 'ar' ? 'تم تفعيل تنبيهات صلحلي الفورية' : 'Sal7lyy Live Alerts Activated',
        body:
          lang === 'ar'
            ? 'ستصلك إشعارات سطح المكتب فوراً عند وصول طلبات جديدة أو رسائل العملاء.'
            : 'Desktop notifications are now active for incoming dispatch orders and customer messages.',
      });
      pushToast(
        'success',
        lang === 'ar' ? 'تم تفعيل إشعارات سطح المكتب والصوت' : 'Browser push & sound alerts enabled'
      );
    } else if (res === 'denied') {
      pushToast(
        'error',
        lang === 'ar'
          ? 'تم رفض إذن الإشعارات في المتصفح — يرجى السماح بها من شريط العنوان'
          : 'Notification permission denied — enable it in browser site settings'
      );
    }
  };

  const handleTest = (kind: 'dispatch' | 'urgent' | 'chat') => {
    playAlertSound(kind, true);
    const title =
      kind === 'urgent'
        ? lang === 'ar'
          ? 'تنبيه تجربة: طلب صيانة عاجل #REQ-TEST'
          : 'Test Alert: URGENT Dispatch #REQ-TEST'
        : kind === 'dispatch'
        ? lang === 'ar'
          ? 'تنبيه تجربة: طلب توجيه وارد #REQ-TEST'
          : 'Test Alert: Incoming Dispatch Order #REQ-TEST'
        : lang === 'ar'
        ? 'تنبيه تجربة: رسالة عميل جديدة'
        : 'Test Alert: Incoming Customer Chat Message';
    const body =
      kind === 'chat'
        ? lang === 'ar'
          ? 'السلام عليكم، أرجو تأكيد موعد وصول الفني.'
          : 'Hello, confirming technician arrival window.'
        : lang === 'ar'
        ? 'أسيوط — حي شرق · صيانة كهرباء'
        : 'Asyut — East District · Electrical Maintenance';

    if (permission === 'granted' && prefs.browserPushEnabled) {
      notifyRealtimeEvent({
        dedupKey: `test-${kind}-${Date.now()}`,
        kind,
        playAudio: false,
        title,
        body,
      });
    }
    pushToast('info', title);
  };

  return (
    <div
      className={`rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
      } flex flex-wrap items-center justify-between gap-3`}
    >
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="inline-flex items-center gap-2 font-semibold text-neutral-800 dark:text-neutral-200 whitespace-nowrap">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              sseConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
            }`}
          />
          <Radio className="w-3.5 h-3.5 text-[#eab308] shrink-0" />
          <span>
            {sseConnected
              ? lang === 'ar'
                ? 'البث الفوري للطلبات والرسائل نشط'
                : 'Live Dispatch & Chat Stream Active'
              : lang === 'ar'
              ? 'جاري مزامنة البث الفوري...'
              : 'Syncing Live Stream...'}
          </span>
        </div>

        <span className="hidden sm:inline text-neutral-300 dark:text-neutral-700">|</span>

        <div className="flex flex-wrap items-center gap-4">
          <Switch
            checked={prefs.soundEnabled}
            onChange={(next) => {
              updatePrefs({ soundEnabled: next });
              if (next) playAlertSound('chat', true);
            }}
            label={
              prefs.soundEnabled
                ? lang === 'ar'
                  ? 'صوت التنبيهات مفعل'
                  : 'Alert Sounds On'
                : lang === 'ar'
                ? 'الصوت مكتوم'
                : 'Sounds Muted'
            }
          />
          {!compact && (
            <>
              <Switch
                checked={prefs.dispatchAlerts}
                onChange={(next) => updatePrefs({ dispatchAlerts: next })}
                label={lang === 'ar' ? 'طلبات التوجيه' : 'Dispatch Orders'}
              />
              <Switch
                checked={prefs.chatAlerts}
                onChange={(next) => updatePrefs({ chatAlerts: next })}
                label={lang === 'ar' ? 'رسائل العملاء' : 'Chat Messages'}
              />
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {permission === 'granted' ? (
          <div className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950">
            <Switch
              checked={prefs.browserPushEnabled}
              onChange={(next) => updatePrefs({ browserPushEnabled: next })}
              label={
                prefs.browserPushEnabled
                  ? lang === 'ar'
                    ? 'إشعارات المتصفح مفعلة'
                    : 'Desktop Push On'
                  : lang === 'ar'
                  ? 'إشعارات المتصفح متوقفة'
                  : 'Desktop Push Paused'
              }
            />
          </div>
        ) : permission === 'unsupported' ? (
          <span className="text-[11px] text-neutral-500">
            {lang === 'ar' ? 'تنبيهات الصوت مفعلة' : 'In-tab Audio Alerts Active'}
          </span>
        ) : (
          <Tooltip
            content={
              permission === 'denied'
                ? lang === 'ar'
                  ? 'تم حظر الإشعارات في إعدادات المتصفح'
                  : 'Allow notifications in browser site settings'
                : lang === 'ar'
                ? 'استلام تنبيه فوري خارج التبويب عند ورود طلب أو رسالة'
                : 'Receive desktop alerts even when tab is minimized'
            }
          >
            <Button
              size="sm"
              variant={permission === 'denied' ? 'outline' : 'primary'}
              icon={BellRing}
              onClick={handleEnablePush}
            >
              {permission === 'denied'
                ? lang === 'ar'
                  ? 'الإشعارات محظورة'
                  : 'Push Blocked'
                : lang === 'ar'
                ? 'تفعيل إشعارات المتصفح'
                : 'Enable Browser Push'}
            </Button>
          </Tooltip>
        )}

        <Dropdown
          align="end"
          panelClassName="w-56"
          trigger={
            <Button size="sm" variant="outline" icon={prefs.soundEnabled ? Volume2 : VolumeX}>
              <span>{lang === 'ar' ? 'اختبار التنبيه' : 'Test Alert'}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-70" />
            </Button>
          }
        >
          {(close) => (
            <div className="space-y-0.5">
              <DropdownItem
                icon={Wrench}
                label={lang === 'ar' ? 'تجربة تنبيه طلب وارد' : 'Test Dispatch Order Chime'}
                onClick={() => {
                  handleTest('dispatch');
                  close();
                }}
              />
              <DropdownItem
                icon={Zap}
                label={lang === 'ar' ? 'تجربة تنبيه طلب عاجل' : 'Test Urgent Order Alert'}
                onClick={() => {
                  handleTest('urgent');
                  close();
                }}
              />
              <DropdownItem
                icon={MessageCircle}
                label={lang === 'ar' ? 'تجربة تنبيه رسالة عميل' : 'Test Customer Chat Chime'}
                onClick={() => {
                  handleTest('chat');
                  close();
                }}
              />
            </div>
          )}
        </Dropdown>
      </div>
    </div>
  );
}
