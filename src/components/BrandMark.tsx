export const APP_LOGO_SRC = '/assets/aistudio/1797498135153__1__f1fe0407.png';

export function BrandMark({
  compact = false,
  size = 'md',
}: {
  compact?: boolean;
  size?: 'md' | 'lg';
}) {
  const iconSizeClass = size === 'lg' ? 'w-10 h-10 rounded-xl' : 'w-8 h-8 rounded-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <img
        src={APP_LOGO_SRC}
        alt="AGS AI ASSISTANT logo"
        className={`${iconSizeClass} object-cover border border-blue-400/25 shadow-sm shrink-0`}
      />
      <span className="font-display font-bold tracking-tight text-slate-900 dark:text-white text-base">
        {compact ? 'AGS AI' : 'AGS AI ASSISTANT'}
      </span>
    </span>
  );
}
