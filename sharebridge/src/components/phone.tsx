'use client';

import { useEffect, useState } from 'react';

interface InstallPrompt extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

// The browser offers this once, early on. It is kept until someone presses "Add it now".
let saved: InstallPrompt | null = null;
const listeners = new Set<() => void>();

export function PhoneSetup() {
  useEffect(() => {
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    const keep = (e: Event) => { e.preventDefault(); saved = e as InstallPrompt; listeners.forEach((l) => l()); };
    const clear = () => { saved = null; listeners.forEach((l) => l()); };
    window.addEventListener('beforeinstallprompt', keep);
    window.addEventListener('appinstalled', clear);
    return () => { window.removeEventListener('beforeinstallprompt', keep); window.removeEventListener('appinstalled', clear); };
  }, []);
  return null;
}

export function useInstallPrompt(): (() => Promise<boolean>) | null {
  const [offer, setOffer] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    const update = () => setOffer(saved);
    update();
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);
  if (!offer) return null;
  return async () => {
    await offer.prompt();
    const accepted = (await offer.userChoice).outcome === 'accepted';
    if (accepted) { saved = null; listeners.forEach((l) => l()); }
    return accepted;
  };
}

/** True when ShareBridge was opened from its own icon rather than in a browser tab. */
export function useInstalled(): boolean {
  const [installed, set] = useState(false);
  useEffect(() => { set(matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true); }, []);
  return installed;
}

export const isIphone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export type PushState = 'loading' | 'on' | 'off' | 'denied' | 'unsupported' | 'iphone';

export async function readPushState(): Promise<PushState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isIphone() ? 'iphone' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const worker = await navigator.serviceWorker.getRegistration();
  return Notification.permission === 'granted' && (await worker?.pushManager.getSubscription()) ? 'on' : 'off';
}

const toBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function makeSubscription(key: string): Promise<PushSubscription | null> {
  if ((await Notification.requestPermission()) !== 'granted') return null;
  const worker = await navigator.serviceWorker.ready;
  const old = await worker.pushManager.getSubscription();
  await old?.unsubscribe();
  return worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
}
