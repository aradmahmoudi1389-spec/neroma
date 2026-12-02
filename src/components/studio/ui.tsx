import type { ReactNode, SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

function Ic({ children, ...rest }: P & { children: ReactNode }) {
  return (
    <svg
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IcTerminal = (p: P) => (<Ic {...p}><path d="M4 17l6-6-6-6" /><path d="M12 19h8" /></Ic>);
export const IcInspect = (p: P) => (<Ic {...p}><path d="M4 4l7 17 2.5-7.5L21 11z" /></Ic>);
export const IcFolder = (p: P) => (<Ic {...p}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></Ic>);
export const IcGithub = (p: P) => (<Ic {...p}><path d="M9 19c-4 1.5-4-2-6-2.5M15 21v-3.5a3 3 0 0 0-1-2.3c3-.4 6-1.5 6-6.5a5 5 0 0 0-1.4-3.5 4.7 4.7 0 0 0-.1-3.5s-1.1-.3-3.5 1.3a12 12 0 0 0-6 0C6.6 2.2 5.5 2.5 5.5 2.5a4.7 4.7 0 0 0-.1 3.5A5 5 0 0 0 4 9.5c0 5 3 6.1 6 6.5a3 3 0 0 0-1 2.3V21" /></Ic>);
export const IcTasks = (p: P) => (<Ic {...p}><path d="M4 6h10M4 12h10M4 18h6" /><path d="M17 15l2 2 3-3" /></Ic>);
export const IcSun = (p: P) => (<Ic {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Ic>);
export const IcMoon = (p: P) => (<Ic {...p}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></Ic>);
export const IcClip = (p: P) => (<Ic {...p}><path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7" /></Ic>);
export const IcGear = (p: P) => (<Ic {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></Ic>);
export const IcWallet = (p: P) => (<Ic {...p}><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M16 12.5h2" /><path d="M3 9h15" /></Ic>);
export const IcChat = (p: P) => (<Ic {...p}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></Ic>);
export const IcGrid = (p: P) => (<Ic {...p}><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></Ic>);
export const IcPlug = (p: P) => (<Ic {...p}><path d="M9 2v6M15 2v6M7 8h10v4a5 5 0 0 1-10 0z" /><path d="M12 17v5" /></Ic>);
export const IcReceipt = (p: P) => (<Ic {...p}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></Ic>);
export const IcUser = (p: P) => (<Ic {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Ic>);
export const IcMenu = (p: P) => (<Ic {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Ic>);
export const IcLayers = (p: P) => (<Ic {...p}><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /></Ic>);
export const IcTrash = (p: P) => (<Ic {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Ic>);
export const IcLogout = (p: P) => (<Ic {...p}><path d="M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M10 17l-5-5 5-5M5 12h11" /></Ic>);
export const IcPlus = (p: P) => (<Ic {...p}><path d="M12 5v14M5 12h14" /></Ic>);
export const IcTicket = (p: P) => (<Ic {...p}><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" /><path d="M14 6v12" /></Ic>);

/** Round icon-only button with a Persian tooltip on hover and keyboard focus. */
export function IconBtn({
  label,
  onClick,
  active,
  badge,
  children,
}: {
  label: string;
  onClick?: () => void;
  active?: boolean;
  badge?: boolean;
  children: ReactNode;
}) {
  return (
    <button type="button" className={`ib ${active ? "on" : ""}`} onClick={onClick} aria-label={label} aria-pressed={active}>
      {children}
      {badge && <span className="ib-dot" aria-hidden="true" />}
      <span className="tip" role="tooltip">{label}</span>
    </button>
  );
}
