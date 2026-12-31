import {
  Sun,
  BookOpen,
  SlidersHorizontal,
  Menu,
  CalendarDays,
  ArrowRight,
  CirclePlay,
  Hand,
  Pause,
  Minus,
  Plus,
  Maximize,
  ArrowLeft,
  Pencil,
  History,
  Download,
  Dna,
  Upload,
  RotateCcw,
  Play,
  Users,
  Globe2,
  ArrowUpRight,
  X,
  RefreshCw,
  Clock3,
  HeartPulse,
  Wind,
  Orbit,
  Moon,
  ArrowDown,
  Check,
  createElement,
} from 'lucide';
const kit = {
  Sun,
  BookOpen,
  SlidersHorizontal,
  Menu,
  CalendarDays,
  ArrowRight,
  CirclePlay,
  Hand,
  Pause,
  Minus,
  Plus,
  Maximize,
  ArrowLeft,
  Pencil,
  History,
  Download,
  Dna,
  Upload,
  RotateCcw,
  Play,
  Users,
  Globe2,
  ArrowUpRight,
  X,
  RefreshCw,
  Clock3,
  HeartPulse,
  Wind,
  Orbit,
  Moon,
  ArrowDown,
  Check,
};
export function icon(name) {
  return createElement(kit[name], { class: 'icon', 'aria-hidden': 'true' });
}
export function hydrate(el = document) {
  for (const i of el.querySelectorAll('[data-i]')) i.replaceWith(icon(i.dataset.i));
}

export function lines(kind) {
  const key = 'a' + kind;
  const stroke = (d, width, opacity) =>
    `<path d="${d}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${width}" opacity="${opacity}" fill="none"/>`;
  let shapes = '';
  if (kind === 1) {
    const d =
      'M-5 34L18 34L24 31L30 34L42 34L48 39L53 11L59 52L65 29L70 34L82 34Q90 19 97 34L118 34L126 31L131 34L144 34L149 39L154 5L160 56L166 28L171 34L184 34Q191 21 199 34L220 34L227 31L233 34L244 34L249 38L255 10L261 51L267 29L273 34L286 34Q294 20 302 34L310 34';
    shapes = stroke(d, 8, 0.04) + stroke(d, 3, 0.13) + stroke(d, 1.4, 0.96);
  } else if (kind === 3) {
    for (let i = 0; i < 5; i++)
      shapes += stroke(
        `M-10 ${80 - i * 10} Q130 ${-11 + i * 14} 320 ${25 - i * 7}`,
        1,
        i === 2 ? 0.78 : 0.22,
      );
    shapes +=
      '<circle cx="212" cy="21" r="16" fill="url(#orbitLight)"/><circle cx="212" cy="21" r="4" fill="currentColor"/>';
  } else {
    const n = kind === 0 ? 20 : 10;
    for (let i = 0; i < n; i++) {
      const d =
        kind === 0
          ? `M-4 ${25 + i * 2} C65 ${-38 + 6 * i},108 ${103 - 4 * i},180 ${32 + i * 0.6} S255 ${24 + 2 * i},310 ${9 + i * 2}`
          : `M-6 ${34 + i * 2} Q34 ${-17 + i * 3} 76 ${32 + i} T155 ${32 + i} T234 ${32 + i} T313 ${32 + i}`;
      shapes += stroke(d, i === 0 ? 1.5 : 0.85, i === 0 ? 0.86 : 0.6 * (1 - i / n));
    }
  }
  return `<svg class="art" aria-hidden="true" viewBox="0 0 300 65" preserveAspectRatio="none"><defs>
    <linearGradient id="${key}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity="0"/><stop offset="1" stop-color="currentColor" stop-opacity=".08"/></linearGradient>
    ${kind === 3 ? '<radialGradient id="orbitLight"><stop stop-color="currentColor" stop-opacity=".75"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>' : ''}
    </defs><rect width="100%" height="100%" fill="url(#${key})"/>${shapes}</svg>`;
}
