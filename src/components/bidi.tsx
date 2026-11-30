import { Fragment, type ReactNode } from "react";

/**
 * Parts joined by " · ", each isolated with <bdi>: a Latin name such as "Cairo Coffee Co." keeps
 * its full stop at its end inside Arabic text. Empty parts are left out.
 */
export function Joined({ parts }: { parts: ReactNode[] }) {
  // Same rule as .filter(Boolean) for text and numbers (0 and "" are left out); elements are kept.
  const shown = parts.filter((p) =>
    typeof p === "object" ? p !== null : Boolean(p),
  );
  return (
    <>
      {shown.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && " · "}
          <bdi>{p}</bdi>
        </Fragment>
      ))}
    </>
  );
}
