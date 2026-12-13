import Link from "next/link";
import { Brain } from "lucide-react";

export function Logo({ short = false }: { short?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-foreground">
      <span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-foreground">
        <Brain className="size-5" aria-hidden />
      </span>
      <span className="text-lg font-bold tracking-tight">{short ? "AppMind" : "AppMind Academy"}</span>
    </Link>
  );
}
