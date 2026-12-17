import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface PillTabOption<T extends string> {
  id: T;
  label: string;
  icon?: string;
}

interface SlidingPillTabsProps<T extends string> {
  options: Array<PillTabOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function SlidingPillTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = 'View mode',
  className = '',
}: SlidingPillTabsProps<T>) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Map<T, HTMLButtonElement>>(new Map());
  const [guideStyle, setGuideStyle] = useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({ left: 0, width: 0, ready: false });

  const updateGuide = useCallback(() => {
    const activeBtn = btnRefs.current.get(value);
    if (!activeBtn) return;

    if (activeBtn.offsetWidth <= 0) return;

    setGuideStyle({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    updateGuide();
  }, [updateGuide, options]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const ro = new ResizeObserver(() => updateGuide());
    ro.observe(track);
    btnRefs.current.forEach((btn) => ro.observe(btn));

    let mounted = true;
    document.fonts?.ready?.then(() => {
      if (mounted) updateGuide();
    });

    return () => {
      mounted = false;
      ro.disconnect();
    };
  }, [updateGuide]);

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex items-center p-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 ${className}`}
    >
      {/* Animated Sliding Tap Pill Guide */}
      <span
        aria-hidden="true"
        style={{
          transform: `translate3d(${guideStyle.left}px, 0, 0)`,
          width: `${guideStyle.width}px`,
          opacity: guideStyle.ready ? 1 : 0,
        }}
        className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-full bg-light-primary shadow-sm transition-[transform,width,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
      />

      {options.map((opt) => {
        const isActive = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              if (el) btnRefs.current.set(opt.id, el);
              else btnRefs.current.delete(opt.id);
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.id)}
            className={`relative z-10 inline-flex items-center justify-center gap-1 px-3 py-1 rounded-full font-body text-label-sm whitespace-nowrap shrink-0 cursor-pointer select-none transition-[color,transform] duration-200 active:scale-[0.96] motion-reduce:transition-none ${
              isActive
                ? 'text-light-on-primary'
                : 'text-light-on-surface hover:text-light-primary'
            }`}
          >
            {opt.icon && (
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                {opt.icon}
              </span>
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface CollapsiblePillMorphProps {
  expanded: boolean;
  align?: 'left' | 'center' | 'right';
  expandedContent: React.ReactNode;
  collapsedContent: React.ReactNode;
  className?: string;
}

export function CollapsiblePillMorph({
  expanded,
  align = 'left',
  expandedContent,
  collapsedContent,
  className = '',
}: CollapsiblePillMorphProps) {
  const anchorClass =
    align === 'right'
      ? 'right-0 origin-bottom-right'
      : align === 'center'
        ? 'left-1/2 -translate-x-1/2 origin-bottom'
        : 'left-0 origin-bottom-left';

  const originClass =
    align === 'right'
      ? 'origin-bottom-right'
      : align === 'center'
        ? 'origin-bottom'
        : 'origin-bottom-left';

  return (
    <div className={`relative pointer-events-none ${className}`}>
      <div
        aria-hidden={!expanded}
        inert={!expanded}
        className={`${originClass} transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          expanded
            ? 'relative pointer-events-auto opacity-100 scale-100 translate-y-0'
            : `absolute bottom-0 ${anchorClass} pointer-events-none opacity-0 scale-95 translate-y-1.5`
        }`}
      >
        {expandedContent}
      </div>

      <div
        aria-hidden={expanded}
        inert={expanded}
        className={`${originClass} transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          !expanded
            ? 'relative pointer-events-auto opacity-100 scale-100 translate-y-0'
            : `absolute bottom-0 ${anchorClass} pointer-events-none opacity-0 scale-95 translate-y-1.5`
        }`}
      >
        {collapsedContent}
      </div>
    </div>
  );
}
