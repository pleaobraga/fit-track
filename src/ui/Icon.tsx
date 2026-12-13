import {
  Archive,
  ArrowLeftRight,
  BatteryCharging,
  Calendar,
  Gauge,
  Check,
  CircleCheckBig,
  CircleStop,
  ChartColumn,
  ChartLine,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Copy,
  Delete,
  Diff,
  Download,
  Dumbbell,
  Ellipsis,
  EllipsisVertical,
  FileText,
  GripVertical,
  History,
  Info,
  List,
  Lock,
  MapPin,
  Minus,
  Moon,
  Palette,
  Pencil,
  Play,
  Plus,
  Repeat,
  Search,
  Settings,
  SkipForward,
  ChevronsRight,
  Flame,
  Keyboard,
  Layers,
  Link,
  Unlink,
  SlidersHorizontal,
  Smartphone,
  Monitor,
  CircleAlert,
  Sofa,
  Timer,
  TrendingUp,
  Trash2,
  TriangleAlert,
  Undo2,
  Upload,
  X,
  Zap,
  Activity,
  CircleCheck,
  CircleX,
  ClipboardPaste,
  ExternalLink,
  HeartPulse,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Watch,
  Wind,
  Eye,
  BedDouble,
  WifiOff,
  type LucideIcon,
} from 'lucide-react-native';

import { useColors } from '@/theme/ThemeProvider';

import { PauseIcon } from './PauseIcon';
import { WeightlifterIcon } from './WeightlifterIcon';

/** The glyphs drawn by lucide; `pause` and `weightlifter` are custom SVGs. */
const icons = {
  back: ChevronLeft,
  more: EllipsisVertical,
  // The exercise menu of the set screen: three dots lying down (mockup 39, icon A).
  'more-horizontal': Ellipsis,
  plus: Plus,
  minus: Minus,
  search: Search,
  close: X,
  check: Check,
  calendar: Calendar,
  repeat: Repeat,
  archive: Archive,
  trash: Trash2,
  // "Desfazer falta" and the undo of the archive toasts.
  undo: Undo2,
  copy: Copy,
  history: History,
  'chevron-right': ChevronRight,
  // The arrow of a selector: the unit beside the number of a set.
  'chevron-down': ChevronDown,
  // The same selector arrow turned up: the open card of the not-done exercises.
  'chevron-up': ChevronUp,
  edit: Pencil,
  alert: TriangleAlert,
  // The aviso toast.
  info: Info,
  upload: Upload,
  // "Trocar exercício": the two opposite arrows of the mockup.
  swap: ArrowLeftRight,
  // The six dots of the drag handle in the mockups.
  grip: GripVertical,
  // Tab bar and top bar glyphs: the lucide shapes closest to the ones in the mockups.
  dumbbell: Dumbbell,
  routines: ClipboardList,
  /** "Atualizar as séries da ficha" (mockups 215 and 216). */
  'clipboard-check': ClipboardCheck,
  chart: ChartColumn,
  // The analysis screens: the line chart and the list of the view switch, and the export button.
  'chart-line': ChartLine,
  list: List,
  download: Download,
  settings: Settings,
  // The workout screens: resume, stop, skip an exercise, elapsed time. (The pause icon is drawn by PauseIcon.)
  play: Play,
  stop: CircleStop,
  // "Encerrar treino": the circled check of the two buttons that end the workout.
  finish: CircleCheckBig,
  skip: SkipForward,
  /** "Pular a pausa" (mockup 225). */
  'chevrons-right': ChevronsRight,
  /** "Técnica da série" in the exercise menu. */
  layers: Layers,
  // "Técnica da série" in the ••• menu of the set screen (mockup 239 · Tela 2).
  flame: Flame,
  // The foot of a part with no number to show: "Digitar as repetições" (mockup 240 · Tela 2).
  keyboard: Keyboard,
  /** The group tag of the set screen (mockup 231). */
  link: Link,
  /** "Separar só neste treino". */
  unlink: Unlink,
  clock: Clock,
  // A rest day: the charging battery chosen in the mockups, never picked per screen.
  rest: BatteryCharging,
  battery: BatteryCharging,
  // The place of a workout (the pin of the place mockups).
  'map-pin': MapPin,
  // "Ajustes do aparelho" in the exercise menu.
  adjust: SlidersHorizontal,
  // The backspace key of the number pad.
  backspace: Delete,
  // Settings and simulator icons (mockups 95 and 99).
  bolt: Zap,
  palette: Palette,
  timer: Timer,
  // "Incremento da carga": the plus over the minus (mockup 172, G2).
  diff: Diff,
  smartphone: Smartphone,
  // "Ligar ao computador" (mockup 280).
  monitor: Monitor,
  'circle-alert': CircleAlert,
  'file-text': FileText,
  lock: Lock,
  // The watch data (mockups 257–270).
  watch: Watch,
  wind: Wind,
  eye: Eye,
  bed: BedDouble,
  'external-link': ExternalLink,
  'clipboard-paste': ClipboardPaste,
  'shield-check': ShieldCheck,
  'circle-check': CircleCheck,
  'circle-x': CircleX,
  refresh: RefreshCw,
  activity: Activity,
  key: KeyRound,
  'heart-pulse': HeartPulse,
  moon: Moon,
  gauge: Gauge,
  sofa: Sofa,
  'trending-up': TrendingUp,
  'wifi-off': WifiOff,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons | 'pause' | 'weightlifter';

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  testID?: string;
};

export function Icon({ name, size = 22, color, testID }: Props) {
  const colors = useColors();
  const resolvedColor = color ?? colors.text;
  if (name === 'pause') return <PauseIcon size={size} color={resolvedColor} testID={testID} />;
  if (name === 'weightlifter') {
    return <WeightlifterIcon size={size} color={resolvedColor} testID={testID} />;
  }
  const Glyph = icons[name];
  return <Glyph size={size} color={resolvedColor} strokeWidth={1.8} testID={testID} />;
}
