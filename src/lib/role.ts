export type HomeRole = 'child' | 'elder';

const ROLE_KEY = 'zcwl.role.v1';

export function loadHomeRole(): HomeRole | null {
  try {
    const raw = window.localStorage.getItem(ROLE_KEY);
    return raw === 'child' || raw === 'elder' ? raw : null;
  } catch {
    return null;
  }
}

export function saveHomeRole(role: HomeRole): void {
  try {
    window.localStorage.setItem(ROLE_KEY, role);
  } catch {
    // 存储不可用时静默跳过，不影响进入对应模式
  }
}
