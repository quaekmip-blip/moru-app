"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-extrabold">Something went wrong</h1>
      <p className="text-sm text-[#5F6961]">Your saved trips are still here.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="min-h-11 rounded-2xl bg-[#176B45] px-6 py-3 text-sm font-extrabold text-white"
      >
        Try again
      </button>
    </main>
  );
}
