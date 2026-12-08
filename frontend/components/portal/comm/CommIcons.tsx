const PATHS = {
  send: ["M4 12 20 4l-4 16-4.2-6.3Z", "M11.8 13.7 20 4"],
  clip: ["M20 11.5l-7.7 7.7a4.6 4.6 0 0 1-6.5-6.5l8.3-8.3a3.1 3.1 0 0 1 4.4 4.4l-8.3 8.3a1.5 1.5 0 0 1-2.2-2.2l7.6-7.6"],
  smile: ["M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z", "M8.5 14c.9 1.3 2 1.9 3.5 1.9s2.6-.6 3.5-1.9", "M9 9.6h.01M15 9.6h.01"],
  poll: ["M5 20V11M12 20V4M19 20v-6"],
  reply: ["M9.5 8 4.5 13l5 5", "M4.5 13H14a5.5 5.5 0 0 1 5.5 5.5V19"],
  edit: ["M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17Z", "M14 7l3 3"],
  trash: ["M5 7h14", "M9.5 7V5h5v2", "M7 7l.8 12h8.4L17 7", "M10.5 11v5M13.5 11v5"],
  more: ["M6 12h.01M12 12h.01M18 12h.01"],
  pin: ["M9 4h6l-1 5 3 3v1.5H7V12l3-3Z", "M12 13.5V20"],
  bellOff: ["M6 16v-5a6 6 0 0 1 9-5.2", "M18 11v5l1.5 2H8", "M10 20.5a2 2 0 0 0 4 0", "M4 4l16 16"],
  userPlus: ["M9.5 11.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z", "M3.5 19c.4-3 2.7-4.8 6-4.8", "M17 9v6M14 12h6"],
  download: ["M12 4v11", "M7.5 11 12 15.5 16.5 11", "M5 19.5h14"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  checks: ["M2.5 12.5 7 17l8-9.5", "M10.5 15.5 12 17l9-10"],
  x: ["M6 6l12 12M18 6 6 18"],
  search: ["M11 17.2a6.2 6.2 0 1 0 0-12.4 6.2 6.2 0 0 0 0 12.4Z", "M15.6 15.6 20 20"],
  plus: ["M12 5v14M5 12h14"],
  users: ["M9 11.7a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z", "M3.5 19c.4-3 2.7-4.8 5.5-4.8s5.1 1.8 5.5 4.8", "M16.8 11.2a2.5 2.5 0 1 0 0-5", "M16.3 14.3c2.5 0 4.1 1.5 4.4 3.9"],
  back: ["M15 6l-6 6 6 6"],
  info: ["M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z", "M12 11v5.2", "M12 7.8h.01"],
  copy: ["M9 9h10v11H9Z", "M5 15V4h10"],
  file: ["M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20Z", "M14 3.5v4h4"],
  chat: ["M4.5 5.5h15a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H10l-4.5 3.5V17h-1a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1Z"],
  down: ["M6 9l6 6 6-6"],
} as const;

export type CommIconName = keyof typeof PATHS;

export default function CommIcon({ name, className }: { name: CommIconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
