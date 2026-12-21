import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

export default function OverflowMenu({
  items = [],
  ariaLabel = '추가 작업',
  buttonLabel = '',
  align = 'right',
  placement = 'bottom',
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!items.length) return null;

  const posClass = placement === 'top' ? 'bottom-full mb-1.5 origin-bottom' : 'top-full mt-1.5 origin-top';
  const alignClass = align === 'left' ? 'left-0' : 'right-0';

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`cg-press inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white border border-[var(--border-strong)] rounded-lg hover:bg-slate-50 disabled:opacity-45 cursor-pointer ${
          buttonLabel ? 'px-3 py-1.5' : 'p-1.5'
        }`}
      >
        <MoreHorizontal className="w-4 h-4 shrink-0" />
        {buttonLabel && <span>{buttonLabel}</span>}
      </button>

      {open && (
        <div
          role="menu"
          className={`cg-popover-enter absolute ${posClass} ${alignClass} min-w-[176px] bg-white border border-[var(--border-hairline)] rounded-xl py-1 z-30 text-xs`}
          style={{ boxShadow: 'var(--shadow-overlay)' }}
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <React.Fragment key={item.id}>
                {item.dividerBefore && <div className="my-1 border-t border-[var(--border-hairline)]" />}
                <button
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    item.onClick?.();
                  }}
                  className={`w-full px-3 py-2 flex items-center gap-2 text-left transition-colors disabled:opacity-40 cursor-pointer ${
                    item.destructive
                      ? 'text-red-700 hover:bg-red-50'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />}
                  <span className="truncate">{item.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
