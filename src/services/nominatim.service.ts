export interface GeocodingResult {
  label: string;
  coordinates: [number, number];
}

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';
const APP_USER_AGENT = 'EA-Activities-ReactNative/1.0';
let lastRequestAt = 0;
let requestQueue: Promise<void> = Promise.resolve();

async function waitForRequestSlot(signal?: AbortSignal): Promise<void> {
  let release!: () => void;
  const previous = requestQueue;
  requestQueue = new Promise<void>((resolve) => { release = resolve; });
  await previous;
  try {
    const delay = Math.max(0, 1100 - (Date.now() - lastRequestAt));
    if (delay) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, delay);
        signal?.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new DOMException('La búsqueda se canceló.', 'AbortError'));
        }, { once: true });
      });
    }
    if (signal?.aborted) throw new DOMException('La búsqueda se canceló.', 'AbortError');
    lastRequestAt = Date.now();
  } finally {
    release();
  }
}

async function requestNominatim(path: string, signal?: AbortSignal): Promise<Response> {
  await waitForRequestSlot(signal);
  const response = await fetch(`${NOMINATIM_URL}${path}`, {
    signal,
    headers: {
      Accept: 'application/json',
      'Accept-Language': 'es',
      // React Native sends this header. Browsers reserve User-Agent and keep their
      // own value; production web deployments should proxy this request server-side.
      'User-Agent': APP_USER_AGENT,
    },
  });
  if (!response.ok) throw new Error(`Nominatim respondió con estado ${response.status}.`);
  return response;
}

export async function searchAddress(query: string, signal?: AbortSignal): Promise<GeocodingResult[]> {
  const value = query.trim();
  if (value.length < 3) return [];
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    try {
      const response = await fetch(`https://photon.komoot.io/api/?${new URLSearchParams({ q: value, limit: '5' })}`, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (response.ok) {
        const payload = await response.json() as { features?: Array<{ geometry?: { coordinates?: unknown }; properties?: Record<string, unknown> }> };
        const results = (payload.features ?? []).flatMap((feature) => {
          const coordinates = feature.geometry?.coordinates;
          if (!Array.isArray(coordinates) || !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1])) return [];
          const properties = feature.properties ?? {};
          const street = [properties.street, properties.housenumber].filter((part) => typeof part === 'string' && part.trim()).join(' ');
          const label = [street, properties.name, properties.city ?? properties.locality, properties.state, properties.country].filter((part) => typeof part === 'string' && part.trim()).filter((part, index, list) => list.indexOf(part) === index).join(', ');
          if (!label) return [];
          return [{ label, coordinates: [Number(coordinates[0]), Number(coordinates[1])] as [number, number] }];
        });
        if (results.length) return results;
      }
    } finally { clearTimeout(timeout); signal?.removeEventListener('abort', abort); }
  } catch (error) {
    if (signal?.aborted) throw error;
  }
  const params = new URLSearchParams({ q: value, format: 'jsonv2', limit: '5', addressdetails: '1' });
  const response = await requestNominatim(`/search?${params.toString()}`, signal);
  const results = await response.json() as Array<{ display_name?: unknown; lon?: unknown; lat?: unknown }>;
  return results.flatMap((item) => {
    if (typeof item.display_name !== 'string' || typeof item.lon !== 'string' || typeof item.lat !== 'string') return [];
    const longitude = Number(item.lon);
    const latitude = Number(item.lat);
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return [];
    return [{ label: item.display_name, coordinates: [longitude, latitude] as [number, number] }];
  });
}

export async function reverseGeocode(longitude: number, latitude: number, signal?: AbortSignal): Promise<string> {
  const params = new URLSearchParams({ lon: String(longitude), lat: String(latitude), format: 'jsonv2', addressdetails: '1' });
  const response = await requestNominatim(`/reverse?${params.toString()}`, signal);
  const result = await response.json() as { display_name?: unknown };
  if (typeof result.display_name !== 'string' || !result.display_name.trim()) {
    throw new Error('Nominatim no encontró una dirección para ese punto.');
  }
  return result.display_name;
}
