import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getNote, moveNoteToTrash, updateNote } from '../api/client.js';
import ConfirmationDialog from '../components/ConfirmationDialog.jsx';
import MarkdownContent from '../components/MarkdownContent.jsx';
import PageState from '../components/PageState.jsx';
import { useNotes } from '../context/NotesContext.jsx';
import { useUser } from '../context/UserContext.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.js';
import { formatDate, formatTime } from '../utils/date.js';

function validateDraft({ title, body }) {
  const errors = {};
  const trimmedTitle = title.trim();
  if (!trimmedTitle) errors.title = ['Titulli nuk mund të jetë bosh.'];
  else if (trimmedTitle.length > 200) errors.title = ['Titulli nuk mund të ketë më shumë se 200 karaktere.'];
  else if (trimmedTitle.includes('\u0000')) errors.title = ['Titulli përmban karaktere të pavlefshme.'];
  if (body.length > 50000) errors.body = ['Përmbajtja nuk mund të ketë më shumë se 50,000 karaktere.'];
  else if (body.includes('\u0000')) errors.body = ['Përmbajtja përmban karaktere të pavlefshme.'];
  return errors;
}

export default function NotePage() {
  const { id } = useParams();
  const { selectedUser } = useUser();

  // Changing the note or user removes old content before starting the next request.
  return <NoteDetails key={`${selectedUser.id}:${id}`} noteId={id} userId={selectedUser.id} />;
}

function NoteDetails({ noteId, userId }) {
  const navigate = useNavigate();
  const { refreshLists } = useNotes();
  const [note, setNote] = useState(null);
  const [draft, setDraft] = useState({ title: '', body: '' });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [loadVersion, setLoadVersion] = useState(0);
  const [tab, setTab] = useState('write');
  const [action, setAction] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [fieldToFocus, setFieldToFocus] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [confirmTrash, setConfirmTrash] = useState(false);
  const mutationController = useRef(null);
  const titleRef = useRef(null);
  const bodyRef = useRef(null);
  const isDirty = Boolean(note?.isOwner && (draft.title !== note.title || draft.body !== note.body));
  const protection = useUnsavedChanges(isDirty);
  const busy = action !== null;
  const backPath = note?.isOwner === false ? '/notes/shared' : '/notes';
  const backLabel = note?.isOwner === false ? 'Të ndara me mua' : 'Shënimet e mia';

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);

    getNote(noteId, userId, controller.signal)
      .then((loadedNote) => {
        if (controller.signal.aborted) return;
        setNote(loadedNote);
        setDraft({ title: loadedNote.title, body: loadedNote.body });
        setLoading(false);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setLoadError(error);
        setLoading(false);
      });

    return () => {
      controller.abort();
      mutationController.current?.abort();
    };
  }, [noteId, userId, loadVersion]);

  useEffect(() => {
    if (fieldToFocus === 'title') titleRef.current?.focus();
    else if (fieldToFocus === 'body') bodyRef.current?.focus();
    if (fieldToFocus) setFieldToFocus(null);
  }, [fieldToFocus]);

  function reportFieldErrors(errors) {
    setFieldErrors(errors);
    if (errors.body?.length) setTab('write');
    setFieldToFocus(errors.title?.length ? 'title' : errors.body?.length ? 'body' : null);
  }

  function editField(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setMutationError(null);
    setSuccessMessage('');
  }

  async function saveNote(event) {
    event.preventDefault();
    if (!note?.isOwner || mutationController.current || !isDirty) return;
    const errors = validateDraft(draft);
    reportFieldErrors(errors);
    setMutationError(null);
    setSuccessMessage('');
    if (Object.keys(errors).length > 0) {
      return;
    }

    const controller = new AbortController();
    mutationController.current = controller;
    setAction('saving');
    try {
      const savedNote = await updateNote(noteId, userId, {
        title: draft.title.trim(), body: draft.body,
      }, controller.signal);
      if (controller.signal.aborted) return;
      // Only the successful server response becomes the saved-state baseline.
      setNote(savedNote);
      setDraft({ title: savedNote.title, body: savedNote.body });
      setSuccessMessage('Shënimi u ruajt me sukses.');
      refreshLists();
    } catch (error) {
      if (controller.signal.aborted) return;
      setMutationError(error);
      reportFieldErrors(error.errors ?? {});
    } finally {
      if (!controller.signal.aborted) {
        mutationController.current = null;
        setAction(null);
      }
    }
  }

  async function trashNote() {
    setConfirmTrash(false);
    if (!note?.isOwner || mutationController.current) return;
    const controller = new AbortController();
    mutationController.current = controller;
    setAction('trashing');
    setMutationError(null);
    setSuccessMessage('');
    try {
      const result = await moveNoteToTrash(noteId, userId, controller.signal);
      if (controller.signal.aborted) return;
      refreshLists();
      // Confirmed trashing intentionally discards the draft; a failed request does not.
      protection.allowLeave();
      navigate('/notes', { replace: true, state: { message: result.message, userId } });
    } catch (error) {
      if (!controller.signal.aborted) setMutationError(error);
    } finally {
      if (!controller.signal.aborted) {
        mutationController.current = null;
        setAction(null);
      }
    }
  }

  const confirmation = protection.confirmation ?? (confirmTrash ? {
    title: 'Ta hidhni shënimin në kosh?',
    description: isDirty
      ? 'Ndryshimet e paruajtura do të humbasin. Shënimi do të fshihet nga listat aktive edhe për personat me të cilët është ndarë.'
      : 'Shënimi do të fshihet nga listat aktive edhe për personat me të cilët është ndarë.',
    confirmLabel: 'Hidhe në kosh',
    cancelLabel: 'Anulo',
    onConfirm: trashNote,
    onCancel: () => setConfirmTrash(false),
  } : null);

  return (
    <>
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-3 md:px-6">
        <Link to={backPath} className="mr-auto inline-flex min-h-11 items-center gap-2 text-sm text-slate-500 hover:text-slate-800">
          <ArrowLeft aria-hidden="true" className="size-4" />{backLabel}
        </Link>
        {note?.isOwner && (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => setConfirmTrash(true)} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-red-600 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60">
              <Trash2 aria-hidden="true" className="size-4" />{action === 'trashing' ? 'Duke hedhur në kosh…' : 'Hidhe në kosh'}
            </button>
            <button type="submit" form="note-form" disabled={busy || !isDirty} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60">
              <Save aria-hidden="true" className="size-4" />{action === 'saving' ? 'Duke ruajtur…' : 'Ruaj'}
            </button>
          </div>
        )}
      </header>
      <div className="space-y-4 p-4 md:p-6">
        {loading || loadError ? (
          <>
            <h1 className="sr-only">Shënimi</h1>
            <PageState loading={loading} error={loadError} onRetry={() => setLoadVersion((current) => current + 1)} />
          </>
        ) : note && (
          <>
            {!note.isOwner && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 wrap-anywhere">
                Ndarë nga <span className="font-medium">{note.owner_name}</span> · Vetëm për lexim
              </p>
            )}
            {mutationError && <PageState error={mutationError} />}
            {successMessage && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{successMessage}</p>}
            {note.isOwner ? (
              <form id="note-form" noValidate onSubmit={saveNote}>
                <h1 className="sr-only">Redakto shënimin</h1>
                <fieldset disabled={busy} className="min-w-0 space-y-3">
                  <div>
                    <label htmlFor="note-title" className="sr-only">Titulli</label>
                    <input ref={titleRef} id="note-title" name="title" value={draft.title} onChange={(event) => editField('title', event.target.value)} aria-invalid={Boolean(fieldErrors.title?.length)} aria-describedby={fieldErrors.title?.length ? 'title-errors' : undefined} className="min-h-11 w-full rounded-lg border border-slate-200 px-3 py-2 text-lg font-semibold disabled:bg-slate-50" />
                    {fieldErrors.title?.length > 0 && <p id="title-errors" className="mt-1 text-sm text-red-600">{fieldErrors.title.join(' ')}</p>}
                  </div>
                  <NoteMetadata note={note} />
                  <p role="status" className="text-xs text-slate-500">{isDirty ? 'Keni ndryshime të paruajtura.' : 'Të gjitha ndryshimet janë ruajtur.'}</p>
                  <div role="tablist" aria-label="Pamja e përmbajtjes" className="flex border-b border-slate-200 text-sm">
                    {['write', 'preview'].map((value) => (
                      <button
                        key={value}
                        id={`${value}-tab`}
                        type="button"
                        role="tab"
                        aria-selected={tab === value}
                        aria-controls="note-panel"
                        tabIndex={tab === value ? 0 : -1}
                        onClick={() => setTab(value)}
                        onKeyDown={(event) => {
                          if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
                            event.preventDefault();
                            const next = event.key === 'Home' ? 'write' : event.key === 'End' ? 'preview' : tab === 'write' ? 'preview' : 'write';
                            setTab(next);
                            document.getElementById(`${next}-tab`)?.focus();
                          }
                        }}
                        className={`min-h-11 border-b-2 px-3 ${tab === value ? 'border-brand-600 font-medium text-brand-700' : 'border-transparent text-slate-500'}`}
                      >
                        {value === 'write' ? 'Shkruaj' : 'Parapamje'}
                      </button>
                    ))}
                  </div>
                  <div id="note-panel" role="tabpanel" aria-labelledby={`${tab}-tab`} tabIndex={tab === 'preview' ? 0 : undefined}>
                    {tab === 'write' ? (
                      <>
                        <label htmlFor="note-body" className="sr-only">Përmbajtja</label>
                        <textarea ref={bodyRef} id="note-body" name="body" value={draft.body} onChange={(event) => editField('body', event.target.value)} aria-invalid={Boolean(fieldErrors.body?.length)} aria-describedby={fieldErrors.body?.length ? 'body-errors' : undefined} className="min-h-72 w-full resize-y rounded-lg border border-slate-200 p-3 font-mono text-sm disabled:bg-slate-50" />
                      </>
                    ) : <MarkdownContent body={draft.body} />}
                  </div>
                  {fieldErrors.body?.length > 0 && <p id="body-errors" className="text-sm text-red-600">{fieldErrors.body.join(' ')}</p>}
                </fieldset>
              </form>
            ) : (
              <article className="min-w-0 space-y-3">
                <h1 className="text-lg font-semibold wrap-anywhere">{note.title}</h1>
                <NoteMetadata note={note} />
                <MarkdownContent body={note.body} />
              </article>
            )}
          </>
        )}
      </div>
      <ConfirmationDialog confirmation={confirmation ? {
        ...confirmation,
        onCancel: () => { setConfirmTrash(false); confirmation.onCancel(); },
      } : null} />
    </>
  );
}

function NoteMetadata({ note }) {
  return (
    <p className="text-xs leading-5 text-slate-500">
      <time dateTime={note.meeting_at}>{formatDate(note.meeting_at)} · {formatTime(note.meeting_at)}</time>
      {' · '}{Math.ceil(note.duration_sec / 60)} min
      {note.isOwner && <> · Ndryshuar më <time dateTime={note.updated_at}>{formatDate(note.updated_at)} · {formatTime(note.updated_at)}</time></>}
    </p>
  );
}
