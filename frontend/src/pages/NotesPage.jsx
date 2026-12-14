import { useState } from 'react';
import { Search } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useNotes } from '../context/NotesContext.jsx';
import { useUser } from '../context/UserContext.jsx';
import NoteCard from '../components/NoteCard.jsx';
import PageState from '../components/PageState.jsx';

export default function NotesPage({ kind }) {
  const location = useLocation();
  const { selectedUser } = useUser();
  const lists = useNotes();
  const { notes, loading, error, refresh } = lists[kind];
  const [search, setSearch] = useState('');
  const shared = kind === 'shared';
  const title = shared ? 'Të ndara me mua' : 'Shënimet e mia';
  const query = search.trim().toLocaleLowerCase('sq-AL');
  const visibleNotes = notes.filter((note) => note.title.toLocaleLowerCase('sq-AL').includes(query));

  return (
    <>
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-4 md:px-6">
        <h1 className="mr-auto text-lg font-semibold">{title}</h1>
        <div role="search" className="relative w-full sm:w-64">
          <label htmlFor="notes-search" className="sr-only">Kërko sipas titullit</label>
          <Search aria-hidden="true" className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400" />
          <input id="notes-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Kërko sipas titullit…" className="min-h-10 w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm placeholder:text-slate-400" />
        </div>
      </header>
      <section aria-label={title} aria-busy={loading} className="p-4 md:p-6">
        {location.state?.userId === selectedUser.id && location.state.message && (
          <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{location.state.message}</p>
        )}
        {loading || error ? (
          <PageState loading={loading} error={error} onRetry={refresh} />
        ) : visibleNotes.length === 0 ? (
          <PageState
            title={query ? 'Nuk u gjet asnjë shënim' : shared ? 'Nuk ka shënime të ndara me ju' : 'Nuk keni shënime'}
            description={query ? 'Provoni të kërkoni me një titull tjetër.' : shared ? 'Shënimet që të tjerët ndajnë me ju do të shfaqen këtu.' : 'Shënimet nga takimet tuaja do të shfaqen këtu.'}
          />
        ) : (
          <>
            <p role="status" className="sr-only">{visibleNotes.length} shënime të shfaqura</p>
            <div className="grid auto-rows-min gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleNotes.map((note) => <NoteCard key={note.id} note={note} shared={shared} />)}
            </div>
          </>
        )}
      </section>
    </>
  );
}
