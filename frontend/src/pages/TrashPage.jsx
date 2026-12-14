import { useEffect, useRef, useState } from 'react';
import { permanentlyDeleteNote, restoreTrashedNote } from '../api/client.js';
import PageState from '../components/PageState.jsx';
import { useNotes } from '../context/NotesContext.jsx';
import { useUser } from '../context/UserContext.jsx';
import { formatDate, formatTime } from '../utils/date.js';

export default function TrashPage() {
  const { selectedUser } = useUser();
  const { trash, refreshLists } = useNotes();
  const { notes, loading, error, refresh } = trash;
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmation, setConfirmation] = useState(null);
  const [pending, setPending] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const requestController = useRef(null);
  const selectAllRef = useRef(null);
  const selectedNotes = notes.filter((note) => selectedIds.includes(note.id));
  const busy = pending !== null;
  const allSelected = notes.length > 0 && selectedNotes.length === notes.length;

  useEffect(() => () => requestController.current?.abort(), []);

  useEffect(() => {
    // Lists are temporarily empty while refreshing; preserve failed selections then.
    if (loading || error) return;
    const validIds = new Set(notes.map((note) => note.id));
    setSelectedIds((current) => current.filter((id) => validIds.has(id)));
    setConfirmation(null);
  }, [notes, loading, error]);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selectedNotes.length > 0 && !allSelected;
    }
  }, [selectedNotes.length, allSelected, loading, error]);

  function changeSelection(ids) {
    if (requestController.current) return;
    setSelectedIds(ids);
    setConfirmation(null);
  }

  async function runAction(kind, targets, bulk = false) {
    // The ref closes the gap before React renders disabled controls.
    if (requestController.current || loading || error || targets.length === 0) return;
    const controller = new AbortController();
    requestController.current = controller;
    setPending({ kind, total: targets.length, completed: 0 });
    setConfirmation(null);
    setFeedback(null);
    const succeededIds = [];
    const failures = [];
    let successMessage = '';

    try {
      // Existing endpoints operate on one note. Continue after individual failures.
      for (const note of targets) {
        if (controller.signal.aborted) return;
        try {
          const result = kind === 'restore'
            ? await restoreTrashedNote(note.id, selectedUser.id, controller.signal)
            : await permanentlyDeleteNote(note.id, selectedUser.id, controller.signal);
          if (controller.signal.aborted) return;
          succeededIds.push(note.id);
          successMessage = result.message;
        } catch (requestError) {
          if (controller.signal.aborted) return;
          failures.push({ id: note.id, title: note.title, message: requestError.message });
        }
        setPending({ kind, total: targets.length, completed: succeededIds.length + failures.length });
      }

      setSelectedIds((current) => current.filter((id) => !succeededIds.includes(id)));
      if (bulk && succeededIds.length > 0) {
        const count = succeededIds.length;
        successMessage = kind === 'restore'
          ? count === 1 ? 'U rikthye 1 shënim.' : `U rikthyen ${count} shënime.`
          : count === 1 ? 'U fshi përgjithmonë 1 shënim.' : `U fshinë përgjithmonë ${count} shënime.`;
      }
      setFeedback({ successMessage, failures });
      refreshLists();
    } finally {
      if (!controller.signal.aborted) {
        requestController.current = null;
        setPending(null);
      }
    }
  }

  function deleteNote(note) {
    if (requestController.current) return;
    if (confirmation === note.id) runAction('delete', [note]);
    else setConfirmation(note.id);
  }

  function deleteSelected() {
    if (requestController.current || selectedNotes.length === 0) return;
    if (confirmation === 'bulk') runAction('delete', selectedNotes, true);
    else setConfirmation('bulk');
  }

  return (
    <>
      <header className="border-b border-slate-200 px-4 py-4 md:px-6">
        <h1 className="text-lg font-semibold">Koshi</h1>
        <p className="mt-1 text-sm text-slate-500">Shënimet në kosh nuk shihen nga askush, as nga ata me të cilët i keni ndarë.</p>
      </header>

      {(feedback || pending) && (
        <div className="space-y-3 px-4 pt-4 md:px-6">
          {pending && <p role="status" className="text-sm text-slate-600">{pending.kind === 'restore' ? 'Duke rikthyer shënimet…' : 'Duke fshirë përgjithmonë…'} {pending.completed} / {pending.total}</p>}
          {feedback?.successMessage && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{feedback.successMessage}</p>}
          {feedback?.failures.length > 0 && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <p className="font-medium">Veprimi dështoi për {feedback.failures.length} {feedback.failures.length === 1 ? 'shënim' : 'shënime'}.</p>
              <ul className="mt-2 space-y-1">
                {feedback.failures.map((failure) => <li key={failure.id} className="wrap-anywhere"><span className="font-medium">{failure.title}</span>: {failure.message}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      <section aria-label="Shënimet në kosh" aria-busy={loading || busy}>
        {loading || error || notes.length === 0 ? (
          <div className="p-4 md:p-6">
            <PageState loading={loading} error={error} onRetry={refresh} title="Koshi është bosh" description="Shënimet që hidhni në kosh shfaqen këtu." />
          </div>
        ) : (
          <fieldset disabled={busy} className="min-w-0">
            <legend className="sr-only">Zgjedhja dhe veprimet e shënimeve në kosh</legend>
            <div className={`space-y-3 border-b border-slate-200 px-4 py-3 md:px-6 ${confirmation === 'bulk' ? 'bg-red-50/50' : 'bg-slate-50'}`}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2">
                  <input ref={selectAllRef} type="checkbox" checked={allSelected} onChange={(event) => changeSelection(event.target.checked ? notes.map((note) => note.id) : [])} className="size-4 accent-brand-600" />
                  Zgjidh të gjitha
                </label>
                <p role="status">{selectedNotes.length} {selectedNotes.length === 1 ? 'shënim i zgjedhur' : 'shënime të zgjedhura'}</p>
                <button type="button" disabled={selectedNotes.length === 0} onClick={() => changeSelection([])} className="min-h-11 rounded-md px-2 text-slate-600 underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-50">Pastro zgjedhjen</button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={selectedNotes.length === 0} onClick={() => runAction('restore', selectedNotes, true)} className="min-h-11 rounded-md border border-slate-200 bg-white px-3 text-sm hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50">Rikthe të zgjedhurat</button>
                <button type="button" disabled={selectedNotes.length === 0} onClick={deleteSelected} className={`min-h-11 rounded-md px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50 ${confirmation === 'bulk' ? 'bg-red-600 font-medium text-white hover:bg-red-700' : 'text-red-600 hover:bg-red-50'}`}>
                  {confirmation === 'bulk' ? 'Konfirmo fshirjen' : 'Fshi përgjithmonë të zgjedhurat'}
                </button>
                {confirmation === 'bulk' && <button type="button" onClick={() => setConfirmation(null)} className="min-h-11 rounded-md border border-slate-200 bg-white px-3 text-sm hover:bg-slate-100">Anulo</button>}
              </div>
              {confirmation === 'bulk' && <p role="status" className="text-sm text-red-700">Do të fshihen përgjithmonë {selectedNotes.length} {selectedNotes.length === 1 ? 'shënim' : 'shënime'}. Ky veprim nuk mund të zhbëhet.</p>}
            </div>
            <ul className="divide-y divide-slate-100">
              {notes.map((note) => (
                <TrashRow
                  key={note.id}
                  note={note}
                  selected={selectedIds.includes(note.id)}
                  confirming={confirmation === note.id}
                  onSelect={(checked) => changeSelection(checked ? [...selectedIds, note.id] : selectedIds.filter((id) => id !== note.id))}
                  onRestore={() => runAction('restore', [note])}
                  onDelete={() => deleteNote(note)}
                  onCancel={() => setConfirmation(null)}
                />
              ))}
            </ul>
          </fieldset>
        )}
      </section>
    </>
  );
}

function TrashRow({ note, selected, confirming, onSelect, onRestore, onDelete, onCancel }) {
  return (
    <li className={`flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3 md:items-center md:px-6 ${confirming ? 'bg-red-50/50' : ''}`}>
      <label className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center">
        <input type="checkbox" checked={selected} onChange={(event) => onSelect(event.target.checked)} className="size-4 accent-brand-600" />
        <span className="sr-only">Zgjidh shënimin: {note.title}</span>
      </label>
      <div className="min-w-0 flex-1 basis-48">
        <h2 className="text-sm font-medium wrap-anywhere">{note.title}</h2>
        <p className="mt-1 text-xs text-slate-500"><time dateTime={note.meeting_at}>{formatDate(note.meeting_at)}</time> · {Math.ceil(note.duration_sec / 60)} min</p>
        <p className="mt-1 text-xs text-slate-500">Hedhur në kosh më <time dateTime={note.trashed_at}>{formatDate(note.trashed_at)} · {formatTime(note.trashed_at)}</time></p>
      </div>
      <div className="ml-auto flex flex-wrap gap-2">
        <button type="button" onClick={onRestore} aria-label={`Rikthe shënimin: ${note.title}`} className="min-h-11 rounded-md border border-slate-200 bg-white px-3 text-sm hover:bg-slate-50 disabled:cursor-wait disabled:opacity-50">Rikthe</button>
        <button type="button" onClick={onDelete} aria-describedby={confirming ? `delete-warning-${note.id}` : undefined} className={`min-h-11 rounded-md px-3 text-sm disabled:cursor-wait disabled:opacity-50 ${confirming ? 'bg-red-600 font-medium text-white hover:bg-red-700' : 'text-red-600 hover:bg-red-50'}`}>
          {confirming ? 'Konfirmo fshirjen' : 'Fshi përgjithmonë'}
        </button>
        {confirming && <button type="button" onClick={onCancel} className="min-h-11 rounded-md border border-slate-200 bg-white px-3 text-sm hover:bg-slate-50">Anulo</button>}
      </div>
      {confirming && <p id={`delete-warning-${note.id}`} role="status" className="w-full text-sm text-red-700">Ky veprim nuk mund të zhbëhet.</p>}
    </li>
  );
}
