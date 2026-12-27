// Extend Vite's default deny list. Neither development server should serve review artifacts.
export const deny = [
  '.env',
  '.env.*',
  '*.{crt,pem,key,har}',
  '**/meridian-log-*.json',
  '**/playwright/.auth/**',
  '**/.git/**',
  '**/SWC_CODEX_BRIEF.md',
  '**/.claude/**',
  '**/.private/**',
  '**/.playwright*/**',
  '**/.artifacts/**',
  '**/.codex/**',
  '**/.agents/**',
  '**/.impeccable/**',
]
