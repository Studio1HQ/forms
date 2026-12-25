import Link from "next/link";
import { JOIN } from "@/lib/access";
import { getUser } from "@/lib/auth";
import { LogoutButton } from "./logout-button";
import { Wordmark } from "./wordmark";

export async function Header() {
  const user = await getUser();
  return (
    <header className="flex h-16 items-center justify-between gap-3 px-4 sm:px-8">
      <Link href={user ? "/dashboard" : "/"}>
        <Wordmark className="text-[#f4f1ea]" />
      </Link>
      <nav className="flex items-center gap-1.5 max-[27rem]:[&_.pill]:px-3 max-[27rem]:[&_.pill]:text-[0.8125rem] max-[22rem]:[&_.pill]:px-2 max-[22rem]:[&_.pill]:text-xs [&_.pill]:whitespace-nowrap sm:gap-2">
        {user ? (
          <>
            <span className="mr-2 hidden text-sm text-dim sm:block">{user.email}</span>
            <Link href="/mcp" className="pill">
              Try MCP
            </Link>
            <LogoutButton />
          </>
        ) : (
          <>
            <Link href="/login" prefetch className="pill">
              Log in
            </Link>
            <Link href={JOIN.path} prefetch className="pill pill-solid">
              {JOIN.label}
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
