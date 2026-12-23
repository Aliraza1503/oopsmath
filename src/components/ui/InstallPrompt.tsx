import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { Modal } from './Modal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'oopsmath-install-dismissed';
const LEGACY_DISMISS_KEY = 'numrush-install-dismissed';

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const isSafari = /safari/.test(ua) && !/crios|fxios|edgios|chrome/.test(ua);
  return isIos && isSafari;
}

export function InstallPrompt() {
  const activeModal = useStore((s) => s.activeModal);
  const setActiveModal = useStore((s) => s.setActiveModal);
  const closeModal = useStore((s) => s.closeModal);

  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(() => isRunningStandalone());
  const [dismissed, setDismissed] = useState(() => {
    try {
      return (
        localStorage.getItem(DISMISS_KEY) === '1' ||
        localStorage.getItem(LEGACY_DISMISS_KEY) === '1'
      );
    } catch {
      return false;
    }
  });

  const iosSafari = isIosSafari();
  const showIosGuide = activeModal === 'ios-install';

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setStandalone(true);
      setDeferred(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (standalone || dismissed) return null;
  if (!deferred && !iosSafari) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleInstall = async () => {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === 'accepted') setStandalone(true);
      setDeferred(null);
    } else if (iosSafari) {
      setActiveModal('ios-install');
    }
  };

  return (
    <>
      <div className="glass-panel rounded-[22px] px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 dark:bg-[#2A2C36] dark:text-[#6D7BFF] dark:border-[#363847] flex items-center justify-center shrink-0">
            {iosSafari && !deferred ? (
              <Smartphone className="w-4 h-4" />
            ) : (
              <Download className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-fg truncate">Install OopsMath App</div>
            <div className="text-[11px] text-muted truncate">
              {iosSafari && !deferred
                ? 'Add to iPhone Home Screen • Works offline'
                : 'Fullscreen on your Home Screen • Offline ready'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstall}
            className="btn-ink h-8 px-3.5 rounded-full text-xs"
          >
            {iosSafari && !deferred ? 'How' : 'Install'}
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="p-1.5 rounded-full text-subtle hover:text-fg hover:bg-surface-soft transition"
            aria-label="Dismiss install banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <Modal open={showIosGuide} onClose={() => closeModal('ios-install')} title="Install on iPhone / iPad">
        <ol className="space-y-3 text-sm text-fg/90 leading-relaxed">
          <li className="flex items-start gap-2.5">
            <span className="num-mono w-6 h-6 rounded-lg bg-accent-soft text-sky-700 dark:text-[#8E98FF] border border-line text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <span>
              Tap the <Share className="w-4 h-4 inline text-sky-600 dark:text-[#6D7BFF] mx-0.5" />{' '}
              <strong>Share</strong> button at the bottom of Safari.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="num-mono w-6 h-6 rounded-lg bg-accent-soft text-sky-700 dark:text-[#8E98FF] border border-line text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <span>
              Scroll down and tap <strong>Add to Home Screen</strong>.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="num-mono w-6 h-6 rounded-lg bg-emerald-50 dark:bg-[#14251F] text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-[#1E3B30] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <span>
              Tap <strong>Add</strong> — OopsMath launches fullscreen with its own icon and works offline!
            </span>
          </li>
        </ol>
      </Modal>
    </>
  );
}
