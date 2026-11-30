import {
  Archive,
  ArrowLeft,
  Calendar,
  Check,
  ChevronRight,
  Copy,
  EllipsisVertical,
  History,
  Minus,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react-native';

import { colors } from '@/theme/tokens';

const icons = {
  back: ArrowLeft,
  more: EllipsisVertical,
  plus: Plus,
  minus: Minus,
  search: Search,
  close: X,
  check: Check,
  calendar: Calendar,
  repeat: Repeat,
  archive: Archive,
  trash: Trash2,
  copy: Copy,
  history: History,
  'chevron-right': ChevronRight,
  edit: Pencil,
  alert: TriangleAlert,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  testID?: string;
};

export function Icon({ name, size = 22, color = colors.text, testID }: Props) {
  const Glyph = icons[name];
  return <Glyph size={size} color={color} strokeWidth={1.8} testID={testID} />;
}
