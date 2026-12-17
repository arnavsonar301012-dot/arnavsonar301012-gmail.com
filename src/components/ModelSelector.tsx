import { Check, ChevronDown, Lock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ModelWithStatus, ProviderStatus } from '../shared/models';

interface ModelSelectorProps {
  models: ModelWithStatus[];
  providers: ProviderStatus[];
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
}

export function ModelSelector({
  models,
  providers,
  selectedModelId,
  onSelectModel,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedModel = models.find((m) => m.id === selectedModelId) || models[0];

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select AI model"
        className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-full ios-liquid-glass-surface text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500"
      >
        <span className="truncate max-w-[128px] sm:max-w-[220px]">
          {selectedModel ? selectedModel.name : 'Select Model'}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Available AI models"
          className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] shadow-2xl p-2 z-50"
        >
          {providers.map((provider) => {
            const providerModels = models.filter((m) => m.provider === provider.id);
            return (
              <div key={provider.id} className="mb-2 last:mb-0">
                <div className="flex items-center justify-between px-2.5 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>{provider.name}</span>
                  <span
                    className={
                      provider.configured
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }
                  >
                    {provider.primary
                      ? provider.configured
                        ? 'Primary · Ready'
                        : 'Primary · Unconfigured'
                      : provider.configured
                      ? 'Optional · Ready'
                      : 'Optional · Disabled'}
                  </span>
                </div>
                <div className="space-y-1">
                  {providerModels.map((model) => {
                    const isSelected = model.id === selectedModelId;
                    const disabled = !model.configured;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={disabled}
                        onClick={() => {
                          if (!disabled) {
                            onSelectModel(model.id);
                            setOpen(false);
                          }
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start justify-between gap-2 transition-colors ${
                          disabled
                            ? 'opacity-50 cursor-not-allowed text-slate-400 dark:text-slate-500'
                            : isSelected
                            ? 'bg-blue-600/10 dark:bg-blue-500/15 text-blue-700 dark:text-blue-200'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{model.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {disabled ? model.disabledReason : model.capabilityLabel}
                          </div>
                        </div>
                        <span className="shrink-0 mt-0.5">
                          {disabled ? (
                            <Lock className="w-3.5 h-3.5 text-slate-400" />
                          ) : isSelected ? (
                            <Check className="w-4 h-4 text-blue-500" />
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
