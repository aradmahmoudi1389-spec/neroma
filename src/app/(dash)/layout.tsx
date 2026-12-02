import "../studio/studio-shell.css";
import "../studio/studio-extra.css";
import "./dashboard.css";
import DashNav from "@/components/dashboard/DashNav";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="studio-shell">
      <DashNav />
      <div className="studio-content">{children}</div>
    </div>
  );
}
