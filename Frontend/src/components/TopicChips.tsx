import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import type { Topic } from '../types';
import { colors } from '../theme/theme';

export default function TopicChips({ topics, max }: { topics: Topic[]; max?: number }) {
  const shown = max ? topics.slice(0, max) : topics;
  const rest = topics.length - shown.length;
  return (
    <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 0.75 }}>
      {shown.map((t) => (
        <Chip key={t._id} label={t.name} size="small" sx={{ bgcolor: colors.inkSoft, color: colors.ink }} />
      ))}
      {rest > 0 && <Chip label={`+${rest}`} size="small" variant="outlined" />}
    </Stack>
  );
}
