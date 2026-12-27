// Extend Vite's default deny list. Neither development server should serve review artifacts.
export const deny = [
  '.env',
  '.env.*',
  '*.{crt,pem}',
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
