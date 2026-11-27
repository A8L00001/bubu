export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  if (sameDay) return `今天 ${time}`;
  return `${date.getMonth() + 1}月${date.getDate()}日 ${time}`;
}

export function formatUpdated(timestamp: number): string {
  return `更新于 ${formatDateTime(timestamp)}`;
}

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`;
  }
  return phone;
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function formatEstimate(minutes: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  return `大约 ${minutes} 分钟`;
}

export function remainingStepCount(total: number, currentIndex: number): number {
  if (!Number.isFinite(total) || !Number.isFinite(currentIndex)) return 0;
  const safeTotal = Math.max(0, Math.floor(total));
  const safeIndex = Math.max(0, Math.floor(currentIndex));
  return Math.max(0, Math.min(safeTotal, safeTotal - safeIndex));
}