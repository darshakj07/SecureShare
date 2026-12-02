export function formatBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function formatRelativeExpiry(isoDate: string): string {
  const target = new Date(isoDate).getTime();
  const diffMs = target - Date.now();
  if (Number.isNaN(target)) return 'Unknown';
  if (diffMs <= 0) return 'Expired';
  const minutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h remaining`;
  if (hours > 0) return `${hours}h ${minutes % 60}m remaining`;
  return `${Math.max(1, minutes)}m remaining`;
}

export function formatExactDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export const SUPPORTED_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
  '.zip',
  '.csv',
  '.xlsx',
  '.pptx',
] as const;

export const EXPIRATION_OPTIONS = [
  { label: '1 hour', value: 3600, badge: 'Ephemeral' },
  { label: '24 hours', value: 86400, badge: 'Standard' },
  { label: '7 days', value: 604800, badge: 'Extended' },
  { label: '30 days', value: 2592000, badge: 'Maximum' },
] as const;

export const DOWNLOAD_LIMIT_OPTIONS: Array<{
  label: string;
  value: number | null;
  description: string;
}> = [
  { label: '1 download', value: 1, description: 'Burn after reading' },
  { label: '5 downloads', value: 5, description: 'Small team' },
  { label: '10 downloads', value: 10, description: 'Group share' },
  { label: 'Unlimited', value: null, description: 'Until expiry' },
];
