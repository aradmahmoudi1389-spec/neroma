import "./studio-shell.css";
import "./studio-extra.css";
import StudioNav from "@/components/studio/StudioNav";

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="studio-shell">
      <StudioNav />
      <div className="studio-content">{children}</div>
    </div>
  );
}
