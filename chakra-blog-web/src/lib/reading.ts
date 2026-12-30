export function formatReadingTime(minutes?: number | null): string {
  const m = Math.max(1, minutes || 3)
  return `${m} 分钟阅读`
}
