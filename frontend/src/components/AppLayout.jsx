import { FileText, RefreshCw, Trash2, Users } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useUser } from '../context/UserContext.jsx';
import { useNotes } from '../context/NotesContext.jsx';

const sections = [
  { kind: 'own', to: '/notes', label: 'Shënimet e mia', Icon: FileText },
  { kind: 'shared', to: '/notes/shared', label: 'Të ndara me mua', Icon: Users },
  { kind: 'trash', to: '/trash', label: 'Koshi', Icon: Trash2 },
];

export default function AppLayout() {
  const { users, selectedUser, selectUser } = useUser();
  const lists = useNotes();
  const loading = sections.some(({ kind }) => lists[kind].loading);

  return (
    <div className="min-h-dvh bg-white md:flex">
      <a href="#main-content" className="sr-only z-10 rounded-md bg-white p-3 text-brand-700 focus:not-sr-only focus:absolute">
        Kalo te përmbajtja
      </a>
      <aside className="border-b border-slate-200 bg-slate-50 md:sticky md:top-0 md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col md:border-r md:border-b-0">
        <div className="px-5 pt-5 pb-4 text-base font-semibold">Shënime Takimesh</div>
        <nav aria-label="Navigimi kryesor" className="space-y-0.5 px-3 text-sm">
          {sections.map(({ kind, to, label, Icon }) => {
            const list = lists[kind];
            const count = list.loading ? '…' : list.error ? '—' : list.notes.length;
            return (
              <NavLink
                key={kind}
                to={to}
                end={kind === 'own'}
                className={({ isActive }) => `flex min-h-11 items-center gap-2 rounded-md px-2.5 py-2 ${isActive ? 'bg-brand-50 font-medium text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                <span className="flex-1">{label}</span>
                <span className="text-xs tabular-nums" aria-label={list.loading ? 'Duke ngarkuar numrin' : list.error ? 'Numri nuk mund të ngarkohet' : `${count} shënime`}>
                  {count}
                </span>
              </NavLink>
            );
          })}
        </nav>
        <div className="p-3 md:mt-auto">
          <button type="button" onClick={lists.refreshLists} disabled={loading} className="mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-600 hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60">
            <RefreshCw aria-hidden="true" className={`size-4 ${loading ? 'motion-safe:animate-spin' : ''}`} />
            Rifresko listat
          </button>
          <div className="border-t border-slate-200 pt-3">
            <label htmlFor="user-picker" className="mb-1 block text-xs text-slate-500">Përdoruesi</label>
            <select id="user-picker" value={selectedUser.id} onChange={(event) => selectUser(event.target.value)} className="min-h-11 w-full rounded-md border border-slate-200 bg-white px-2 text-sm">
              {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
            </select>
          </div>
        </div>
      </aside>
      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 outline-none">
        <Outlet />
      </main>
    </div>
  );
}
