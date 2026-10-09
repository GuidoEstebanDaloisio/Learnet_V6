import Rating from '@mui/material/Rating';
import Stack from '@mui/material/Stack';

export default function RatingStars({ value = 0, count, size = 'small' }: { value?: number; count?: number; size?: 'small' | 'medium' | 'large' }) {
  if (count === 0) return <span className="muted">Sin valoraciones todavía</span>;
  return (
    <Stack direction="row" sx={{ alignItems: "center", gap: 0.75 }}>
      <Rating value={value} precision={0.5} readOnly size={size} />
      <strong>{value.toFixed(1)}</strong>
      {count !== undefined && <span className="muted">({count})</span>}
    </Stack>
  );
}
