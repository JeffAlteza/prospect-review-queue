import Link from "next/link";

/** Navy top bar in the Deacon James style. */
export function Masthead({ trail }: { trail?: React.ReactNode }) {
  return (
    <header className="on-navy relative z-10 border-b border-line-dark bg-navy text-cream">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <div className="flex items-baseline gap-3">
          <Link href="/" className="serif text-[22px] leading-none tracking-tight">
            Deacon James
          </Link>
          <span className="eyebrow hidden sm:inline">Prospect review queue</span>
          {trail}
        </div>
        <span className="eyebrow flex items-center gap-2">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-moss-light" aria-hidden />
          Local · nothing is sent
        </span>
      </div>
    </header>
  );
}
