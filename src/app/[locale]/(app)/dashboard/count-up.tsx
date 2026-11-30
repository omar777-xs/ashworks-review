/** A whole number (or a percentage) that counts up from 0 during the entrance; CSS only. */
export function CountUp({ value }: { value: string }) {
  const m = /^(\d+)(%?)$/.exec(value);
  if (!m) return <>{value}</>;
  return (
    <>
      <span className="sr-only">{value}</span>
      {/* The digits are the ::before counter (globals.css), so they can animate without JavaScript. */}
      <span
        aria-hidden
        className="count-up"
        style={{ "--to": Number(m[1]) } as React.CSSProperties}
      >
        {m[2]}
      </span>
    </>
  );
}
