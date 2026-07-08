import geoip from 'geoip-lite';

export interface GeoResult {
  country?: string;
  region?: string;
  city?: string;
}

export type GeoResolver = (ip: string) => GeoResult | null;

export const createGeoResolver = (): GeoResolver => (ip: string) => {
  try {
    const lookup = geoip.lookup(ip);
    if (!lookup) {
      return null;
    }
    return {
      country: lookup.country || undefined,
      region: lookup.region || undefined,
      city: lookup.city || undefined,
    };
  } catch {
    return null;
  }
};
