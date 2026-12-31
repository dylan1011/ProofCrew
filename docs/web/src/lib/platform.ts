export type System = 'windows' | 'mac' | 'linux' | 'other' | 'phone';

export interface Hints { readonly userAgent: string; readonly platform?: string; readonly mobile?: boolean; readonly touchPoints?: number }

/** Finds the system from what the browser says. A wrong answer is no problem: every file stays in the list. */
export function systemOf({ userAgent: ua, platform = '', mobile = false, touchPoints = 0 }: Hints): System {
  if (mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return 'phone';
  if (platform === 'Windows' || /Windows NT/.test(ua)) return 'windows';
  // An iPad says that it is a Mac, but no Mac has a touch screen.
  if (platform === 'macOS' || /Macintosh|Mac OS X/.test(ua)) return touchPoints > 1 ? 'phone' : 'mac';
  if (/Fedora|Red Hat|CentOS|SUSE|Arch/i.test(ua)) return 'other';
  if (platform === 'Linux' || /Linux|X11|CrOS/.test(ua)) return 'linux';
  return 'other';
}

export function thisSystem(): System {
  const nav: Navigator & { readonly userAgentData?: { readonly platform?: string; readonly mobile?: boolean } } = navigator;
  return systemOf({ userAgent: nav.userAgent, platform: nav.userAgentData?.platform, mobile: nav.userAgentData?.mobile, touchPoints: nav.maxTouchPoints });
}
