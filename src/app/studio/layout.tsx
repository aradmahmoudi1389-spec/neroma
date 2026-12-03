import "./studio-shell.css";
import "./studio-extra.css";
import StudioNav from "@/components/studio/StudioNav";
import RequireSession from "@/components/auth/RequireSession";

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireSession>
      <div className="studio-shell">
        <StudioNav />
        <div className="studio-content">{children}</div>
      </div>
    </RequireSession>
  );
}
