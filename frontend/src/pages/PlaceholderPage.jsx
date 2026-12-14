import { Link } from 'react-router-dom';

export default function PlaceholderPage() {
  return (
    <>
      <header className="border-b border-slate-200 px-4 py-4 md:px-6">
        <h1 className="text-lg font-semibold">Faqja nuk u gjet</h1>
      </header>
      <div className="p-4 md:p-6">
        <p className="text-sm text-slate-500">Adresa e kërkuar nuk ekziston.</p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm text-brand-700">
          <Link to="/notes" className="underline underline-offset-4">Shënimet e mia</Link>
          <Link to="/notes/shared" className="underline underline-offset-4">Të ndara me mua</Link>
        </div>
      </div>
    </>
  );
}
