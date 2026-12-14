import { Users } from 'lucide-react';
import { Link } from 'react-router-dom';

// Some browsers omit Albanian locale data and fall back to English for Intl dates.
const monthNames = [
  'janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor',
  'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor',
];

export default function NoteCard({ note, shared }) {
  const meetingDate = new Date(note.meeting_at);
  const formattedDate = `${meetingDate.getDate()} ${monthNames[meetingDate.getMonth()]} ${meetingDate.getFullYear()}`;

  return (
    <article className="h-full">
      <Link to={`/notes/${note.id}`} className="block h-full rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-brand-500 hover:shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="min-w-0 flex-1 basis-36 font-medium wrap-anywhere">{note.title}</h2>
          {!shared && note.shared_count > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              <Users aria-hidden="true" className="size-3" />
              E ndarë me {note.shared_count}
            </span>
          )}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          <time dateTime={note.meeting_at}>{formattedDate}</time>
          {' · '}{Math.ceil(note.duration_sec / 60)} min
        </p>
        {shared && <p className="mt-3 text-sm text-slate-600 wrap-anywhere">Ndarë nga <span className="font-medium">{note.owner_name}</span></p>}
      </Link>
    </article>
  );
}
