import ReactMarkdown from 'react-markdown';
import { Link } from 'react-router-dom';

function MarkdownLink({ href, title, children }) {
  // react-markdown's default URL transform runs before this component receives href.
  if (/^\/(notes|trash)(\/|$|[?#])/.test(href ?? '')) {
    return <Link to={href} title={title}>{children}</Link>;
  }
  return <a href={href} title={title}>{children}</a>;
}

const components = { a: MarkdownLink };

export default function MarkdownContent({ body }) {
  if (!body.trim()) return <p className="text-sm text-slate-500">Shënimi nuk ka përmbajtje.</p>;

  return (
    <div className="markdown-content min-w-0 text-sm text-slate-700 wrap-anywhere">
      <ReactMarkdown skipHtml components={components}>{body}</ReactMarkdown>
    </div>
  );
}
