import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.25em] text-silver">
        404
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
        Sayfa Bulunamadı / Page Not Found
      </h1>
      <Link
        href="/tr"
        className="mt-6 inline-flex items-center rounded-md bg-racing px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-racing-hover"
      >
        Ana Sayfaya Dön / Back Home
      </Link>
    </div>
  );
}
