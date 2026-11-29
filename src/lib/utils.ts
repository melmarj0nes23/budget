export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function openDpwhPopup(projectId: string): void {
  const url = `https://transparency.dpwh.gov.ph/?project=${encodeURIComponent(projectId)}`;
  const isMobile = window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
  if (isMobile) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  const width = Math.min(1150, window.screen.availWidth - 80);
  const height = Math.min(800, window.screen.availHeight - 80);
  const left = Math.max(0, Math.round((window.screen.availWidth - width) / 2));
  const top = Math.max(0, Math.round((window.screen.availHeight - height) / 2));
  const win = window.open(
    url,
    'dpwhTransparency',
    `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  );
  if (win) {
    win.opener = null;
    win.focus();
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
