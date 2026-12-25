import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-24">
      <h1 className="display text-5xl">This page doesn&apos;t exist</h1>
      <p className="mt-6">Check the link, or ask the person who sent it to you.</p>
      <Link href="/" className="pill mt-8">
        Go to One Forms
      </Link>
    </main>
  );
}
