import type { ReactNode } from "react";

export function SiteHeader({ children }: { children?: ReactNode }) {
  return <header className="site-container site-header">
    <a className="site-brand" href="/" aria-label="Mantra To-do home">
      <img src="/assets/mantra.svg" width={34} height={29} alt="" />
      Mantra
    </a>
    {children && <nav className="site-account" aria-label="Account">{children}</nav>}
  </header>;
}
