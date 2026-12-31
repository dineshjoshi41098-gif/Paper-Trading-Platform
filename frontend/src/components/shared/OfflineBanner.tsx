import React, { useEffect, useState } from "react";
import { WifiSlash } from "@phosphor-icons/react";

import { BRAND } from "@/shared/constants/brand";
import { INFO_MESSAGES } from "@/shared/constants/messages";

export function OfflineBanner(): React.ReactElement | null {
  const [offline, setOffline] = useState<boolean>(
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOffline = (): void => setOffline(true);
    const onOnline = (): void => setOffline(false);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="w-full bg-amber-soft border-b border-amber/30 px-6 py-2 flex items-center justify-center gap-2 text-xs text-amber font-medium">
      <WifiSlash size={15} color={BRAND.amber} />
      <span>{INFO_MESSAGES.offlineBanner}</span>
    </div>
  );
}

