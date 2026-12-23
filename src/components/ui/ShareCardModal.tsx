import { useState } from 'react';
import { Check, Copy, MessageCircle, Share2, Zap } from 'lucide-react';
import { Modal } from './Modal';
import { openWhatsAppShare, shareOrCopy } from '../../lib/share';
import { useStore } from '../../store/useStore';
import { sfx } from '../../lib/sound';

export function ShareCardModal() {
  const payload = useStore((s) => s.shareModal);
  const close = useStore((s) => s.openShareModal);
  const pushToast = useStore((s) => s.pushToast);
  const [copied, setCopied] = useState(false);

  if (!payload) return null;

  const handleCopy = async () => {
    sfx.tap();
    const res = await shareOrCopy(payload);
    if (res === 'copied') {
      setCopied(true);
      pushToast('Copied share card', 'emerald');
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleWhatsApp = () => {
    sfx.tap();
    openWhatsAppShare(payload.whatsappText);
  };

  return (
    <Modal open={Boolean(payload)} onClose={() => close(null)} title="Share Result Card">
      <div className="space-y-4">
        <div className="rounded-2xl border border-line bg-surface-alt p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-600 via-purple-500 to-indigo-500 flex items-center justify-center text-white">
                <Zap className="w-3.5 h-3.5 fill-current" />
              </div>
              <span className="font-extrabold text-sm tracking-tight text-fg">OopsMath</span>
            </div>
            <span className="num-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface text-muted border border-line">
              {payload.title}
            </span>
          </div>

          <h4 className="text-xl font-black text-fg tracking-tight">{payload.headline}</h4>
          <p className="num-mono text-xs text-muted mt-1">{payload.bodyText}</p>

          <div className="mt-4 py-3 px-3 rounded-xl bg-surface border border-line text-center">
            {payload.gridLines.map((line, i) => (
              <div key={i} className="num-mono text-base sm:text-lg tracking-wider font-bold text-fg">
                {line}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 mt-3">
            {payload.stats.map((st) => (
              <div
                key={st.label}
                className="rounded-xl bg-surface border border-line py-2 px-2 text-center"
              >
                <div className="text-[10px] uppercase tracking-wider text-muted font-semibold">
                  {st.label}
                </div>
                <div
                  className={`num-mono text-sm font-extrabold mt-0.5 ${
                    st.tone === 'emerald'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : st.tone === 'amber'
                        ? 'text-amber-600 dark:text-amber-300'
                        : 'text-sky-600 dark:text-[#6D7BFF]'
                  }`}
                >
                  {st.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        <pre className="num-mono text-[11px] text-muted bg-surface-alt border border-line rounded-xl p-3 whitespace-pre-wrap break-words leading-relaxed">
          {payload.whatsappText}
        </pre>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleWhatsApp}
            className="btn-emerald h-11 rounded-full flex items-center justify-center gap-2 text-xs font-bold"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="btn-ink h-11 rounded-full text-xs flex items-center justify-center gap-2"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy / Share'}
          </button>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-subtle">
          <Share2 className="w-3 h-3" />
          <span>Friends tap the link to play immediately</span>
        </div>
      </div>
    </Modal>
  );
}
