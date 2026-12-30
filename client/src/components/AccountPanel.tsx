import type { ReactNode } from "react";
import { Garden, GardenHeader } from "./Garden";

export function AccountPanel({ children }: { children: ReactNode }) {
  return (
    <div className="garden-page">
      <GardenHeader />
      <main id="main" tabIndex={-1} className="activity">
        <Garden />
        <div className="paper account-panel">{children}</div>
      </main>
    </div>
  );
}
