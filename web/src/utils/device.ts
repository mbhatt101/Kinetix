export interface BrowserCoordinates {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

interface NavigatorUAData {
  mobile?: boolean;
  platform?: string;
}

/**
 * Returns true only when running in a desktop, laptop, or Mac browser.
 * Excludes mobile phones and tablets (including iPadOS desktop-mode UA).
 */
export function isDesktopBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;

  const uaData = (navigator as Navigator & { userAgentData?: NavigatorUAData }).userAgentData;
  if (uaData && typeof uaData.mobile === 'boolean') {
    if (uaData.mobile) return false;
  }

  const ua = navigator.userAgent || '';
  if (/android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile|tablet/i.test(ua)) {
    return false;
  }

  // iPadOS Safari reports "Macintosh" in UA but has touch points > 1
  if (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) {
    return false;
  }

  return /windows|macintosh|mac os x|linux|cros/i.test(ua);
}

/**
 * Requests current browser geolocation with a bounded timeout.
 * Returns null if geolocation is unsupported, denied, or times out.
 */
export function getBrowserLocation(timeoutMs = 8000): Promise<BrowserCoordinates | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: pos.coords.accuracy,
        });
      },
      () => resolve(null),
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      }
    );
  });
}
