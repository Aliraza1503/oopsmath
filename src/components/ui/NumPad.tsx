import { Delete, CornerDownLeft } from 'lucide-react';
import { sfx } from '../../lib/sound';
import { haptics } from '../../lib/haptics';

interface NumPadProps {
  onDigit: (d: string) => void;
  onBackspace: () => void;
  onClear?: () => void;
  onSubmit?: () => void;
  allowNegative?: boolean;
  onToggleSign?: () => void;
  disabled?: boolean;
  compact?: boolean;
  submitLabel?: string;
}

export function NumPad({
  onDigit,
  onBackspace,
  onClear,
  onSubmit,
  allowNegative = false,
  onToggleSign,
  disabled = false,
  compact = false,
  submitLabel = 'OK',
}: NumPadProps) {
  const heightCls = compact ? 'h-11 text-base' : 'h-14 text-2xl';

  const handleDigit = (d: string) => {
    if (disabled) return;
    sfx.tap();
    haptics.light();
    onDigit(d);
  };

  const handleBack = () => {
    if (disabled) return;
    sfx.tap();
    haptics.light();
    onBackspace();
  };

  const handleSubmit = () => {
    if (disabled || !onSubmit) return;
    haptics.medium();
    onSubmit();
  };

  const keyBase =
    'keycap num-mono select-none rounded-2xl font-bold flex items-center justify-center touch-manipulation disabled:opacity-40';

  return (
    <div className="w-full select-none grid grid-cols-3 gap-2.5">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button
          key={d}
          type="button"
          disabled={disabled}
          onClick={() => handleDigit(d)}
          className={`${keyBase} ${heightCls}`}
          aria-label={`Digit ${d}`}
        >
          {d}
        </button>
      ))}

      {allowNegative && onToggleSign ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            sfx.tap();
            haptics.light();
            onToggleSign();
          }}
          className={`${keyBase} ${heightCls} text-amber-600 dark:text-amber-300`}
          aria-label="Toggle negative sign"
        >
          ±
        </button>
      ) : onClear ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            sfx.tap();
            haptics.light();
            onClear();
          }}
          className={`${keyBase} ${heightCls} text-xs font-sans uppercase tracking-wider text-muted`}
        >
          CLR
        </button>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={handleBack}
          className={`${keyBase} ${heightCls} text-red-500 dark:text-red-400`}
          aria-label="Backspace"
        >
          <Delete className="w-5 h-5" />
        </button>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => handleDigit('0')}
        className={`${keyBase} ${heightCls}`}
        aria-label="Digit 0"
      >
        0
      </button>

      {onSubmit ? (
        <div className="flex gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={handleBack}
            className={`${keyBase} ${heightCls} flex-1 text-red-500 dark:text-red-400`}
            aria-label="Backspace"
          >
            <Delete className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={handleSubmit}
            className={`btn-ink ${heightCls} flex-1 rounded-2xl flex items-center justify-center gap-1 text-sm font-sans`}
            aria-label="Submit answer"
          >
            <CornerDownLeft className="w-4 h-4" />
            <span className="hidden sm:inline">{submitLabel}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={handleBack}
          className={`${keyBase} ${heightCls} text-red-500 dark:text-red-400`}
          aria-label="Backspace"
        >
          <Delete className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
