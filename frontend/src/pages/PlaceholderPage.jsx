import { Link } from 'react-router-dom';

export default function PlaceholderPage({ kind }) {
  const title = kind === 'trash' ? 'Koshi' : kind === 'note' ? 'Shënimi' : 'Faqja nuk u gjet';
  const description = kind === 'trash'
    ? 'Pamja e koshit do të jetë e disponueshme në një fazë të ardhshme.'
    : kind === 'note'
      ? 'Pamja e shënimit do të jetë e disponueshme në një fazë të ardhshme.'
      : 'Adresa e kërkuar nuk ekziston.';

  return (
    <>
      <header className="border-b border-slate-200 px-4 py-4 md:px-6">
        <h1 className="text-lg font-semibold">{title}</h1>
      </header>
      <div className="p-4 md:p-6">
        <p className="text-sm text-slate-500">{description}</p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm text-brand-700">
          <Link to="/notes" className="underline underline-offset-4">Shënimet e mia</Link>
          <Link to="/notes/shared" className="underline underline-offset-4">Të ndara me mua</Link>
        </div>
      </div>
    </>
  );
}
