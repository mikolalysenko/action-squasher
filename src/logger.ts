export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

const LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
}

let currentLevel: LogLevel = 'info'

export function setLogLevel(level: LogLevel): void {
  currentLevel = level
}

function shouldLog(level: LogLevel): boolean {
  return LEVELS[level] >= LEVELS[currentLevel]
}

export function debug(msg: string, ...args: unknown[]): void {
  if (shouldLog('debug')) console.error(`[debug] ${msg}`, ...args)
}

export function info(msg: string, ...args: unknown[]): void {
  if (shouldLog('info')) console.error(`[info] ${msg}`, ...args)
}

export function warn(msg: string, ...args: unknown[]): void {
  if (shouldLog('warn')) console.error(`[warn] ${msg}`, ...args)
}

export function error(msg: string, ...args: unknown[]): void {
  if (shouldLog('error')) console.error(`[error] ${msg}`, ...args)
}
