import { useSyncExternalStore } from 'react';
import type { ElderTextSize } from '../types';

const STORAGE_KEY = 'zcwl.textSize.v1';
const ORDER: ElderTextSize[] = ['standard', 'large', 'xlarge'];
const SCALE: Record<ElderTextSize, number> = {
  standard: 1,
  large: 1.15,
  xlarge: 1.3,
};

export const TEXT_SIZE_LABELS: Record<ElderTextSize, string> = {
  standard: '标准',
  large: '大',
  xlarge: '特大',
};

function isTextSize(value: unknown): value is ElderTextSize {
  return value === 'standard' || value === 'large' || value === 'xlarge';
}

function load(): ElderTextSize {
  if (typeof window === 'undefined') return 'standard';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isTextSize(saved)) return saved;
  } catch {
    // localStorage 不可用时使用标准字号
  }
  return 'standard';
}

function apply(size: ElderTextSize): void {
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--elder-scale', String(SCALE[size]));
  }
}

let current = load();
const listeners = new Set<() => void>();

apply(current);

export function getElderTextSize(): ElderTextSize {
  return current;
}

export function setElderTextSize(size: ElderTextSize): void {
  if (size === current) return;
  current = size;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, size);
    } catch {
      // 偏好只影响展示，写入失败也可以继续使用
    }
  }
  apply(size);
  listeners.forEach((listener) => listener());
}

export function cycleElderTextSize(): ElderTextSize {
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  setElderTextSize(next);
  return next;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useElderTextSize(): ElderTextSize {
  return useSyncExternalStore(subscribe, getElderTextSize, getElderTextSize);
}