"use client";

import { useRouter } from "next/navigation";
import { authClient, settle } from "@/lib/auth-client";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="pill"
      onClick={async () => {
        await settle(authClient.signOut());
        router.push("/");
        router.refresh();
      }}
    >
      Log out
    </button>
  );
}
