import Avatar from '@mui/material/Avatar';
import { colors } from '../theme/theme';
import { avatarUrl } from '../utils/format';
import type { User, UserRef } from '../types';

interface Props {
  user?: UserRef | User;
  size?: number;
}

/** Foto de perfil. Si el usuario no subió una, se muestra la inicial de su nombre. */
export default function UserAvatar({ user, size = 40 }: Props) {
  const initial = user?.firstName?.[0]?.toUpperCase() ?? '?';
  return (
    <Avatar
      src={avatarUrl(user?.avatar)}
      alt={user ? `${user.firstName} ${user.lastName}` : 'Usuario eliminado'}
      sx={{
        width: size,
        height: size,
        bgcolor: colors.highlight,
        color: colors.ink,
        fontFamily: 'var(--f-heading)',
        fontWeight: 800,
        fontSize: size * 0.42,
        border: `2px solid ${colors.surface}`,
      }}
    >
      {initial}
    </Avatar>
  );
}
