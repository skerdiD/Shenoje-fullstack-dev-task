import { AlertCircle, FileText } from 'lucide-react';

export default function PageState({ loading, error, onRetry, title, description }) {
  if (loading) {
    return (
      <div role="status" className="rounded-lg border border-slate-200 bg-white p-6">
        <p className="text-sm text-slate-500">Duke ngarkuar…</p>
        <div aria-hidden="true" className="mt-4 space-y-3 motion-safe:animate-pulse">
          <div className="h-4 w-2/3 rounded bg-slate-200" />
          <div className="h-4 w-1/2 rounded bg-slate-200" />
          <div className="h-4 w-3/4 rounded bg-slate-200" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-5">
        <div className="flex items-start gap-2 text-sm text-red-700">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <p className="wrap-anywhere">{error.message}</p>
        </div>
        {onRetry && (
          <button type="button" onClick={onRetry} className="mt-4 min-h-10 rounded-md border border-red-200 bg-white px-3 text-sm font-medium text-red-700 hover:bg-red-100">
            Provo përsëri
          </button>
        )}
      </div>
    );
  }

  return (
    <div role="status" className="rounded-lg border border-slate-200 bg-white px-5 py-12 text-center">
      <FileText aria-hidden="true" className="mx-auto mb-3 size-7 text-slate-400" />
      <p className="font-medium">{title}</p>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
    </div>
  );
}
