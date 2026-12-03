import "../studio/studio-shell.css";
import "../studio/studio-extra.css";
import "./dashboard.css";
import DashNav from "@/components/dashboard/DashNav";
import RequireSession from "@/components/auth/RequireSession";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireSession>
      <div className="studio-shell">
        <DashNav />
        <div className="studio-content">{children}</div>
      </div>
    </RequireSession>
  );
}
