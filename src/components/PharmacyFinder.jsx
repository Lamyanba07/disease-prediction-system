
import "./PharmacyFinder.css";
import React, { useState } from "react";

const OVERPASS_URLS = [
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

const OVERPASS_TIMEOUT_MS = 9000;
const ADDRESS_TIMEOUT_MS = 12000;
const SEARCH_RADIUS_METERS = 5000;

function getDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchWithTimeout(
  url,
  options = {},
  timeoutMs = ADDRESS_TIMEOUT_MS
) {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    timeoutMs
  );

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

function getHost(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "map provider";
  }
}

async function fetchPharmacyData(query) {
  const errors = [];

  // Try each Overpass provider in sequence.
  // A timeout or HTTP error moves to the next provider.
  for (const endpoint of OVERPASS_URLS) {
    const host = getHost(endpoint);

    try {
      const response = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/x-www-form-urlencoded;charset=UTF-8",
            Accept: "application/json",
          },
          body: new URLSearchParams({
            data: query,
          }).toString(),
        },
        OVERPASS_TIMEOUT_MS
      );

      if (!response.ok) {
        errors.push(`${host}: HTTP ${response.status}`);
        continue;
      }

      let data;

      try {
        data = await response.json();
      } catch {
        errors.push(`${host}: invalid JSON response`);
        continue;
      }

      if (!data || !Array.isArray(data.elements)) {
        errors.push(`${host}: unexpected response`);
        continue;
      }

      return data;
    } catch (err) {
      errors.push(
        err?.name === "AbortError"
          ? `${host}: timed out`
          : `${host}: network/CORS request failed`
      );
    }
  }

  const detail = errors.length
    ? ` (${errors.join("; ")})`
    : "";

  throw new Error(
    "Pharmacy map services are temporarily unavailable. " +
      "Please try again shortly." +
      detail
  );
}

function buildOverpassQuery(lat, lon) {
  return `
    [out:json][timeout:15];
    (
      node["amenity"="pharmacy"](
        around:${SEARCH_RADIUS_METERS},${lat},${lon}
      );
      way["amenity"="pharmacy"](
        around:${SEARCH_RADIUS_METERS},${lat},${lon}
      );
      relation["amenity"="pharmacy"](
        around:${SEARCH_RADIUS_METERS},${lat},${lon}
      );
    );
    out center tags;
  `;
}

function normalizePharmacy(item, originLat, originLon) {
  const lat = item.lat ?? item.center?.lat;
  const lon = item.lon ?? item.center?.lon;

  if (lat == null || lon == null) {
    return null;
  }

  const tags = item.tags || {};

  return {
    id: `${item.type}-${item.id}`,
    name: tags.name || tags["name:en"] || "Unnamed pharmacy",

    address: [
      tags["addr:housenumber"],
      tags["addr:street"],
      tags["addr:suburb"],
      tags["addr:city"] ||
        tags["addr:town"] ||
        tags["addr:village"],
    ]
      .filter(Boolean)
      .join(", "),

    lat,
    lon,

    distance: getDistanceKm(
      originLat,
      originLon,
      lat,
      lon
    ),

    openingHours: tags.opening_hours || null,

    phone:
      tags.phone ||
      tags["contact:phone"] ||
      null,
  };
}

export default function PharmacyFinder() {
  const [location, setLocation] = useState(null);
  const [place, setPlace] = useState("");
  const [pharmacies, setPharmacies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function searchNearby(lat, lon) {
    setLoading(true);
    setError("");
    setSearched(true);
    setLocation({ lat, lon });
    setPharmacies([]);

    try {
      const response = await fetch(
        "http://localhost:5000/api/pharmacies",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ lat, lon }),
        }
      );
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(
          data.error || "Unable to retrieve nearby pharmacies."
        );
      }

      const results = data.elements
        .map((item) =>
          normalizePharmacy(item, lat, lon)
        )
        .filter(Boolean)
        .sort((a, b) => a.distance - b.distance);

      setPharmacies(results);
    } catch (err) {
      setError(
        err?.message ||
          "Couldn't retrieve nearby pharmacies. Please try again later."
      );
    } finally {
      setLoading(false);
    }
  }

  function useMyLocation() {
    setError("");

    if (!navigator.geolocation) {
      setError(
        "Your browser does not support location access."
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        searchNearby(
          coords.latitude,
          coords.longitude
        );
      },

      (err) => {
        setError(
          err.code === 1
            ? "Location permission was denied. Enter a town or address instead."
            : "Couldn't get your location. Please try searching by address."
        );
      },

      {
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 60000,
      }
    );
  }

  async function searchByAddress(event) {
    event.preventDefault();

    const trimmedPlace = place.trim();

    if (!trimmedPlace) {
      setError("Enter a town, area, or address.");
      return;
    }

    setLoading(true);
    setError("");
    setSearched(false);
    setPharmacies([]);

    try {
      const url = new URL(NOMINATIM_URL);

      url.search = new URLSearchParams({
        q: trimmedPlace,
        format: "jsonv2",
        limit: "1",
      }).toString();

      const response = await fetchWithTimeout(
        url.toString(),
        {},
        ADDRESS_TIMEOUT_MS
      );

      if (!response.ok) {
        throw new Error(
          `The address search service returned HTTP ${response.status}. Please try again.`
        );
      }

      const results = await response.json();

      if (
        !Array.isArray(results) ||
        results.length === 0
      ) {
        throw new Error(
          "Couldn't find that location. Try a nearby town or area."
        );
      }

      // searchNearby manages loading and error state
      // after the address has been resolved.
      await searchNearby(
        Number(results[0].lat),
        Number(results[0].lon)
      );
    } catch (err) {
      setError(
        err?.name === "AbortError"
          ? "Address search timed out. Please try again."
          : err?.message ||
              "Couldn't find that location."
      );

      setLoading(false);
    }
  }

  return (
    <section className="pharmacy-finder">
      <div className="pharmacy-heading">
        <p className="pharmacy-eyebrow">
          CARE NEAR YOU
        </p>

        <h2>Find a nearby pharmacy</h2>

        <p>
          Find mapped pharmacies within 5 km of your
          selected location. Listings depend on available
          map data.
        </p>
      </div>

      <button
        type="button"
        className="pharmacy-location-button"
        onClick={useMyLocation}
        disabled={loading}
      >
        {loading
          ? "Searching…"
          : "⌖ Use my location"}
      </button>

      <form
        className="pharmacy-search-form"
        onSubmit={searchByAddress}
      >
        <input
          type="text"
          value={place}
          onChange={(event) =>
            setPlace(event.target.value)
          }
          placeholder="Enter town, area, or address"
          aria-label="Search location"
          disabled={loading}
        />

        <button type="submit" disabled={loading}>
          Search
        </button>
      </form>

      {error && (
        <p className="pharmacy-error" role="alert">
          {error}
        </p>
      )}

      {loading && (
        <p
          className="pharmacy-status"
          role="status"
        >
          Looking for nearby pharmacies… Public map
          servers may be busy.
        </p>
      )}

      {!loading &&
        searched &&
        pharmacies.length === 0 &&
        !error && (
          <p className="pharmacy-status">
            No mapped pharmacies were found within 5 km.
            Try another location.
          </p>
        )}

      {!loading && pharmacies.length > 0 && (
        <>
          <p className="pharmacy-results-count">
            {pharmacies.length} mapped{" "}
            {pharmacies.length === 1
              ? "pharmacy"
              : "pharmacies"}{" "}
            found
          </p>

          <div className="pharmacy-results">
            {pharmacies.map((pharmacy) => (
              <article
                className="pharmacy-card"
                key={pharmacy.id}
              >
                <div className="pharmacy-card-top">
                  <div
                    className="pharmacy-icon"
                    aria-hidden="true"
                  >
                    ✚
                  </div>

                  <div className="pharmacy-card-info">
                    <h3>{pharmacy.name}</h3>

                    <p>
                      {pharmacy.address ||
                        "Address not listed"}
                    </p>
                  </div>

                  <span className="pharmacy-distance">
                    {pharmacy.distance.toFixed(1)} km
                  </span>
                </div>

                <p className="pharmacy-hours">
                  {pharmacy.openingHours
                    ? `Listed hours: ${pharmacy.openingHours}`
                    : "Opening hours not listed"}
                </p>

                <div className="pharmacy-card-actions">
                  {pharmacy.phone && (
                    <a href={`tel:${pharmacy.phone}`}>
                      Call pharmacy
                    </a>
                  )}

                  <a
                    href={`https://www.openstreetmap.org/directions?from=${location.lat},${location.lon}&to=${pharmacy.lat},${pharmacy.lon}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Get directions ↗
                  </a>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <p className="pharmacy-disclaimer">
        Pharmacy listings and opening hours may be
        incomplete or outdated. Call ahead to confirm
        availability. This feature does not recommend
        or prescribe medicines.
      </p>
    </section>
  );
}
