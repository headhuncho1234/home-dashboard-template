import Icon from "@/components/Icon";
import TeaPop from "@/components/TeaPop";
import ThemePicker from "@/components/ThemePicker";
import SwipeNav from "@/components/SwipeNav";
import type { TeaItem } from "@/lib/feeds";

// Big, touch-friendly page switcher that floats at the bottom of the screen. It sits
// outside the scaled stage so its buttons stay a full 44pt tall on the iPad.
const items = [
  { href: "/", label: "Today", short: "Today", icon: "home" },
  { href: "/home", label: "Inbox & cameras", short: "Inbox", icon: "camera" },
  { href: "/reading", label: "Reading", short: "Reading", icon: "book" },
  { href: "/workout", label: "Training", short: "Training", icon: "heart" },
];

export default function Dock({ active, tea }: { active: string; tea?: TeaItem[] }) {
  return (
    <nav className="dock" aria-label="Pages">
      {items.map((i) => (
        <a key={i.href} href={i.href} className={i.href === active ? "on" : undefined} aria-current={i.href === active ? "page" : undefined}>
          <Icon name={i.icon} size={20} />
          <span className="dl">{i.label}</span><span className="ds">{i.short}</span>
        </a>
      ))}
      {tea?.length ? <TeaPop items={tea} /> : null}
      <ThemePicker />
      <SwipeNav order={items.map((i) => i.href)} active={active} />
    </nav>
  );
}
