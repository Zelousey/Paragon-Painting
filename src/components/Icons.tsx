// Simple line icons for services and buttons (24×24, inherit colour).
type P = { size?: number; className?: string };
const svg = (size: number, className: string | undefined, children: React.ReactNode) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">{children}</svg>
);

export const IconHouse = ({ size = 32, className }: P) => svg(size, className, <><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 9.8V20h13V9.8" /><path d="M10 20v-5.5h4V20" /></>);
export const IconHouseDetail = ({ size = 32, className }: P) => svg(size, className, <><path d="M2.5 12 12 4.5l9.5 7.5" /><path d="M5 10.3V20h14v-9.7" /><path d="M9.5 20v-4.5h5V20" /><path d="M7.5 12.5h2.5v2h-2.5zM14 12.5h2.5v2H14z" /><path d="M16 6.5V4.5h2v3.5" /></>);
export const IconCabinet = ({ size = 32, className }: P) => svg(size, className, <><rect x="3.5" y="4" width="17" height="16" rx="1" /><path d="M12 4v16" /><path d="M9.5 10.5v3M14.5 10.5v3" /><path d="M3.5 8h17" /></>);
export const IconFence = ({ size = 32, className }: P) => svg(size, className, <><path d="M5 20V7l1.5-2L8 7v13M11 20V7l1.5-2L14 7v13M17 20V7l1.5-2L20 7v13" /><path d="M3 10h19M3 16h19" /></>);
export const IconRoller = ({ size = 32, className }: P) => svg(size, className, <><rect x="3.5" y="3.5" width="14" height="5" rx="1" /><path d="M17.5 6h2.5v5.5H11v3" /><rect x="9.5" y="14.5" width="3" height="6.5" rx="0.8" /></>);
export const IconStore = ({ size = 32, className }: P) => svg(size, className, <><path d="M3.5 9 5 4h14l1.5 5" /><path d="M3.5 9h17v1.5a2.8 2.8 0 0 1-5.6 0 2.9 2.9 0 0 1-5.8 0 2.8 2.8 0 0 1-5.6 0z" /><path d="M5 13v7h14v-7" /><path d="M9.5 20v-4h5v4" /></>);
export const IconWasher = ({ size = 32, className }: P) => svg(size, className, <><path d="M3 9h9.5a2 2 0 0 1 2 2v1H8l-1 6H4.5L5 12H3z" /><path d="M14.5 10H21" /><path d="M9.5 12v2" /><path d="M21 7.5v5" /></>);
export const IconStar = ({ size = 32, className }: P) => svg(size, className, <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" />);
export const IconCalc = ({ size = 22, className }: P) => svg(size, className, <><rect x="5" y="3" width="14" height="18" rx="1.5" /><path d="M8 7h8" /><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01M8.5 15h.01M12 15h.01M15.5 15h.01M8.5 18h.01M12 18h.01M15.5 18h.01" strokeWidth={2.6} /></>);
export const IconPhone = ({ size = 22, className }: P) => svg(size, className, <path d="M6.6 3.5h-2a1.5 1.5 0 0 0-1.5 1.7c.9 8 7.2 14.3 15.2 15.2a1.5 1.5 0 0 0 1.7-1.5v-2a1.5 1.5 0 0 0-1.1-1.4l-3-.9a1.5 1.5 0 0 0-1.6.5l-1 1.3a12 12 0 0 1-5.5-5.5l1.3-1a1.5 1.5 0 0 0 .5-1.6l-.9-3a1.5 1.5 0 0 0-1.4-1.1z" />);
export const IconArrow = ({ size = 18, className }: P) => svg(size, className, <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>);
export const IconChevron = ({ size = 16, className }: P) => svg(size, className, <path d="m6 9 6 6 6-6" />);

export const serviceIcon: Record<string, (p: P) => React.ReactElement> = {
  'interior-painting': IconHouse,
  'exterior-painting': IconHouseDetail,
  'cabinet-painting': IconCabinet,
  'decks-and-fences': IconFence,
  'drywall-repair': IconRoller,
  'commercial-painting': IconStore,
  'power-washing': IconWasher,
  'specialty': IconStar,
};

// Staff app tab bar
export const IconToday = ({ size = 22, className }: P) => svg(size, className, <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>);
export const IconClipboard = ({ size = 22, className }: P) => svg(size, className, <><rect x="5" y="4.5" width="14" height="16.5" rx="1.5" /><path d="M9 4.5V3h6v1.5" /><path d="m8.5 11 1.8 1.8L14 9.2M8.5 16.5h7" /></>);
export const IconCamera = ({ size = 22, className }: P) => svg(size, className, <><path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2.5l1.5-2h6l1.5 2H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" /><circle cx="12" cy="13" r="3.5" /></>);
export const IconCalendar = ({ size = 22, className }: P) => svg(size, className, <><rect x="3.5" y="5" width="17" height="15.5" rx="1.5" /><path d="M3.5 9.5h17M8 3v4M16 3v4" /></>);
export const IconMenu = ({ size = 22, className }: P) => svg(size, className, <path d="M4 7h16M4 12h16M4 17h16" />);
export const IconMic = ({ size = 22, className }: P) => svg(size, className, <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0" /><path d="M12 17.5V21" /></>);
export const IconRooms = ({ size = 22, className }: P) => svg(size, className, <><rect x="3.5" y="3.5" width="17" height="17" rx="1.5" /><path d="M12 3.5v8.5H3.5M12 16v4.5M15.5 12h5" /></>);
