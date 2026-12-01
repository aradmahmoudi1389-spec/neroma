import type { TemplateVariant } from "@/lib/templates";

/** A miniature, realistic site preview: nav, hero, product cards and a small chart. */
export default function MiniPreview({ variant }: { variant: TemplateVariant }) {
  return (
    <div className={`mini mini-${variant}`} aria-hidden="true">
      <div className="m-top">
        <span className="m-logo" />
        <span className="m-links">
          <i />
          <i />
          <i />
        </span>
        <span className="m-cta" />
      </div>

      <div className="m-hero">
        <span className="m-h1" />
        <span className="m-sub" />
        <span className="m-btn-lg" />
      </div>

      <div className="m-cards">
        <div className="m-prod">
          <span className="m-img" />
          <span className="m-line" />
          <span className="m-price">۱۲۰</span>
        </div>
        <div className="m-prod">
          <span className="m-img" />
          <span className="m-line w50" />
          <span className="m-price">۸۵</span>
        </div>
        <div className="m-prod">
          <svg className="m-chart" viewBox="0 0 60 26" preserveAspectRatio="none">
            <polyline points="0,20 12,13 24,16 36,7 48,10 60,3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <span className="m-line w50" />
        </div>
      </div>
    </div>
  );
}
