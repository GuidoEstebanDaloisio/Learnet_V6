/**
 * themes.ts: ÚNICO lugar donde se define el diseño de Learnet.
 * Los colores, tipografías, radios y espaciados se declaran acá una vez y se
 * aplican a Ant Design (ConfigProvider), a Material UI (ThemeProvider) y a los
 * estilos propios (variables CSS inyectadas en :root).
 *
 * Concepto visual: "cuaderno". Azul tapa de cuaderno como color principal,
 * amarillo resaltador para lo que hay que mirar, y la cuadrícula del cuaderno
 * como textura del hero.
 */
import type { ThemeConfig } from 'antd';
import { createTheme } from '@mui/material/styles';

export const colors = {
  ink: '#1E2A5A', // azul tapa de cuaderno: header, títulos, botón principal
  inkHover: '#2D3C7A',
  inkSoft: '#E8ECF8', // fondos suaves del color principal
  highlight: '#FFD84D', // amarillo resaltador: estrellas, foco, CTA del hero
  highlightSoft: '#FFF4C7',
  paper: '#F5F7FC', // fondo general de la app
  surface: '#FFFFFF',
  grid: '#DCE3F2', // líneas de la cuadrícula y bordes
  text: '#1A1F36',
  textMuted: '#5B6584',
  success: '#1F8A70',
  warning: '#C98A0B',
  danger: '#C8402F',
  info: '#3A62C9',
} as const;

export const fonts = {
  heading: "'Bricolage Grotesque', 'Figtree', system-ui, sans-serif",
  body: "'Figtree', system-ui, -apple-system, 'Segoe UI', sans-serif",
} as const;

export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;

export const layout = {
  maxWidth: 1180,
  headerHeight: 64,
  gutter: 24,
  mobileGutter: 16,
} as const;

export const shadows = {
  card: '0 1px 0 rgba(30, 42, 90, 0.06), 0 6px 18px -10px rgba(30, 42, 90, 0.25)',
  raised: '0 18px 40px -20px rgba(30, 42, 90, 0.45)',
} as const;

/** Escala tipográfica (px), razón ~1.25 */
export const typeScale = { xs: 12, sm: 14, base: 16, md: 18, lg: 22, xl: 28, xxl: 36, hero: 56 } as const;

/** Colores de cada estado de sesión / solicitud */
export const statusColors: Record<string, string> = {
  pending: colors.warning,
  scheduled: colors.info,
  finished: colors.success,
  rejected: colors.danger,
  cancelled: colors.textMuted,
  completed: colors.success,
};

/** Respeta la preferencia del sistema "reducir animaciones" (Windows: Efectos de animación desactivados) */
export const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ---------------- Ant Design ----------------
export const antdTheme: ThemeConfig = {
  token: {
    motion: !prefersReducedMotion, // desactiva las animaciones de AntD de forma segura
    colorPrimary: colors.ink,
    colorLink: colors.info,
    colorSuccess: colors.success,
    colorWarning: colors.warning,
    colorError: colors.danger,
    colorInfo: colors.info,
    colorText: colors.text,
    colorTextSecondary: colors.textMuted,
    colorBgLayout: colors.paper,
    colorBgContainer: colors.surface,
    colorBorder: colors.grid,
    colorBorderSecondary: colors.grid,
    fontFamily: fonts.body,
    fontSize: typeScale.base - 1,
    borderRadius: radius.md,
    borderRadiusLG: radius.lg,
    controlHeight: 38,
  },
  components: {
    Layout: { headerBg: colors.ink, headerHeight: layout.headerHeight, bodyBg: colors.paper, headerPadding: 0 },
    Button: { primaryShadow: 'none', fontWeight: 600 },
    Card: { headerFontSize: typeScale.md },
    Table: { headerBg: colors.inkSoft, headerColor: colors.ink },
    Menu: { darkItemBg: colors.ink, darkItemSelectedBg: colors.inkHover, darkItemSelectedColor: colors.highlight },
    Rate: { starColor: colors.highlight },
    Calendar: { itemActiveBg: colors.highlightSoft },
  },
};

// ---------------- Material UI ----------------
export const muiTheme = createTheme({
  palette: {
    primary: { main: colors.ink },
    secondary: { main: colors.highlight, contrastText: colors.ink },
    success: { main: colors.success },
    warning: { main: colors.warning },
    error: { main: colors.danger },
    info: { main: colors.info },
    text: { primary: colors.text, secondary: colors.textMuted },
    background: { default: colors.paper, paper: colors.surface },
  },
  shape: { borderRadius: radius.md },
  typography: {
    fontFamily: fonts.body,
    h1: { fontFamily: fonts.heading, fontWeight: 800 },
    h2: { fontFamily: fonts.heading, fontWeight: 800 },
    h3: { fontFamily: fonts.heading, fontWeight: 700 },
    h4: { fontFamily: fonts.heading, fontWeight: 700 },
    h5: { fontFamily: fonts.heading, fontWeight: 700 },
    h6: { fontFamily: fonts.heading, fontWeight: 700 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
    MuiRating: { styleOverrides: { iconFilled: { color: colors.warning } } },
    MuiCard: { styleOverrides: { root: { boxShadow: shadows.card, border: `1px solid ${colors.grid}` } } },
  },
});

/** Variables CSS para los estilos propios (index.css las usa con var(--...)) */
export function applyCssVariables() {
  const root = document.documentElement;
  const vars: Record<string, string> = {
    '--c-ink': colors.ink,
    '--c-ink-hover': colors.inkHover,
    '--c-ink-soft': colors.inkSoft,
    '--c-highlight': colors.highlight,
    '--c-highlight-soft': colors.highlightSoft,
    '--c-paper': colors.paper,
    '--c-surface': colors.surface,
    '--c-grid': colors.grid,
    '--c-text': colors.text,
    '--c-muted': colors.textMuted,
    '--c-danger': colors.danger,
    '--c-success': colors.success,
    '--c-warning': colors.warning,
    '--f-heading': fonts.heading,
    '--f-body': fonts.body,
    '--r-sm': `${radius.sm}px`,
    '--r-md': `${radius.md}px`,
    '--r-lg': `${radius.lg}px`,
    '--max-w': `${layout.maxWidth}px`,
    '--gutter': `${layout.gutter}px`,
    '--gutter-m': `${layout.mobileGutter}px`,
    '--shadow-card': shadows.card,
    '--shadow-raised': shadows.raised,
    '--fs-hero': `${typeScale.hero}px`,
    '--fs-xxl': `${typeScale.xxl}px`,
    '--fs-xl': `${typeScale.xl}px`,
    '--fs-lg': `${typeScale.lg}px`,
  };
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
}
