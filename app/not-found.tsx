import Link from 'next/link';
import { Wordmark } from '@/components/Wordmark';

export default function NotFound() {
  return (
    <main className="page">
      <div className="page__head">
        <Wordmark />
        <h1 className="page__title" style={{ marginTop: 18 }}>
          There is no paper here.
        </h1>
        <p className="page__sub">The link may be old, or the paper may have been deleted.</p>
      </div>
      <Link className="btn btn--primary" href="/papers">
        Choose a paper
      </Link>
    </main>
  );
}
