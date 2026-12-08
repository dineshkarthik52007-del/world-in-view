
import { useEffect, useRef, useState } from 'react'
import { Cartesian3, Color } from 'cesium'

type WeatherCity = {
  id: string
  name: string
  country: string
  latitude: number
  longitude: number
}

type WeatherObservation = WeatherCity & {
  temperature: number
  feelsLike: number
  humidity: number
  precipitation: number
  rain: number
  showers: number
  windSpeed: number
  windDirection: number
  windGusts: number
  cloudCover: number
  pressure: number
  weatherCode: number
  validTime: string
  timezone: string
}

type Props = {
  viewerRef: any
}

const WEATHER_CITIES: WeatherCity[] = [
  { id: 'chennai', name: 'Chennai', country: 'India', latitude: 13.0827, longitude: 80.2707 },
  { id: 'delhi', name: 'New Delhi', country: 'India', latitude: 28.6139, longitude: 77.2090 },
  { id: 'mumbai', name: 'Mumbai', country: 'India', latitude: 19.0760, longitude: 72.8777 },
  { id: 'kolkata', name: 'Kolkata', country: 'India', latitude: 22.5726, longitude: 88.3639 },
  { id: 'london', name: 'London', country: 'United Kingdom', latitude: 51.5072, longitude: -0.1276 },
  { id: 'paris', name: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522 },
  { id: 'moscow', name: 'Moscow', country: 'Russia', latitude: 55.7558, longitude: 37.6173 },
  { id: 'cairo', name: 'Cairo', country: 'Egypt', latitude: 30.0444, longitude: 31.2357 },
  { id: 'nairobi', name: 'Nairobi', country: 'Kenya', latitude: -1.2921, longitude: 36.8219 },
  { id: 'capetown', name: 'Cape Town', country: 'South Africa', latitude: -33.9249, longitude: 18.4241 },
  { id: 'newyork', name: 'New York', country: 'USA', latitude: 40.7128, longitude: -74.0060 },
  { id: 'toronto', name: 'Toronto', country: 'Canada', latitude: 43.6532, longitude: -79.3832 },
  { id: 'mexico', name: 'Mexico City', country: 'Mexico', latitude: 19.4326, longitude: -99.1332 },
  { id: 'saopaulo', name: 'São Paulo', country: 'Brazil', latitude: -23.5505, longitude: -46.6333 },
  { id: 'sydney', name: 'Sydney', country: 'Australia', latitude: -33.8688, longitude: 151.2093 },
  { id: 'tokyo', name: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503 },
  { id: 'singapore', name: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198 },
  { id: 'jakarta', name: 'Jakarta', country: 'Indonesia', latitude: -6.2088, longitude: 106.8456 },
  { id: 'dubai', name: 'Dubai', country: 'UAE', latitude: 25.2048, longitude: 55.2708 },
  { id: 'seoul', name: 'Seoul', country: 'South Korea', latitude: 37.5665, longitude: 126.9780 },
]

const REFRESH_INTERVAL = 15 * 60 * 1000

function weatherDescription(code: number) {
  if (code === 0) return 'Clear sky'
  if (code === 1) return 'Mainly clear'
  if (code === 2) return 'Partly cloudy'
  if (code === 3) return 'Overcast'
  if (code === 45 || code === 48) return 'Fog'
  if (code >= 51 && code <= 57) return 'Drizzle'
  if (code >= 61 && code <= 67) return 'Rain'
  if (code >= 71 && code <= 77) return 'Snow'
  if (code >= 80 && code <= 82) return 'Rain showers'
  if (code >= 85 && code <= 86) return 'Snow showers'
  if (code >= 95) return 'Thunderstorm'
  return 'Conditions unavailable'
}

function weatherColor(code: number) {
  if (code >= 95) return Color.RED
  if (code >= 80 && code <= 82) return Color.BLUE
  if (code >= 61 && code <= 67) return Color.CYAN
  if (code >= 71 && code <= 86) return Color.WHITE
  if (code >= 45 && code <= 57) return Color.GRAY
  if (code <= 1) return Color.YELLOW
  return Color.ORANGE
}

function WeatherMonitoring({ viewerRef }: Props) {
  const [weather, setWeather] = useState<WeatherObservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastChecked, setLastChecked] = useState<number | null>(null)
  const [showMarkers, setShowMarkers] = useState(true)

  const markerIds = useRef<string[]>([])
  const fetching = useRef(false)

  const loadWeather = async () => {
    if (fetching.current) return
    fetching.current = true

    try {
      const params = new URLSearchParams({
        latitude: WEATHER_CITIES.map(city => city.latitude).join(','),
        longitude: WEATHER_CITIES.map(city => city.longitude).join(','),
        current: [
          'temperature_2m',
          'relative_humidity_2m',
          'apparent_temperature',
          'precipitation',
          'rain',
          'showers',
          'weather_code',
          'wind_speed_10m',
          'wind_direction_10m',
          'wind_gusts_10m',
          'cloud_cover',
          'pressure_msl',
        ].join(','),
        timezone: 'auto',
        wind_speed_unit: 'kmh',
      })

      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
        { cache: 'no-store' },
      )

      if (!response.ok) {
        throw new Error(`Weather API returned HTTP ${response.status}`)
      }

      const payload = await response.json()
      const records = Array.isArray(payload) ? payload : [payload]

      const observations: WeatherObservation[] = WEATHER_CITIES.flatMap(
        (city, index) => {
          const record = records[index]
          const current = record?.current

          if (!current) return []

          return [{
            ...city,
            temperature: Number(current.temperature_2m),
            feelsLike: Number(current.apparent_temperature),
            humidity: Number(current.relative_humidity_2m),
            precipitation: Number(current.precipitation),
            rain: Number(current.rain),
            showers: Number(current.showers),
            windSpeed: Number(current.wind_speed_10m),
            windDirection: Number(current.wind_direction_10m),
            windGusts: Number(current.wind_gusts_10m),
            cloudCover: Number(current.cloud_cover),
            pressure: Number(current.pressure_msl),
            weatherCode: Number(current.weather_code),
            validTime: String(current.time || ''),
            timezone: String(record.timezone || 'UTC'),
          }]
        },
      )

      if (observations.length === 0) {
        throw new Error('No weather observations were returned.')
      }

      setWeather(observations)
      setLastChecked(Date.now())
      setError('')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to retrieve weather data.',
      )
    } finally {
      setLoading(false)
      fetching.current = false
    }
  }

  useEffect(() => {
    loadWeather()
    const interval = window.setInterval(loadWeather, REFRESH_INTERVAL)

    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    const syncMarkers = () => {
      const viewer = viewerRef.current?.cesiumElement

      if (!viewer || viewer.isDestroyed()) return

      markerIds.current.forEach(id => viewer.entities.removeById(id))
      markerIds.current = []

      if (!showMarkers) return

      weather.forEach(city => {
        const id = `weather-${city.id}`

        viewer.entities.add({
          id,
          name: `${city.name} weather`,
          description: `
            <h3>${city.name}, ${city.country}</h3>
            <p><b>Conditions:</b> ${weatherDescription(city.weatherCode)}</p>
            <p><b>Temperature:</b> ${city.temperature} °C</p>
            <p><b>Feels like:</b> ${city.feelsLike} °C</p>
            <p><b>Humidity:</b> ${city.humidity}%</p>
            <p><b>Rain:</b> ${city.rain} mm</p>
            <p><b>Precipitation:</b> ${city.precipitation} mm</p>
            <p><b>Wind:</b> ${city.windSpeed} km/h</p>
            <p><b>Wind gusts:</b> ${city.windGusts} km/h</p>
            <p><b>Cloud cover:</b> ${city.cloudCover}%</p>
            <p><b>Pressure:</b> ${city.pressure} hPa</p>
            <p><b>Data time:</b> ${city.validTime} (${city.timezone})</p>
            <p><b>Source:</b> Open-Meteo</p>
          `,
          position: Cartesian3.fromDegrees(
            city.longitude,
            city.latitude,
          ),
          point: {
            pixelSize: 12,
            color: weatherColor(city.weatherCode),
            outlineColor: Color.WHITE,
            outlineWidth: 2,
          },
        })

        markerIds.current.push(id)
      })
    }

    let timer: number | undefined
    let attempts = 0

    const waitForViewer = () => {
      const viewer = viewerRef.current?.cesiumElement

      if (!viewer || viewer.isDestroyed()) {
        attempts += 1
        if (attempts < 30) {
          timer = window.setTimeout(waitForViewer, 500)
        }
        return
      }

      syncMarkers()
    }

    waitForViewer()

    return () => {
      if (timer !== undefined) window.clearTimeout(timer)

      const viewer = viewerRef.current?.cesiumElement
      if (viewer && !viewer.isDestroyed()) {
        markerIds.current.forEach(id => viewer.entities.removeById(id))
      }
      markerIds.current = []
    }
  }, [weather, showMarkers, viewerRef])

  const thunderstormCount = weather.filter(
    city => city.weatherCode >= 95,
  ).length

  const rainCount = weather.filter(
    city => city.precipitation > 0,
  ).length

  const strongWindCount = weather.filter(
    city => city.windSpeed >= 50,
  ).length

  const panelStyle: React.CSSProperties = {
    background: '#101d30',
    border: '1px solid #38516f',
    borderRadius: 10,
    padding: 13,
    marginBottom: 14,
    color: '#ffffff',
  }

  const smallButton: React.CSSProperties = {
    background: '#1d4ed8',
    border: '1px solid #3b82f6',
    borderRadius: 6,
    color: 'white',
    padding: '7px 10px',
    cursor: 'pointer',
    fontSize: 11,
    fontWeight: 700,
  }

  return (
    <section style={panelStyle}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
      }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 14 }}>
            🌦️ GLOBAL WEATHER MONITORING
          </div>
          <div style={{ color: '#9fb1cc', fontSize: 10, marginTop: 4 }}>
            Open-Meteo · Current model conditions
          </div>
        </div>

        <button
          style={smallButton}
          onClick={() => loadWeather()}
          disabled={loading}
        >
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      <div style={{
        display: 'flex',
        gap: 7,
        flexWrap: 'wrap',
        marginTop: 12,
      }}>
        <div style={statStyle}>
          <strong>{weather.length}</strong>
          <span>Locations</span>
        </div>
        <div style={statStyle}>
          <strong>{rainCount}</strong>
          <span>Rain reported</span>
        </div>
        <div style={statStyle}>
          <strong>{strongWindCount}</strong>
          <span>Wind ≥ 50 km/h</span>
        </div>
        <div style={statStyle}>
          <strong>{thunderstormCount}</strong>
          <span>Thunderstorms</span>
        </div>
      </div>

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 12,
        gap: 8,
      }}>
        <strong style={{ fontSize: 12 }}>Weather map markers</strong>
        <button
          style={smallButton}
          onClick={() => setShowMarkers(value => !value)}
        >
          {showMarkers ? 'Hide markers' : 'Show markers'}
        </button>
      </div>

      {loading && weather.length === 0 && (
        <p style={statusStyle}>Retrieving global weather conditions...</p>
      )}

      {error && (
        <p style={{ ...statusStyle, color: '#fca5a5' }}>
          {error}
        </p>
      )}

      {weather.map(city => (
        <button
          key={city.id}
          onClick={() => {
            const viewer = viewerRef.current?.cesiumElement
            if (!viewer || viewer.isDestroyed()) return

            viewer.camera.flyTo({
              destination: Cartesian3.fromDegrees(
                city.longitude,
                city.latitude,
                700000,
              ),
              duration: 2,
            })
          }}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            width: '100%',
            gap: 8,
            padding: '9px 4px',
            background: 'transparent',
            border: 'none',
            borderBottom: '1px solid #263650',
            color: 'white',
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <span style={{ minWidth: 0 }}>
            <strong style={{ display: 'block', fontSize: 12 }}>
              {city.name}
            </strong>
            <span style={{ color: '#9fb1cc', fontSize: 10 }}>
              {city.country} · {weatherDescription(city.weatherCode)}
            </span>
            <span style={{ display: 'block', color: '#9fb1cc', fontSize: 10 }}>
              Wind {city.windSpeed} km/h · Rain {city.rain} mm
            </span>
          </span>
          <strong style={{
            fontSize: 17,
            whiteSpace: 'nowrap',
            color: '#93c5fd',
          }}>
            {city.temperature.toFixed(1)}°C
          </strong>
        </button>
      ))}

      <div style={{
        color: '#9fb1cc',
        fontSize: 10,
        lineHeight: 1.6,
        marginTop: 12,
      }}>
        Last checked: {lastChecked
          ? new Date(lastChecked).toLocaleString()
          : 'Waiting for data'}
        <br />
        Automatic refresh check: every 15 minutes.
        <br />
        Source data time is shown in each city's marker details.
        <br />
        Coverage: 20 selected global cities, not a complete global weather radar.
        <br />
        Current conditions are model-based; local observations and warning coverage vary.
        <br />
        Source: Open-Meteo · open-meteo.com
      </div>
    </section>
  )
}

const statStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  flex: '1 1 42%',
  minWidth: 65,
  background: '#172b45',
  padding: 8,
  borderRadius: 7,
  gap: 3,
}

const statusStyle: React.CSSProperties = {
  color: '#93c5fd',
  fontSize: 11,
  lineHeight: 1.5,
}

export default WeatherMonitoring
