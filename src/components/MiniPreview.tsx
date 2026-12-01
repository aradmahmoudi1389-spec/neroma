import type { TemplateVariant } from "@/lib/templates";

export default function MiniPreview({ variant }: { variant: TemplateVariant }) {
  return (
    <div className={`mini mini-${variant}`} aria-hidden="true">
      <div className="m-nav">
        <span className="m-dot" />
        <span className="m-bar w30" />
      </div>
      <span className="m-bar w70" />
      <span className="m-bar w50" />
      <div className="m-row">
        <span className="m-block" />
        <span className="m-block" />
        <span className="m-block" />
      </div>
      <span className="m-btn" />
    </div>
  );
}
