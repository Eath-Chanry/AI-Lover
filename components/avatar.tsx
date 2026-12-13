import { initials } from "@/lib/settings";

const SIZES = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg" } as const;

/** Round avatar with the person's initials, like the design. Colour is picked from the name. */
export function Avatar({
  name,
  size = "md",
  online = false,
  className = "",
}: {
  name: string;
  size?: keyof typeof SIZES;
  online?: boolean;
  className?: string;
}) {
  const palette = ["bg-accent-soft text-accent-soft-foreground", "bg-success-soft text-success-soft-foreground", "bg-warning-soft text-warning-soft-foreground", "bg-default text-foreground"];
  const hash = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (
    <span className={`relative inline-grid shrink-0 place-items-center rounded-full font-semibold ${SIZES[size]} ${palette[hash % palette.length]} ${className}`} aria-hidden>
      {initials(name)}
      {online && <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-success ring-2 ring-surface" />}
    </span>
  );
}
