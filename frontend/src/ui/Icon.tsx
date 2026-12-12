const icons = {
  board: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M8 9v6m4-6v3m4-3v5" /></>,
  reset: <path d="M3.5 10a8.6 8.6 0 1 1 1.3 7M3.5 4v6H10" />,
  plus: <path d="M5 12h14M12 5v14" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  dots: <path d="M5 12h.1m6.9 0h.1m6.9 0h.1" strokeWidth="3" />,
  grip: <path d="M9 5h.1M15 5h.1M9 12h.1m5.9 0h.1M9 19h.1m5.9 0h.1" strokeWidth="3.3" />,
  "not-started": <circle cx="12" cy="12" r="9" strokeDasharray="3.07 3.21" />,
  "in-progress": <><circle cx="12" cy="12" r="9" /><path d="M12 6a6 6 0 0 1 0 12Z" stroke="none" fill="currentColor" /></>,
  completed: <><circle cx="12" cy="12" r="10.5" stroke="none" fill="currentColor" /><path d="m7.5 12 3 3 6-6" stroke="white" strokeWidth="2.4" /></>,
  pointer: <path d="m4 3 16.5 7.3-7.4 2.9L10 21z" />,
  sort: <path d="M4 5h11M4 11h7M4 17h4m9-7v10m-4-4 4 4 4-4" />,
  eye: <><path d="M2 12c5-9 15-9 20 0-5 9-15 9-20 0Z" /><circle cx="12" cy="12" r="3" /></>,
  hidden: <path d="m3 3 18 18M6 7Q3 9 2 12q5.5 9 14 6M10 5.5Q17 4 22 12l-2.5 3.5M9 9a4 4 0 0 0 6 6" />,
};

export function Icon({ name, size = 18 }: { name: keyof typeof icons; size?: number }) {
  return <svg className={"icon icon-" + name} width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {icons[name]}
  </svg>;
}
