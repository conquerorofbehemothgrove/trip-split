const CITY_COORDS: Record<string, [number, number]> = {
  delhi: [28.6139, 77.209],
  "new delhi": [28.6139, 77.209],
  jaipur: [26.9124, 75.7873],
  ajmer: [26.4499, 74.6399],
  pushkar: [26.4897, 74.5511],
  udaipur: [24.5854, 73.7125],
  jodhpur: [26.2389, 73.0243],
  jaisalmer: [26.9157, 70.9083],
  chandigarh: [30.7333, 76.7794],
  shimla: [31.1048, 77.1734],
  manali: [32.2432, 77.1892],
  kasol: [32.01, 77.315],
  dharamshala: [32.219, 76.3234],
  mumbai: [19.076, 72.8777],
  pune: [18.5204, 73.8567],
  goa: [15.2993, 74.124],
  panaji: [15.4909, 73.8278],
  gokarna: [14.5479, 74.3188],
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  patna: [25.5941, 85.1376],
  varanasi: [25.3176, 82.9739],
  rishikesh: [30.0869, 78.2676],
  agra: [27.1767, 78.0081],
  kolkata: [22.5726, 88.3639],
  darjeeling: [27.041, 88.2663],
  gangtok: [27.3389, 88.6065],
  leh: [34.1526, 77.5771],
  kochi: [9.9312, 76.2673],
  munnar: [10.0889, 77.0595],
};

export async function geocodePlace(
  place: string,
): Promise<{ lat: number; lng: number } | null> {
  const key = place.trim().toLowerCase();
  if (CITY_COORDS[key]) {
    return { lat: CITY_COORDS[key][0], lng: CITY_COORDS[key][1] };
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(place)}`,
      { headers: { "Accept-Language": "en" } },
    );
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    }
  } catch {
    // Graceful fallback
  }
  return null;
}
