import { useEffect, useId, useRef } from 'react';

export default function ConfirmationDialog({ confirmation }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const open = Boolean(confirmation);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); confirmation?.onCancel(); }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-900/40"
    >
      {confirmation && (
        <>
          <h2 id={titleId} className="text-lg font-semibold">{confirmation.title}</h2>
          <p id={descriptionId} className="mt-2 text-sm text-slate-600">{confirmation.description}</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" autoFocus onClick={confirmation.onCancel} className="min-h-11 rounded-lg border border-slate-200 px-3 text-sm hover:bg-slate-50">
              {confirmation.cancelLabel}
            </button>
            <button type="button" onClick={confirmation.onConfirm} className="min-h-11 rounded-lg bg-red-600 px-3 text-sm font-medium text-white hover:bg-red-700">
              {confirmation.confirmLabel}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
