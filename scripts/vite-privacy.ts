// Vite's default deny list plus private files and review output. Both development servers use it.
export const deny = [
  '.env',
  '.env.*',
  '*.{crt,pem,key,har}',
  '**/meridian-notes-*.json',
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
