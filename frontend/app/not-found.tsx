import Link from 'next/link';

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="eyebrow">404</p>
      <h1 className="text-xl font-semibold text-ink">Page not found</h1>
      <p className="text-sm text-muted">The page you requested does not exist.</p>
      <Link href="/" className="btn btn-primary mt-2">Go to the overview</Link>
    </main>
  );
}
