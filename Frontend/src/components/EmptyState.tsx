import type { ReactNode } from 'react';
import InboxOutlined from '@mui/icons-material/InboxOutlined';

export default function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <InboxOutlined sx={{ fontSize: 44, opacity: 0.5 }} />
      <h3 style={{ margin: '8px 0 6px', fontSize: 18 }}>{title}</h3>
      {children && <div>{children}</div>}
    </div>
  );
}
