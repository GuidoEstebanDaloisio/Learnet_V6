import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardActions from '@mui/material/CardActions';
import Button from '@mui/material/Button';
import UserAvatar from './UserAvatar';
import RatingStars from './RatingStars';
import TopicChips from './TopicChips';
import { fmtPrice, fullName } from '../utils/format';
import type { MentorSummary } from '../types';

export default function MentorCard({ mentor, onView }: { mentor: MentorSummary; onView: () => void }) {
  return (
    <Card className="mentor-card" component="article">
      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <div className="mentor-card__top">
          <UserAvatar user={mentor} size={56} />
          <div style={{ minWidth: 0 }}>
            <h3 className="mentor-card__name">{fullName(mentor)}</h3>
            <RatingStars value={mentor.ratingAvg} count={mentor.ratingCount} />
          </div>
          <div className="mentor-card__price">
            {fmtPrice(mentor.price)}
            <small>por sesión</small>
          </div>
        </div>
        {mentor.available === false && <span style={{ color: 'var(--c-danger)', fontSize: 13, fontWeight: 600 }}>No disponible por ahora</span>}
        <div>
          <strong style={{ fontSize: 13 }}>Experiencia</strong>
          <p className="clamp-2" style={{ margin: '2px 0 0' }}>{mentor.experience}</p>
        </div>
        <div>
          <strong style={{ fontSize: 13 }}>Sobre mí</strong>
          <p className="clamp-2 muted" style={{ margin: '2px 0 0' }}>{mentor.about}</p>
        </div>
        {mentor.topics.length > 0 && <TopicChips topics={mentor.topics} max={4} />}
      </CardContent>
      <CardActions sx={{ px: 2, pb: 2 }}>
        <Button variant="contained" fullWidth onClick={onView} disableElevation>
          Ver perfil
        </Button>
      </CardActions>
    </Card>
  );
}
