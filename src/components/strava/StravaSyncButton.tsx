"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function StravaSyncButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSync = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/strava/sync", { method: "POST" });
      if (res.status === 401) {
        window.location.href = "/api/strava/authorize";
        return;
      }
      if (!res.ok) throw new Error("Sync failed");
      const data = await res.json();
      if (data.synced) {
        router.refresh();
      }
    } catch {
      window.location.href = "/api/strava/authorize";
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleSync}
      disabled={loading}
      className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-50"
    >
      {loading ? (
        <>
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          Sincronizando...
        </>
      ) : (
        <>
          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M18.394 6.2l-1.766 1.2c-.063-.155-.123-.31-.182-.466a8.027 8.027 0 00-2.858-3.57A7.962 7.962 0 0012 .828c-2.169 0-4.035.96-5.363 2.504-.07.078-.137.158-.204.24L4.5 7.6l5.024 1.465-.956 7.273-4.772 2.024 1.472 5.023 5.677-3.06c.14.01.282.02.425.02 4.336 0 7.972-3.538 8.003-7.864A8.007 8.007 0 0018.394 6.2zM14.61 12.39l-2.76 2.76-3.68-1.06.97-7.35 5.47 1.56c.02.04.04.08.06.13l-.06 3.96z" />
          </svg>
          Sincronizar con Strava
        </>
      )}
    </button>
  );
}
