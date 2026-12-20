'use client';

import { useState } from 'react';
import { NIGERIAN_STATES, POPULAR_STATES, STATE_CAPITALS, stateLabel } from '@/lib/states';

export function StateFilter({ value, onChange }: { value: string; onChange: (state: string) => void }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);

  function pick(state: string) {
    onChange(state);
    setOpen(false);
    setAll(false);
  }

  const option = (state: string) => (
    <button
      key={state}
      type="button"
      onClick={() => pick(state)}
      className={`label-md rounded px-3 py-2 text-left hover:bg-surface-container-high ${state === value ? 'bg-surface-container-high font-bold' : ''}`}
    >
      {stateLabel(state)}
      {STATE_CAPITALS[state] && <span className="label-sm block font-normal text-on-surface-variant">{STATE_CAPITALS[state]}</span>}
    </button>
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`label-md flex items-center gap-2 rounded border px-4 py-2 ${
          value ? 'border-trust-blue-900 bg-surface-container-low text-trust-blue-900' : 'border-border-gray-200 bg-surface-container-lowest text-on-surface'
        }`}
      >
        {value ? `State: ${stateLabel(value)}` : 'State'}
        <span className="material-symbols-outlined text-[18px]">expand_more</span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-20 mt-2 flex w-56 flex-col rounded-lg border border-border-gray-200 bg-surface-container-lowest p-2 shadow-lg">
          {value && (
            <button type="button" onClick={() => pick('')} className="label-md rounded px-3 py-2 text-left text-error">
              Any state
            </button>
          )}
          {POPULAR_STATES.map(option)}
          <button type="button" onClick={() => { setAll(true); setOpen(false); }} className="label-md px-3 py-2 text-left font-bold text-secondary">
            See all states
          </button>
        </div>
      )}
      {all && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={() => setAll(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="All states"
            className="flex max-h-[80vh] w-full max-w-lg flex-col rounded-xl bg-surface-container-lowest p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <h3 className="headline-md text-on-surface">All states</h3>
              <button type="button" onClick={() => setAll(false)} aria-label="Close" className="material-symbols-outlined">
                close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-3">{NIGERIAN_STATES.map(option)}</div>
          </div>
        </div>
      )}
    </div>
  );
}
