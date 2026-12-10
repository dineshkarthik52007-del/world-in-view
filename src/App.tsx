import SpaceSatelliteMonitoring from './SpaceSatelliteMonitoring'
import NaturalDisasterMonitoring from './NaturalDisasterMonitoring'
import FloodMonitoring from './FloodMonitoring'
import WildfireMonitoring from './WildfireMonitoring'
import TsunamiMonitoring from './TsunamiMonitoring'
import CycloneMonitoring from './CycloneMonitoring'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  UrlTemplateImageryProvider,
  Credit,
  Cartesian3,
  Rectangle,
  Color,
} from 'cesium'
import { Viewer, ImageryLayer, Entity } from 'resium'
import 'cesium/Build/Cesium/Widgets/widgets.css'

type LocationResult = {
  id: string
  name: string
  type: string
  lat: number
  lon: number
  extent?: [number, number, number, number]
  details: string
}

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] }
  properties?: {
    name?: string
    country?: string
    state?: string
    county?: string
    city?: string
    district?: string
    type?: string
    osm_key?: string
    osm_value?: string
    extent?: [number, number, number, number]
  }
}

type Earthquake = {
  id: string
  magnitude: number | null
  place: string
  time: number
  updated: number
  longitude: number
  latitude: number
  depth: number
  url: string
  tsunami: number
  alert: string | null
}

type USGSFeature = {
  id: string
  geometry?: { coordinates?: [number, number, number] }
  properties?: {
    mag?: number | null
    place?: string
    time?: number
    updated?: number
    url?: string
    tsunami?: number
    alert?: string | null
  }
}

type USGSFeed = {
  metadata?: { generated?: number; count?: number }
  features?: USGSFeature[]
}

type Volcano = {
  id: string
  name: string
  country: string
  type: string
  lastEruption: string
  elevation: number | null
  longitude: number
  latitude: number
}

type VolcanoFeature = {
  id?: string
  geometry?: { coordinates?: number[] }
  properties?: Record<string, unknown>
}

type VolcanoFeed = {
  features?: VolcanoFeature[]
}

type VolcanicActivity = {
  id: string
  title: string
  name: string
  country: string
  category: 'New eruptive activity' | 'Continuing eruptive activity' | 'Other report'
  description: string
  source: string
  reportPeriod: string
  publishedAt: number | null
  latitude: number
  longitude: number
  link: string
}

type ActivityFeed = {
  title: string
  publishedAt: number | null
  retrievedAt: number
  events: VolcanicActivity[]
}

type USGSVolcanoAlert = {
  obs_fullname: string
  obs_abbr: string
  volcano_name: string
  vnum: string
  notice_type_cd: string
  notice_identifier: string
  sent_utc: string
  sent_unixtime: number
  color_code: string
  alert_level: string
  notice_url: string
  notice_data: string
}

type USGSAlertWithLocation = USGSVolcanoAlert & {
  latitude: number | null
  longitude: number | null
}

type WeatherCurrent = {
  time: string
  temperature_2m: number
  relative_humidity_2m: number
  apparent_temperature: number
  precipitation: number
  rain: number
  showers: number
  snowfall: number
  weather_code: number
  wind_speed_10m: number
  wind_direction_10m: number
}

type WeatherLocation = {
  id: string
  name: string
  country: string
  latitude: number
  longitude: number
}

type WeatherPoint = {
  id: string
  name: string
  country: string
  latitude: number
  longitude: number
  current: WeatherCurrent
  isSelected: boolean
}

type OpenMeteoRecord = {
  current?: Partial<WeatherCurrent>
  latitude?: number
  longitude?: number
}

const EARTHQUAKE_FEED =
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson'
const VOLCANO_FEED = '/world-in-view/data/volcanoes.geojson'
const ACTIVITY_FEED = '/world-in-view/data/volcanic_activity.xml'
const USGS_VOLCANO_ALERT_FEED =
  '/world-in-view/data/current_volcano_alerts.json'

const WEATHER_FEED = 'https://api.open-meteo.com/v1/forecast'

const REFRESH_INTERVAL = 60000
const VOLCANO_REFRESH_INTERVAL = 86400000
const ACTIVITY_REFRESH_INTERVAL = 21600000
const USGS_ALERT_REFRESH_INTERVAL = 300000
const WEATHER_REFRESH_INTERVAL = 600000
const ALERT_MAGNITUDE = 5

// 50 named monitoring locations distributed across all inhabited continents.
const WEATHER_LOCATIONS: WeatherLocation[] = [
  { id: 'chennai', name: 'Chennai', country: 'India', latitude: 13.0827, longitude: 80.2707 },
  { id: 'tiruchirappalli', name: 'Tiruchirappalli', country: 'India', latitude: 10.7905, longitude: 78.7047 },
  { id: 'new-delhi', name: 'New Delhi', country: 'India', latitude: 28.6139, longitude: 77.209 },
  { id: 'mumbai', name: 'Mumbai', country: 'India', latitude: 19.076, longitude: 72.8777 },
  { id: 'kolkata', name: 'Kolkata', country: 'India', latitude: 22.5726, longitude: 88.3639 },
  { id: 'bengaluru', name: 'Bengaluru', country: 'India', latitude: 12.9716, longitude: 77.5946 },
  { id: 'hyderabad', name: 'Hyderabad', country: 'India', latitude: 17.385, longitude: 78.4867 },
  { id: 'jaipur', name: 'Jaipur', country: 'India', latitude: 26.9124, longitude: 75.7873 },
  { id: 'dhaka', name: 'Dhaka', country: 'Bangladesh', latitude: 23.8103, longitude: 90.4125 },
  { id: 'karachi', name: 'Karachi', country: 'Pakistan', latitude: 24.8607, longitude: 67.0011 },
  { id: 'kathmandu', name: 'Kathmandu', country: 'Nepal', latitude: 27.7172, longitude: 85.324 },
  { id: 'colombo', name: 'Colombo', country: 'Sri Lanka', latitude: 6.9271, longitude: 79.8612 },
  { id: 'bangkok', name: 'Bangkok', country: 'Thailand', latitude: 13.7563, longitude: 100.5018 },
  { id: 'singapore', name: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198 },
  { id: 'jakarta', name: 'Jakarta', country: 'Indonesia', latitude: -6.2088, longitude: 106.8456 },
  { id: 'kuala-lumpur', name: 'Kuala Lumpur', country: 'Malaysia', latitude: 3.139, longitude: 101.6869 },
  { id: 'manila', name: 'Manila', country: 'Philippines', latitude: 14.5995, longitude: 120.9842 },
  { id: 'hanoi', name: 'Hanoi', country: 'Vietnam', latitude: 21.0278, longitude: 105.8342 },
  { id: 'beijing', name: 'Beijing', country: 'China', latitude: 39.9042, longitude: 116.4074 },
  { id: 'tokyo', name: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503 },
  { id: 'seoul', name: 'Seoul', country: 'South Korea', latitude: 37.5665, longitude: 126.978 },
  { id: 'riyadh', name: 'Riyadh', country: 'Saudi Arabia', latitude: 24.7136, longitude: 46.6753 },
  { id: 'dubai', name: 'Dubai', country: 'UAE', latitude: 25.2048, longitude: 55.2708 },
  { id: 'tehran', name: 'Tehran', country: 'Iran', latitude: 35.6892, longitude: 51.389 },
  { id: 'istanbul', name: 'Istanbul', country: 'Turkey', latitude: 41.0082, longitude: 28.9784 },
  { id: 'cairo', name: 'Cairo', country: 'Egypt', latitude: 30.0444, longitude: 31.2357 },
  { id: 'nairobi', name: 'Nairobi', country: 'Kenya', latitude: -1.2921, longitude: 36.8219 },
  { id: 'addis-ababa', name: 'Addis Ababa', country: 'Ethiopia', latitude: 8.9806, longitude: 38.7578 },
  { id: 'lagos', name: 'Lagos', country: 'Nigeria', latitude: 6.5244, longitude: 3.3792 },
  { id: 'cape-town', name: 'Cape Town', country: 'South Africa', latitude: -33.9249, longitude: 18.4241 },
  { id: 'london', name: 'London', country: 'United Kingdom', latitude: 51.5072, longitude: -0.1276 },
  { id: 'paris', name: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522 },
  { id: 'berlin', name: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.405 },
  { id: 'madrid', name: 'Madrid', country: 'Spain', latitude: 40.4168, longitude: -3.7038 },
  { id: 'rome', name: 'Rome', country: 'Italy', latitude: 41.9028, longitude: 12.4964 },
  { id: 'amsterdam', name: 'Amsterdam', country: 'Netherlands', latitude: 52.3676, longitude: 4.9041 },
  { id: 'moscow', name: 'Moscow', country: 'Russia', latitude: 55.7558, longitude: 37.6173 },
  { id: 'reykjavik', name: 'Reykjavik', country: 'Iceland', latitude: 64.1466, longitude: -21.9426 },
  { id: 'new-york', name: 'New York', country: 'USA', latitude: 40.7128, longitude: -74.006 },
  { id: 'toronto', name: 'Toronto', country: 'Canada', latitude: 43.6532, longitude: -79.3832 },
  { id: 'mexico-city', name: 'Mexico City', country: 'Mexico', latitude: 19.4326, longitude: -99.1332 },
  { id: 'los-angeles', name: 'Los Angeles', country: 'USA', latitude: 34.0522, longitude: -118.2437 },
  { id: 'vancouver', name: 'Vancouver', country: 'Canada', latitude: 49.2827, longitude: -123.1207 },
  { id: 'sao-paulo', name: 'São Paulo', country: 'Brazil', latitude: -23.5505, longitude: -46.6333 },
  { id: 'rio-de-janeiro', name: 'Rio de Janeiro', country: 'Brazil', latitude: -22.9068, longitude: -43.1729 },
  { id: 'buenos-aires', name: 'Buenos Aires', country: 'Argentina', latitude: -34.6037, longitude: -58.3816 },
  { id: 'santiago', name: 'Santiago', country: 'Chile', latitude: -33.4489, longitude: -70.6693 },
  { id: 'lima', name: 'Lima', country: 'Peru', latitude: -12.0464, longitude: -77.0428 },
  { id: 'sydney', name: 'Sydney', country: 'Australia', latitude: -33.8688, longitude: 151.2093 },
  { id: 'auckland', name: 'Auckland', country: 'New Zealand', latitude: -36.8509, longitude: 174.7645 },
] as const

const continents: LocationResult[] = [
  { id: 'asia', name: 'Asia', type: 'Continent', lat: 34, lon: 100, details: 'Asia' },
  { id: 'africa', name: 'Africa', type: 'Continent', lat: 0, lon: 20, details: 'Africa' },
  { id: 'europe', name: 'Europe', type: 'Continent', lat: 52, lon: 15, details: 'Europe' },
  { id: 'north-america', name: 'North America', type: 'Continent', lat: 45, lon: -100, details: 'North America' },
  { id: 'south-america', name: 'South America', type: 'Continent', lat: -15, lon: -60, details: 'South America' },
  { id: 'australia', name: 'Australia', type: 'Continent', lat: -25, lon: 135, details: 'Australia' },
  { id: 'antarctica', name: 'Antarctica', type: 'Continent', lat: -82, lon: 0, details: 'Antarctica' },
]

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function getLocationType(properties: NonNullable<PhotonFeature['properties']>) {
  const value = `${properties.type || ''} ${properties.osm_value || ''}`.toLowerCase()
  if (value.includes('country')) return 'Country'
  if (value.includes('state') || value.includes('province')) return 'State / Province'
  if (value.includes('county') || value.includes('district')) return 'District / County'
  if (value.includes('city')) return 'City'
  if (value.includes('town')) return 'Town'
  if (value.includes('village')) return 'Village'
  return properties.type
    ? properties.type.charAt(0).toUpperCase() + properties.type.slice(1)
    : 'Location'
}

function getMagnitudeColor(magnitude: number | null) {
  if (magnitude === null) return Color.GRAY
  if (magnitude >= 5) return Color.RED
  if (magnitude >= 3) return Color.ORANGE
  if (magnitude >= 1) return Color.YELLOW
  return Color.LIME
}

function getMagnitudeSize(magnitude: number | null) {
  if (magnitude === null) return 7
  return Math.max(7, Math.min(24, 7 + magnitude * 2.5))
}

function getWeatherDescription(code: number): string {
  const descriptions: Record<number, string> = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    56: 'Light freezing drizzle',
    57: 'Dense freezing drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snowfall',
    73: 'Moderate snowfall',
    75: 'Heavy snowfall',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail',
  }
  return descriptions[code] || 'Weather condition unavailable'
}

function getWeatherColor(temperature: number) {
  if (temperature <= 0) return Color.fromCssColorString('#67e8f9')
  if (temperature <= 10) return Color.fromCssColorString('#60a5fa')
  if (temperature <= 20) return Color.fromCssColorString('#4ade80')
  if (temperature <= 30) return Color.fromCssColorString('#facc15')
  if (temperature <= 38) return Color.fromCssColorString('#fb923c')
  return Color.fromCssColorString('#ef4444')
}

function readVolcanoProperty(
  properties: Record<string, unknown>,
  names: string[],
): unknown {
  for (const name of names) {
    const match = Object.keys(properties).find(
      (key) => key.toLowerCase() === name.toLowerCase(),
    )
    if (match && properties[match] !== null && properties[match] !== undefined) {
      return properties[match]
    }
  }
  return null
}

function normalizeVolcanoName(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function getAlertColor(colorCode: string) {
  switch (colorCode.toUpperCase()) {
    case 'RED': return Color.RED
    case 'ORANGE': return Color.ORANGE
    case 'YELLOW': return Color.YELLOW
    case 'GREEN': return Color.LIME
    default: return Color.GRAY
  }
}

function parseVolcanicActivity(xml: string): ActivityFeed {
  const xmlDocument = new DOMParser().parseFromString(xml, 'application/xml')

  if (xmlDocument.querySelector('parsererror')) {
    throw new Error('The volcanic activity XML is invalid.')
  }

  const channel = xmlDocument.querySelector('channel')
  if (!channel) throw new Error('The activity feed has no channel.')

  const feedTitle =
    channel.querySelector('title')?.textContent?.trim() ||
    'Smithsonian / USGS Weekly Volcanic Activity Report'

  const channelDate = channel.querySelector('pubDate')?.textContent?.trim()
  const publishedAt = channelDate ? Date.parse(channelDate) : NaN

  const events: VolcanicActivity[] = Array.from(
    channel.querySelectorAll('item'),
  ).flatMap((item) => {
    const title = item.querySelector('title')?.textContent?.trim() || ''
    const point = item.getElementsByTagNameNS(
      'http://www.georss.org/georss',
      'point',
    )[0]?.textContent?.trim()

    if (!title || !point) return []

    const coordinates = point.split(/\s+/).map(Number)
    const latitude = coordinates[0]
    const longitude = coordinates[1]

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) return []

    const descriptionHtml = item.querySelector('description')?.textContent || ''
    const descriptionDocument = new DOMParser().parseFromString(
      descriptionHtml,
      'text/html',
    )
    const description = (descriptionDocument.body.textContent || '')
      .replace(/\s+/g, ' ')
      .trim()

    const sourceMatch = description.match(/Sources?:\s*(.*)$/i)
    const source = sourceMatch?.[1]?.trim() || 'Source not specified'
    const descriptionWithoutSource = sourceMatch
      ? description.slice(0, sourceMatch.index).trim()
      : description

    const identity = title.match(/^(.*?)\s*\((.*?)\)\s*-/)
    const name = identity?.[1]?.trim() || title
    const country = identity?.[2]?.trim() || 'Country not specified'

    const category: VolcanicActivity['category'] =
      /new eruptive activity/i.test(title)
        ? 'New eruptive activity'
        : /continuing eruptive activity/i.test(title)
          ? 'Continuing eruptive activity'
          : 'Other report'

    const periodMatch = title.match(/Report for (.*?) -/)
    const rawPublished = item.querySelector('pubDate')?.textContent?.trim()
    const parsedPublished = rawPublished ? Date.parse(rawPublished) : NaN

    const link =
      item.querySelector('guid')?.textContent?.trim() ||
      item.querySelector('link')?.textContent?.trim() ||
      'https://volcano.si.edu/reports_weekly.cfm'

    const id = link.includes('#') ? link.split('#').pop()! : link

    return [{
      id,
      title,
      name,
      country,
      category,
      description: descriptionWithoutSource || 'No report description available.',
      source,
      reportPeriod: periodMatch?.[1]?.trim() || 'Period not specified',
      publishedAt: Number.isFinite(parsedPublished) ? parsedPublished : null,
      latitude,
      longitude,
      link,
    }]
  })

  return {
    title: feedTitle,
    publishedAt: Number.isFinite(publishedAt) ? publishedAt : null,
    retrievedAt: Date.now(),
    events,
  }
}

function getActivityColor(category: VolcanicActivity['category']) {
  if (category === 'New eruptive activity') return Color.ORANGERED
  if (category === 'Continuing eruptive activity') return Color.ORANGE
  return Color.YELLOW
}

function App() {
  const viewerRef = useRef<any>(null)
  const lastRequestTime = useRef(0)
  const requestCache = useRef(new Map<string, LocationResult[]>())
  const requestNumber = useRef(0)
  const knownEarthquakeIds = useRef<Set<string>>(new Set())
  const earthquakeFeedInitialized = useRef(false)

  const [dashboardOpen, setDashboardOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileCategory, setMobileCategory] = useState('')

  const [search, setSearch] = useState('')
  const [results, setResults] = useState<LocationResult[]>([])
  const [selected, setSelected] = useState('')
  const [selectedLocation, setSelectedLocation] = useState<LocationResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const [weatherPoints, setWeatherPoints] = useState<WeatherPoint[]>([])
  const [weatherLoading, setWeatherLoading] = useState(true)
  const [weatherError, setWeatherError] = useState('')
  const [weatherFetchedAt, setWeatherFetchedAt] = useState<number | null>(null)
  const [showWeather, setShowWeather] = useState(true)

  const [earthquakes, setEarthquakes] = useState<Earthquake[]>([])
  const [earthquakeLoading, setEarthquakeLoading] = useState(true)
  const [earthquakeError, setEarthquakeError] = useState('')
  const [feedGeneratedAt, setFeedGeneratedAt] = useState<number | null>(null)
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null)
  const [showEarthquakes, setShowEarthquakes] = useState(true)
  const [significantAlert, setSignificantAlert] = useState<Earthquake | null>(null)

  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    return typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  })

  const [volcanoes, setVolcanoes] = useState<Volcano[]>([])
  const [volcanoLoading, setVolcanoLoading] = useState(true)
  const [volcanoError, setVolcanoError] = useState('')
  const [volcanoFetchedAt, setVolcanoFetchedAt] = useState<number | null>(null)
  const [showVolcanoes, setShowVolcanoes] = useState(false)

  const [activityFeed, setActivityFeed] = useState<ActivityFeed | null>(null)
  const [activityLoading, setActivityLoading] = useState(true)
  const [activityError, setActivityError] = useState('')
  const [showActivity, setShowActivity] = useState(true)
  const [selectedActivity, setSelectedActivity] =
    useState<VolcanicActivity | null>(null)

  const [volcanoAlerts, setVolcanoAlerts] = useState<USGSAlertWithLocation[]>([])
  const [volcanoAlertLoading, setVolcanoAlertLoading] = useState(true)
  const [volcanoAlertError, setVolcanoAlertError] = useState('')
  const [volcanoAlertFetchedAt, setVolcanoAlertFetchedAt] = useState<number | null>(null)
  const [showVolcanoAlerts, setShowVolcanoAlerts] = useState(true)
  const [selectedVolcanoAlert, setSelectedVolcanoAlert] =
    useState<USGSAlertWithLocation | null>(null)

  const imageryProvider = useMemo(
    () => new UrlTemplateImageryProvider({
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      credit: new Credit('© OpenStreetMap contributors'),
      maximumLevel: 19,
    }),
    [],
  )

  // Worldwide weather monitoring using Open-Meteo.
  useEffect(() => {
    let active = true
    let isFetching = false

    const loadWeather = async () => {
      if (isFetching) return
      isFetching = true
      if (active) setWeatherLoading(true)

      try {
        const locations = WEATHER_LOCATIONS.map((point) => ({
          id: point.id,
          name: point.name,
          country: point.country,
          latitude: point.latitude,
          longitude: point.longitude,
          isSelected: false,
        }))

        // Keep exactly 50 monitoring points: a searched place replaces the
        // geographically nearest city rather than adding a 51st request.
        if (selectedLocation) {
          const nearestIndex = locations.reduce(
            (bestIndex, point, index, array) => {
              const best = array[bestIndex]
              const distance =
                Math.abs(point.latitude - selectedLocation.lat) +
                Math.abs(point.longitude - selectedLocation.lon)
              const bestDistance =
                Math.abs(best.latitude - selectedLocation.lat) +
                Math.abs(best.longitude - selectedLocation.lon)
              return distance < bestDistance ? index : bestIndex
            },
            0,
          )
          locations[nearestIndex] = {
            ...locations[nearestIndex],
            id: `selected-${selectedLocation.id}`,
            name: selectedLocation.name,
            country: selectedLocation.details || 'Searched location',
            latitude: selectedLocation.lat,
            longitude: selectedLocation.lon,
            isSelected: true,
          }
        }

        const params = new URLSearchParams({
          latitude: locations.map((point) => point.latitude).join(','),
          longitude: locations.map((point) => point.longitude).join(','),
          current: [
            'temperature_2m',
            'relative_humidity_2m',
            'apparent_temperature',
            'precipitation',
            'rain',
            'showers',
            'snowfall',
            'weather_code',
            'wind_speed_10m',
            'wind_direction_10m',
          ].join(','),
          timezone: 'auto',
        })

        const response = await fetch(`${WEATHER_FEED}?${params.toString()}`, {
          cache: 'no-store',
        })

        if (!response.ok) {
          throw new Error(`Weather service returned HTTP ${response.status}.`)
        }

        const data: OpenMeteoRecord[] | OpenMeteoRecord = await response.json()
        if (!active) return

        const records = Array.isArray(data) ? data : [data]

        const updatedPoints: WeatherPoint[] = locations.flatMap((location, index) => {
          const current = records[index]?.current

          if (
            !current ||
            !Number.isFinite(current.temperature_2m) ||
            !Number.isFinite(current.weather_code)
          ) return []

          return [{
            ...location,
            current: {
              time: String(current.time || ''),
              temperature_2m: Number(current.temperature_2m),
              relative_humidity_2m: Number(current.relative_humidity_2m ?? 0),
              apparent_temperature: Number(current.apparent_temperature ?? current.temperature_2m),
              precipitation: Number(current.precipitation ?? 0),
              rain: Number(current.rain ?? 0),
              showers: Number(current.showers ?? 0),
              snowfall: Number(current.snowfall ?? 0),
              weather_code: Number(current.weather_code),
              wind_speed_10m: Number(current.wind_speed_10m ?? 0),
              wind_direction_10m: Number(current.wind_direction_10m ?? 0),
            },
          }]
        })

        setWeatherPoints(updatedPoints)
        setWeatherFetchedAt(Date.now())
        setWeatherError('')
      } catch (error) {
        if (active) {
          setWeatherError(
            error instanceof Error
              ? `Unable to retrieve weather data: ${error.message}`
              : 'Unable to retrieve weather data. Retrying automatically.',
          )
        }
      } finally {
        isFetching = false
        if (active) setWeatherLoading(false)
      }
    }

    loadWeather()
    const interval = window.setInterval(loadWeather, WEATHER_REFRESH_INTERVAL)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [selectedLocation])

  // USGS earthquake monitoring.
  useEffect(() => {
    let active = true
    let isFetching = false

    const loadEarthquakes = async () => {
      if (isFetching) return
      isFetching = true
      if (active) setEarthquakeLoading(true)

      try {
        const response = await fetch(EARTHQUAKE_FEED, { cache: 'no-store' })
        if (!response.ok) throw new Error('USGS earthquake service unavailable.')

        const data = (await response.json()) as USGSFeed
        if (!active) return

        const events: Earthquake[] = (data.features || []).flatMap((feature) => {
          const coordinates = feature.geometry?.coordinates
          const properties = feature.properties

          if (!coordinates || !properties || !Number.isFinite(properties.time)) {
            return []
          }

          const [longitude, latitude, depth] = coordinates

          if (
            !Number.isFinite(longitude) ||
            !Number.isFinite(latitude) ||
            !Number.isFinite(depth) ||
            Math.abs(latitude) > 90 ||
            Math.abs(longitude) > 180
          ) return []

          return [{
            id: feature.id,
            magnitude: Number.isFinite(properties.mag) ? properties.mag! : null,
            place: properties.place || 'Location not specified',
            time: properties.time!,
            updated: properties.updated || properties.time!,
            longitude,
            latitude,
            depth,
            url: properties.url || 'https://earthquake.usgs.gov/',
            tsunami: properties.tsunami || 0,
            alert: properties.alert || null,
          }]
        }).sort((a, b) => b.time - a.time)

        if (!earthquakeFeedInitialized.current) {
          events.forEach((event) => knownEarthquakeIds.current.add(event.id))
          earthquakeFeedInitialized.current = true
        } else {
          const newSignificantEvents = events.filter(
            (event) =>
              !knownEarthquakeIds.current.has(event.id) &&
              (event.magnitude ?? 0) >= ALERT_MAGNITUDE,
          )

          events.forEach((event) => knownEarthquakeIds.current.add(event.id))

          if (knownEarthquakeIds.current.size > 2000) {
            knownEarthquakeIds.current = new Set(events.map((event) => event.id))
          }

          if (newSignificantEvents.length > 0) {
            const latestAlert = newSignificantEvents[0]
            setSignificantAlert(latestAlert)

            if (
              typeof window !== 'undefined' &&
              'Notification' in window &&
              Notification.permission === 'granted'
            ) {
              try {
                const notification = new Notification(
                  `M${latestAlert.magnitude?.toFixed(1)} Earthquake Reported`,
                  {
                    body: `${latestAlert.place} · ${new Date(latestAlert.time).toLocaleString()}`,
                    tag: `world-in-view-${latestAlert.id}`,
                  },
                )
                notification.onclick = () => {
                  window.focus()
                  notification.close()
                }
              } catch {
                // Browser notification display may be unavailable.
              }
            }
          }
        }

        setEarthquakes(events)
        setFeedGeneratedAt(data.metadata?.generated || null)
        setLastFetchedAt(Date.now())
        setEarthquakeError('')
      } catch {
        if (active) {
          setEarthquakeError(
            'Unable to retrieve the latest USGS earthquake data. Retrying automatically.',
          )
        }
      } finally {
        isFetching = false
        if (active) setEarthquakeLoading(false)
      }
    }

    loadEarthquakes()
    const interval = window.setInterval(loadEarthquakes, REFRESH_INTERVAL)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [])

  const enableNotifications = async () => {
    if (!('Notification' in window)) {
      setNotificationPermission('unsupported')
      return
    }

    try {
      setNotificationPermission(await Notification.requestPermission())
    } catch {
      setNotificationPermission('denied')
    }
  }

  // Smithsonian volcano location catalogue.
  useEffect(() => {
    let active = true
    let isFetching = false

    const loadVolcanoes = async () => {
      if (isFetching) return
      isFetching = true
      if (active) setVolcanoLoading(true)

      try {
        const response = await fetch(VOLCANO_FEED, { cache: 'no-store' })
        if (!response.ok) throw new Error('Volcano catalogue unavailable.')

        const data = (await response.json()) as VolcanoFeed
        if (!active) return
        if (!Array.isArray(data.features)) throw new Error('Invalid volcano data.')

        const records: Volcano[] = data.features.flatMap((feature, index) => {
          const coordinates = feature.geometry?.coordinates
          const properties = feature.properties || {}

          if (!coordinates || coordinates.length < 2) return []

          const longitude = Number(coordinates[0])
          const latitude = Number(coordinates[1])

          if (
            !Number.isFinite(longitude) ||
            !Number.isFinite(latitude) ||
            Math.abs(latitude) > 90 ||
            Math.abs(longitude) > 180
          ) return []

          const name = String(
            readVolcanoProperty(properties, ['Volcano_Name', 'name']) || 'Unnamed volcano',
          )
          const country = String(
            readVolcanoProperty(properties, ['Country', 'country']) || 'Country not listed',
          )
          const type = String(
            readVolcanoProperty(properties, ['Primary_Volcano_Type', 'Volcano_Type', 'primary_volcano_type']) || 'Not specified',
          )
          const lastEruption = String(
            readVolcanoProperty(properties, ['Last_Eruption_Year', 'Last_Known_Eruption', 'last_eruption_year']) ?? 'Not available',
          )
          const rawElevation = readVolcanoProperty(
            properties,
            ['Elevation', 'Elevation_m', 'elevation'],
          )
          const elevation =
            rawElevation !== null && Number.isFinite(Number(rawElevation))
              ? Number(rawElevation)
              : null
          const rawId = readVolcanoProperty(properties, ['Volcano_Number', 'volcano_number'])

          return [{
            id: String(rawId ?? feature.id ?? `${name}-${index}`),
            name,
            country,
            type,
            lastEruption,
            elevation,
            longitude,
            latitude,
          }]
        })

        records.sort((a, b) => a.name.localeCompare(b.name))
        setVolcanoes(records)
        setVolcanoFetchedAt(Date.now())
        setVolcanoError('')
      } catch {
        if (active) {
          setVolcanoError(
            'Unable to retrieve the Smithsonian volcano catalogue. Retrying automatically.',
          )
        }
      } finally {
        isFetching = false
        if (active) setVolcanoLoading(false)
      }
    }

    loadVolcanoes()
    const interval = window.setInterval(loadVolcanoes, VOLCANO_REFRESH_INTERVAL)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [])

  // USGS current elevated volcano alerts.
  useEffect(() => {
    let active = true
    let isFetching = false

    const loadVolcanoAlerts = async () => {
      if (isFetching) return
      isFetching = true
      if (active) setVolcanoAlertLoading(true)

      try {
        const response = await fetch(USGS_VOLCANO_ALERT_FEED, {
          cache: 'no-store',
        })
        if (!response.ok) throw new Error('USGS volcano alert service unavailable.')

        const data: unknown = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid USGS volcano alert data.')
        if (!active) return

        const alerts: USGSVolcanoAlert[] = data.filter((item: unknown) => {
          if (!item || typeof item !== 'object') return false
          const record = item as Record<string, unknown>

          return (
            typeof record.volcano_name === 'string' &&
            typeof record.alert_level === 'string' &&
            typeof record.color_code === 'string' &&
            typeof record.notice_url === 'string'
          )
        })

        const locatedAlerts: USGSAlertWithLocation[] = alerts.map((alert) => {
          const matchingVolcano = volcanoes.find(
            (volcano) =>
              normalizeVolcanoName(volcano.name) ===
              normalizeVolcanoName(alert.volcano_name),
          )

          return {
            ...alert,
            latitude: matchingVolcano?.latitude ?? null,
            longitude: matchingVolcano?.longitude ?? null,
          }
        })

        setVolcanoAlerts(locatedAlerts)
        setVolcanoAlertFetchedAt(Date.now())
        setVolcanoAlertError('')
      } catch {
        if (active) {
          setVolcanoAlertError(
            'Unable to retrieve current USGS volcano alerts. Retrying automatically.',
          )
        }
      } finally {
        isFetching = false
        if (active) setVolcanoAlertLoading(false)
      }
    }

    loadVolcanoAlerts()
    const interval = window.setInterval(
      loadVolcanoAlerts,
      USGS_ALERT_REFRESH_INTERVAL,
    )

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [volcanoes])

  // Smithsonian / USGS weekly volcanic activity reports.
  useEffect(() => {
    let active = true
    let isFetching = false

    const loadActivity = async () => {
      if (isFetching) return
      isFetching = true
      if (active) setActivityLoading(true)

      try {
        const response = await fetch(ACTIVITY_FEED, { cache: 'no-store' })
        if (!response.ok) throw new Error('Volcanic activity report unavailable.')

        const xml = await response.text()
        const parsed = parseVolcanicActivity(xml)
        if (!active) return

        setActivityFeed(parsed)
        setActivityError('')
      } catch {
        if (active) {
          setActivityError(
            'Unable to retrieve the Smithsonian / USGS volcanic activity reports. Retrying automatically.',
          )
        }
      } finally {
        isFetching = false
        if (active) setActivityLoading(false)
      }
    }

    loadActivity()
    const interval = window.setInterval(loadActivity, ACTIVITY_REFRESH_INTERVAL)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [])

  const flyToLocation = (location: LocationResult) => {
    setSearch(location.name)
    setSelected(location.name)
    setSelectedLocation(location)
    setResults([])

    // Close the mobile monitoring panel as soon as a search result is chosen.
    // This must happen before checking the Cesium viewer, so the panel still
    // closes even while the globe is initializing.
    if (window.matchMedia('(max-width: 760px)').matches) {
      setDashboardOpen(false)
      setMobileCategory('')
      setMobileMenuOpen(true)
    }

    const viewer = viewerRef.current?.cesiumElement

    if (!viewer) {
      setMessage('The globe is still loading. Please try again.')
      return
    }

    setMessage(`Moving to ${location.name}...`)

    if (location.extent) {
      const [west, south, east, north] = location.extent
      viewer.camera.flyTo({
        destination: Rectangle.fromDegrees(west, south, east, north),
        duration: 2.5,
      })
    } else {
      const height =
        location.type === 'Continent'
          ? 10000000
          : location.type === 'Country'
            ? 3500000
            : 900000

      viewer.camera.flyTo({
        destination: Cartesian3.fromDegrees(location.lon, location.lat, height),
        duration: 2.5,
      })
    }
  }

  const flyToEarthquake = (earthquake: Earthquake) => {
    const viewer = viewerRef.current?.cesiumElement
    if (!viewer) return

    viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(
        earthquake.longitude,
        earthquake.latitude,
        500000,
      ),
      duration: 2.5,
    })
  }

  const flyToVolcano = (volcano: Volcano) => {
    const viewer = viewerRef.current?.cesiumElement
    if (!viewer) return

    viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(
        volcano.longitude,
        volcano.latitude,
        450000,
      ),
      duration: 2.5,
    })
  }

  const flyToActivity = (activity: VolcanicActivity) => {
    const viewer = viewerRef.current?.cesiumElement
    if (!viewer) return

    setShowActivity(true)
    setSelectedActivity(activity)

    viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(
        activity.longitude,
        activity.latitude,
        450000,
      ),
      duration: 2.5,
    })
  }

  const flyToVolcanoAlert = (alert: USGSAlertWithLocation) => {
    setSelectedVolcanoAlert(alert)
    setShowVolcanoAlerts(true)

    const viewer = viewerRef.current?.cesiumElement
    if (!viewer) return

    if (alert.latitude === null || alert.longitude === null) {
      setMessage(
        `No matching Smithsonian map coordinates found for ${alert.volcano_name}. The alert remains available in the panel.`,
      )
      return
    }

    viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(
        alert.longitude,
        alert.latitude,
        450000,
      ),
      duration: 2.5,
    })
  }

  const flyToWeather = (point: WeatherPoint) => {
    const viewer = viewerRef.current?.cesiumElement
    setShowWeather(true)

    if (!viewer) return

    viewer.camera.flyTo({
      destination: Cartesian3.fromDegrees(
        point.longitude,
        point.latitude,
        700000,
      ),
      duration: 2,
    })
  }

  const searchLocations = async () => {
    const query = search.trim()

    if (!query) {
      setMessage('Enter a country, state, district or city.')
      return
    }

    const continentMatch = continents.find(
      (item) => item.name.toLowerCase() === query.toLowerCase(),
    )

    if (continentMatch) {
      flyToLocation(continentMatch)
      return
    }

    const cacheKey = query.toLowerCase()
    const cachedResults = requestCache.current.get(cacheKey)

    if (cachedResults) {
      setResults(cachedResults)
      setSelected('')
      setSelectedLocation(null)
      setMessage(
        cachedResults.length
          ? `${cachedResults.length} matching locations found`
          : 'No matching locations found',
      )
      return
    }

    const now = Date.now()
    const wait = 1000 - (now - lastRequestTime.current)

    if (wait > 0) {
      setMessage('Please wait a moment before searching again.')
      return
    }

    const currentRequest = ++requestNumber.current
    setLoading(true)
    setSelected('')
    setSelectedLocation(null)
    setResults([])
    setMessage('Searching worldwide locations...')
    lastRequestTime.current = Date.now()

    try {
      if (!query.trim()) return
      const params = new URLSearchParams({
        q: query,
        limit: '8',
        lang: 'en',
      })

      const response = await fetch(
        `https://photon.komoot.io/api/?${params.toString()}`,
      )

      if (!response.ok) throw new Error('Location search service unavailable.')

      const data = await response.json()
      if (currentRequest !== requestNumber.current) return

      const features: PhotonFeature[] = Array.isArray(data.features)
        ? data.features
        : []

      const locations = features.flatMap((feature, index): LocationResult[] => {
        const properties = feature.properties || {}
        const coordinates = feature.geometry?.coordinates

        if (!coordinates || !properties.name) return []

        const [lon, lat] = coordinates

        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          Math.abs(lat) > 90 ||
          Math.abs(lon) > 180
        ) return []

        const details = [
          properties.state,
          properties.county,
          properties.country,
        ]
          .filter(Boolean)
          .filter((value, position, array) => array.indexOf(value) === position)
          .join(', ')

        return [{
          id: `${properties.name}-${index}-${lat}-${lon}`,
          name: properties.name,
          type: getLocationType(properties),
          lat,
          lon,
          ...(properties.extent ? { extent: properties.extent } : {}),
          details,
        }]
      })

      requestCache.current.set(cacheKey, locations)
      setResults(locations)
      setMessage(
        locations.length
          ? `${locations.length} matching locations found`
          : 'No matching locations found. Try adding the country name.',
      )
    } catch {
      if (currentRequest === requestNumber.current) {
        setMessage(
          'Could not connect to the location search service. Please try again.',
        )
      }
    } finally {
      if (currentRequest === requestNumber.current) setLoading(false)
    }
  }

  const zoomIn = () => {
    const camera = viewerRef.current?.cesiumElement?.camera
    if (!camera) return

    const currentHeight = camera.positionCartographic.height

    // Avoid zooming inside the globe, which can make the Earth appear dark.
    if (currentHeight <= 20000) return

    const zoomAmount = Math.min(250000, currentHeight * 0.35)
    camera.zoomIn(zoomAmount)
  }

  const zoomOut = () =>
    viewerRef.current?.cesiumElement?.camera.zoomOut(1000000)

  const clearSearch = () => {
    requestNumber.current++
    setSearch('')
    setResults([])
    setSelected('')
    setSelectedLocation(null)
    setMessage('')
    setLoading(false)
  }

  const newActivityCount =
    activityFeed?.events.filter(
      (event) => event.category === 'New eruptive activity',
    ).length || 0

  const continuingActivityCount =
    activityFeed?.events.filter(
      (event) => event.category === 'Continuing eruptive activity',
    ).length || 0

  const orangeAlertCount = volcanoAlerts.filter(
    (alert) => alert.color_code.toUpperCase() === 'ORANGE',
  ).length

  const yellowAlertCount = volcanoAlerts.filter(
    (alert) => alert.color_code.toUpperCase() === 'YELLOW',
  ).length

  const visibleWeatherPoints = [
    ...weatherPoints.filter((point) => point.isSelected),
    ...weatherPoints.filter((point) => !point.isSelected),
  ].slice(0, 50)

  return (
    <main style={styles.app}>
      {/* FULL-SCREEN GLOBE */}
      <Viewer
        ref={viewerRef}
        full
        baseLayer={false}
        animation={false}
        timeline={false}
        geocoder={false}
        homeButton
        sceneModePicker
        navigationHelpButton
        fullscreenButton
        style={styles.viewer}
      >
        <ImageryLayer imageryProvider={imageryProvider} />

        {/* WORLDWIDE WEATHER MARKERS */}
        {showWeather && weatherPoints.map((point) => (
          <Entity
            key={point.id}
            name={`${point.name} weather`}
            description={`
              <h3>${escapeHtml(point.name)} · ${escapeHtml(point.country)}</h3>
              <p><b>Temperature:</b> ${point.current.temperature_2m.toFixed(1)} °C</p>
              <p><b>Feels like:</b> ${point.current.apparent_temperature.toFixed(1)} °C</p>
              <p><b>Condition:</b> ${escapeHtml(getWeatherDescription(point.current.weather_code))}</p>
              <p><b>Humidity:</b> ${point.current.relative_humidity_2m}%</p>
              <p><b>Precipitation:</b> ${point.current.precipitation} mm</p>
              <p><b>Rain:</b> ${point.current.rain} mm</p>
              <p><b>Snowfall:</b> ${point.current.snowfall} cm</p>
              <p><b>Wind:</b> ${point.current.wind_speed_10m} km/h</p>
              <p><b>Wind direction:</b> ${point.current.wind_direction_10m}°</p>
              <p><b>Model time:</b> ${escapeHtml(point.current.time)}</p>
              <p><i>Open-Meteo model-based weather data, not guaranteed direct station observations.</i></p>
            `}
            position={Cartesian3.fromDegrees(
              point.longitude,
              point.latitude,
            )}
            point={{
              pixelSize: point.isSelected ? 15 : 9,
              color: getWeatherColor(point.current.temperature_2m),
              outlineColor: Color.WHITE,
              outlineWidth: point.isSelected ? 2 : 1,
            }}
          />
        ))}

        {showEarthquakes && earthquakes.map((earthquake) => (
          <Entity
            key={earthquake.id}
            name={`Magnitude ${earthquake.magnitude ?? 'Unknown'} earthquake`}
            description={`
              <h3>Earthquake information</h3>
              <p><b>Location:</b> ${escapeHtml(earthquake.place)}</p>
              <p><b>Magnitude:</b> ${escapeHtml(earthquake.magnitude ?? 'Not available')}</p>
              <p><b>Depth:</b> ${escapeHtml(earthquake.depth)} km</p>
              <p><b>Occurrence:</b> ${escapeHtml(new Date(earthquake.time).toUTCString())}</p>
              <p><b>USGS alert:</b> ${escapeHtml(earthquake.alert || 'Not assigned')}</p>
              <p><b>Tsunami flag:</b> ${earthquake.tsunami ? 'Yes' : 'No'}</p>
            <p><a href="https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson" target="_blank" rel="noopener noreferrer">View Official USGS Live Earthquake Data</a></p>
            `}
            position={Cartesian3.fromDegrees(
              earthquake.longitude,
              earthquake.latitude,
            )}
            point={{
              pixelSize: getMagnitudeSize(earthquake.magnitude),
              color: getMagnitudeColor(earthquake.magnitude),
              outlineColor: Color.WHITE,
              outlineWidth: 1,
            }}
          />
        ))}

        {showVolcanoes && volcanoes.map((volcano) => (
          <Entity
            key={`volcano-${volcano.id}`}
            name={volcano.name}
            description={`
              <h3>${escapeHtml(volcano.name)}</h3>
              <p><b>Country:</b> ${escapeHtml(volcano.country)}</p>
              <p><b>Volcano type:</b> ${escapeHtml(volcano.type)}</p>
              <p><b>Last known eruption:</b> ${escapeHtml(volcano.lastEruption)}</p>
              <p><b>Elevation:</b> ${escapeHtml(volcano.elevation !== null ? `${volcano.elevation} m` : 'Not available')}</p>
              <p><i>Catalogue record only. This does not indicate an ongoing eruption.</i></p>
              <p><a href="https://volcano.si.edu/" target="_blank" rel="noopener noreferrer">Smithsonian Global Volcanism Program</a></p>
            `}
            position={Cartesian3.fromDegrees(
              volcano.longitude,
              volcano.latitude,
            )}
            point={{
              pixelSize: 9,
              color: Color.ORANGERED,
              outlineColor: Color.WHITE,
              outlineWidth: 1,
            }}
          />
        ))}

        {showActivity && activityFeed?.events.map((activity) => (
          <Entity
            key={`activity-${activity.id}`}
            name={`${activity.name} - ${activity.category}`}
            description={`
              <h3>${escapeHtml(activity.name)}</h3>
              <p><b>Country:</b> ${escapeHtml(activity.country)}</p>
              <p><b>Report category:</b> ${escapeHtml(activity.category)}</p>
              <p><b>Report period:</b> ${escapeHtml(activity.reportPeriod)}</p>
              <p><b>Publication:</b> ${escapeHtml(activity.publishedAt ? new Date(activity.publishedAt).toUTCString() : 'Not available')}</p>
              <p><b>Report:</b> ${escapeHtml(activity.description)}</p>
              <p><b>Reporting source:</b> ${escapeHtml(activity.source)}</p>
              <p><a href="${escapeHtml(activity.link)}" target="_blank" rel="noopener noreferrer">Open official report</a></p>
              <p><i>Weekly report. This is not a real-time sensor observation.</i></p>
            `}
            position={Cartesian3.fromDegrees(
              activity.longitude,
              activity.latitude,
            )}
            point={{
              pixelSize: activity.category === 'New eruptive activity' ? 15 : 11,
              color: getActivityColor(activity.category),
              outlineColor: Color.WHITE,
              outlineWidth: 1,
            }}
          />
        ))}

        {showVolcanoAlerts && volcanoAlerts.map((alert) => (
          alert.latitude !== null && alert.longitude !== null && (
            <Entity
              key={`usgs-alert-${alert.notice_identifier}`}
              name={`${alert.volcano_name} - ${alert.alert_level}`}
              description={`
                <h3>${escapeHtml(alert.volcano_name)}</h3>
                <p><b>Alert level:</b> ${escapeHtml(alert.alert_level)}</p>
                <p><b>Alert colour:</b> ${escapeHtml(alert.color_code)}</p>
                <p><b>Observatory:</b> ${escapeHtml(alert.obs_fullname)}</p>
                <p><b>Notice issued:</b> ${escapeHtml(alert.sent_utc)} UTC</p>
                <p><a href="${escapeHtml(alert.notice_url)}" target="_blank" rel="noopener noreferrer">Open official USGS notice</a></p>
                <p><i>Current elevated alert from USGS monitored volcanoes. Coverage is not global.</i></p>
              `}
              position={Cartesian3.fromDegrees(
                alert.longitude,
                alert.latitude,
              )}
              point={{
                pixelSize: 19,
                color: getAlertColor(alert.color_code),
                outlineColor: Color.WHITE,
                outlineWidth: 2,
              }}
            />
          )
        ))}
      </Viewer>

      <style>{`
        .wiv-mobile-menu-toggle, .wiv-mobile-menu, .wiv-mobile-close-left { display: none; }
        @media (max-width: 760px) {
          .wiv-mobile-menu-toggle {
            display: block; position: absolute; top: 14px; right: 14px; z-index: 60;
            padding: 10px 13px; border: 1px solid #52749c; border-radius: 9px;
            background: rgba(16,29,48,.98); color: #fff; font-size: 13px;
            font-weight: 700; box-shadow: 0 5px 18px #0008;
          }
          .wiv-desktop-dashboard-toggle { display: none !important; }
          .wiv-mobile-menu {
            display: flex; position: absolute; inset: 0; z-index: 70; flex-direction: column;
            gap: 9px; overflow-y: auto; padding: 76px 16px 20px;
            box-sizing: border-box; background: rgba(5,12,25,.99);
          }
          .wiv-mobile-close-left { display: block; flex: 0 0 auto; }
          .wiv-mobile-menu-heading { padding: 8px 4px 12px; font-size: 17px; font-weight: 700; }
          .wiv-mobile-category-button {
            display: flex; justify-content: space-between; align-items: center; gap: 12px;
            width: 100%; padding: 15px; border: 1px solid #344967; border-radius: 10px;
            background: #101d30; color: #fff; text-align: left; font-size: 14px;
          }
          .wiv-mobile-category-button span { color: #93c5fd; font-size: 22px; }
          .wiv-mobile-dashboard-panel, .wiv-mobile-left-panel {
            position: absolute !important; inset: 0 !important; width: 100% !important;
            max-width: none !important; z-index: 50 !important; padding: 14px !important;
            padding-top: 66px !important; border: 0 !important; box-shadow: none !important;
            background: rgba(5,12,25,.99) !important;
          }
          .wiv-mobile-backdrop { z-index: 45 !important; background: rgba(0,0,0,.55) !important; }
          .wiv-mobile-header { top: 10px !important; left: 10px !important; padding: 8px 10px !important; }
          .wiv-mobile-header h1 { font-size: 14px !important; }
          .wiv-mobile-header p { display: none !important; }
          .wiv-mobile-search { top: 62px !important; width: calc(100% - 24px) !important; }
          .wiv-mobile-zoom { right: 12px !important; bottom: 14px !important; }
        }
      `}</style>

      {/* HEADER */}
      <header className="wiv-mobile-header" style={styles.header}>
        <h1 style={styles.logo}>🌍 WORLD IN VIEW</h1>
        <p style={styles.subtitle}>Live Global Monitoring Platform</p>
      </header>

      {/* DESKTOP DASHBOARD TOGGLE */}
      <button
        className="wiv-desktop-dashboard-toggle"
        onClick={() => { setMobileCategory(''); setDashboardOpen((value) => !value) }}
        style={styles.dashboardButton}
      >
        {dashboardOpen ? '✕ Close dashboard' : '☰ Monitoring'}
      </button>

      {/* MOBILE MENU TOGGLE */}
      <button
        className="wiv-mobile-menu-toggle"
        onClick={() => setMobileMenuOpen((value) => !value)}
        aria-label={mobileMenuOpen ? 'Close monitoring categories' : 'Open monitoring categories'}
      >
        {mobileMenuOpen ? '✕ Close' : '☰ Menu'}
      </button>

      {mobileMenuOpen && (
        <div className="wiv-mobile-menu">
          <div className="wiv-mobile-menu-heading">Global Monitoring Categories</div>
          {[
            { id: 'weather', label: '🌦️ Worldwide Weather' },
            { id: 'earthquake', label: '🌎 Earthquake Monitoring' },
            { id: 'volcano', label: '🌋 Volcano Monitoring' },
            { id: 'cyclone', label: '🌀 Cyclone & Hurricane' },
            { id: 'tsunami', label: '🌊 Tsunami Monitoring' },
            { id: 'wildfire', label: '🔥 Wildfire Monitoring' },
            { id: 'flood', label: '🌧️ Flood Monitoring' },
            { id: 'natural-disaster', label: '🌍 Natural Disaster Monitoring' },
            { id: 'space', label: '🚀 Space & Satellite Monitoring' },
          ].map((category) => (
            <button
              key={category.id}
              className="wiv-mobile-category-button"
              onClick={() => {
                setMobileCategory(category.id)
                setDashboardOpen(true)
                setMobileMenuOpen(false)
              }}
            >
              {category.label}<span>›</span>
            </button>
          ))}
        </div>
      )}

      {/* LOCATION SEARCH */}
      <section className="wiv-mobile-search" style={styles.searchPanel}>
        <div style={styles.searchBox}>
          <span style={{ fontSize: 20 }}>⌕</span>
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setResults([])
              setSelected('')
              setSelectedLocation(null)
              setMessage('')
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') searchLocations()
            }}
            placeholder="Search country, state, district, city..."
            style={styles.input}
          />

          {search && (
            <button onClick={clearSearch} style={styles.clearButton}>×</button>
          )}

          <button
            onClick={searchLocations}
            disabled={loading}
            style={styles.searchButton}
          >
            {loading ? '...' : 'Search'}
          </button>
        </div>

        {results.length > 0 && (
          <div style={styles.suggestions}>
            {results.map((location) => (
              <button
                key={location.id}
                onClick={() => flyToLocation(location)}
                style={styles.suggestion}
              >
                <span style={styles.resultText}>
                  <span>📍 {location.name}</span>
                  {location.details && (
                    <span style={styles.details}>{location.details}</span>
                  )}
                </span>
                <span style={styles.locationType}>{location.type}</span>
              </button>
            ))}
          </div>
        )}

        {message && (
          <div style={styles.message}>
            {loading && <span style={styles.spinner}>◌ </span>}
            {message}
          </div>
        )}

        <div style={styles.attribution}>
          Location search: OpenStreetMap data · Powered by Photon
        </div>

        {selected && <p style={styles.selected}>✓ Selected: {selected}</p>}
      </section>

      {/* MONITORING DASHBOARD */}
      {dashboardOpen && (
        <>
          <button
            aria-label="Close monitoring dashboard"
            onClick={() => { setDashboardOpen(false); setMobileCategory('') }}
            className="wiv-mobile-backdrop"
            style={styles.backdrop}
          />

          {/* LEFT SIDEBAR: REMAINING MONITORING CATEGORIES */}
          <aside
            className="wiv-mobile-left-panel"
            style={{
              ...styles.remainingSidebar,
              display: !mobileCategory || ['tsunami', 'wildfire', 'flood', 'natural-disaster', 'space'].includes(mobileCategory) ? 'block' : 'none',
            }}
          >
            <div style={styles.dashboardHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>Remaining Categories</h2>
                <p style={styles.dashboardDescription}>
                  Additional global monitoring systems
                </p>
              </div>
              <button
                className="wiv-mobile-close-left"
                onClick={() => { setDashboardOpen(false); setMobileCategory('') }}
                style={styles.closeButton}
                aria-label="Close monitoring panel"
              >×</button>
            </div>

          <div style={{ ...styles.remainingCategory, display: !mobileCategory || mobileCategory === 'tsunami' ? 'flex' : 'none' }}>
  <span>🌊 Tsunami Monitoring</span>
  <span style={styles.categoryReady}>Panel available</span>
</div>
<div style={{ display: !mobileCategory || mobileCategory === 'tsunami' ? 'block' : 'none' }}><TsunamiMonitoring viewerRef={viewerRef} /></div>

<div style={{ ...styles.remainingCategory, display: !mobileCategory || mobileCategory === 'wildfire' ? 'flex' : 'none' }}>
  <span>🔥 Wildfire Monitoring</span>
  <span style={styles.categoryReady}>Panel available</span>
</div>
<div style={{ display: !mobileCategory || mobileCategory === 'wildfire' ? 'block' : 'none' }}><WildfireMonitoring /></div>
            <div style={{ ...styles.remainingCategory, display: !mobileCategory || mobileCategory === 'flood' ? 'flex' : 'none' }}>

  <span>🌊 Flood Monitoring</span>
  <span style={styles.categoryReady}>Panel available</span>
</div>
<div style={{ display: !mobileCategory || mobileCategory === 'flood' ? 'block' : 'none' }}><FloodMonitoring /></div>

<div style={{ ...styles.remainingCategory, display: !mobileCategory || mobileCategory === 'natural-disaster' ? 'flex' : 'none' }}>
  <span>🌍 Natural Disaster Monitoring</span>
  <span style={styles.categoryReady}>Panel available</span>
</div>
<div style={{ display: !mobileCategory || mobileCategory === 'natural-disaster' ? 'block' : 'none' }}><NaturalDisasterMonitoring showMarkers={true} /></div>
            <div style={{ ...styles.remainingCategory, display: !mobileCategory || mobileCategory === 'space' ? 'flex' : 'none' }}>
  <span>🚀 Space & Satellite Monitoring</span>
  <span style={styles.categoryReady}>Panel available</span>
</div>

<div style={{ display: !mobileCategory || mobileCategory === 'space' ? 'block' : 'none' }}><SpaceSatelliteMonitoring showMarkers={true} /></div>

          </aside>

          {/* RIGHT SIDE: EXISTING MONITORING DASHBOARD */}
          <aside
            className="wiv-mobile-dashboard-panel"
            style={{
              ...styles.dashboard,
              display: !mobileCategory || ['weather', 'earthquake', 'volcano', 'cyclone'].includes(mobileCategory) ? 'block' : 'none',
            }}
          >
            <div style={styles.dashboardHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>Monitoring dashboard</h2>
                <p style={styles.dashboardDescription}>
                  Select layers to display their markers on the globe.
                </p>
              </div>
              <button
                onClick={() => { setDashboardOpen(false); setMobileCategory('') }}
                style={styles.closeButton}
              >
                ×
              </button>
            </div>

            {/* WORLDWIDE WEATHER */}
            <section style={{ ...styles.panel, display: !mobileCategory || mobileCategory === 'weather' ? 'block' : 'none' }}>
              <div style={styles.panelHeading}>
                <div>
                  <div style={styles.weatherTitle}>
                    <span style={styles.weatherDot} />
                    WORLDWIDE WEATHER
                  </div>
                  <div style={styles.panelSubtitle}>
                    Open-Meteo · 50 named global cities
                  </div>
                </div>
                <button
                  onClick={() => setShowWeather((value) => !value)}
                  style={styles.layerButton}
                >
                  {showWeather ? 'Hide layer' : 'Show layer'}
                </button>
              </div>

              <div style={styles.statsRow}>
                <div style={styles.statBox}>
                  <div style={styles.statNumber}>{weatherPoints.length}</div>
                  <div style={styles.statLabel}>Weather locations</div>
                </div>
                <div style={styles.statBox}>
                  <div style={styles.statNumber}>
                    {weatherPoints.filter((point) => point.isSelected).length}
                  </div>
                  <div style={styles.statLabel}>Selected search</div>
                </div>
              </div>

              {weatherLoading && weatherPoints.length === 0 && (
                <div style={styles.statusMessage}>
                  Loading worldwide weather data...
                </div>
              )}

              {weatherError && (
                <div style={styles.errorMessage}>{weatherError}</div>
              )}

              {!weatherLoading && !weatherError && weatherPoints.length === 0 && (
                <div style={styles.statusMessage}>
                  No weather locations were returned. The service will retry automatically.
                </div>
              )}

              {visibleWeatherPoints.length > 0 && (
                <div style={styles.eventList}>
                  {visibleWeatherPoints.map((point) => (
                    <button
                      key={point.id}
                      onClick={() => flyToWeather(point)}
                      style={styles.eventItem}
                    >
                      <span
                        style={{
                          ...styles.weatherBadge,
                          background: getWeatherColor(
                            point.current.temperature_2m,
                          ).toCssColorString(),
                        }}
                      >
                        {point.current.temperature_2m.toFixed(0)}°
                      </span>
                      <span style={styles.eventText}>
                        <span style={styles.eventPlace}>
                          {point.isSelected ? `📍 ${point.name}` : point.name}
                        </span>
                        <span style={styles.eventDetails}>{point.country}</span>
                        <span style={styles.eventDetails}>
                          {getWeatherDescription(point.current.weather_code)}
                        </span>
                        <span style={styles.eventDetails}>
                          Humidity {point.current.relative_humidity_2m}% · Wind {point.current.wind_speed_10m} km/h
                        </span>
                        <span style={styles.eventDetails}>
                          Rain {point.current.precipitation} mm
                        </span>
                      </span>
                      <span style={styles.eventArrow}>›</span>
                    </button>
                  ))}
                </div>
              )}

              <div style={styles.feedFooter}>
                <span>
                  Checked: {weatherFetchedAt
                    ? new Date(weatherFetchedAt).toLocaleTimeString()
                    : 'Waiting for data'}
                </span>
                <span>Refresh: 10 minutes</span>
              </div>

              <div style={styles.feedSource}>
                Data: Open-Meteo · Current weather model data
                <br />50 named monitoring cities across the world; this is not a complete global radar.
                <br />Weather values are model-based and are not guaranteed to be direct weather-station observations.
                <br />The model's reported time is shown when you select a weather marker.
              </div>
            </section>
            {/* EARTHQUAKES */}
            <section style={{ ...styles.panel, display: !mobileCategory || mobileCategory === 'earthquake' ? 'block' : 'none' }}>
              <div style={styles.panelHeading}>
                <div>
                  <div style={styles.panelTitle}>
                    <span style={styles.liveDot} />
                    LIVE EARTHQUAKES
                  </div>
                  <div style={styles.panelSubtitle}>USGS · Past 60 minutes</div>
                </div>
                <button
                  onClick={() => setShowEarthquakes((value) => !value)}
                  style={styles.layerButton}
                >
                  {showEarthquakes ? 'Hide layer' : 'Show layer'}
                </button>
              </div>

              <div style={styles.statsRow}>
                <div style={styles.statBox}>
                  <div style={styles.statNumber}>{earthquakes.length}</div>
                  <div style={styles.statLabel}>Reported events</div>
                </div>
                <div style={styles.statBox}>
                  <div style={styles.statNumber}>
                    {earthquakes.filter((event) => (event.magnitude ?? 0) >= 4.5).length}
                  </div>
                  <div style={styles.statLabel}>Magnitude 4.5+</div>
                </div>
              </div>

              <div style={styles.notificationRow}>
                <div style={styles.notificationText}>
                  <strong>Earthquake notifications</strong>
                  <span>
                    {notificationPermission === 'granted'
                      ? 'Browser notifications enabled'
                      : notificationPermission === 'denied'
                        ? 'Notifications blocked in browser settings'
                        : notificationPermission === 'unsupported'
                          ? 'Notifications are not supported'
                          : 'Enable alerts for newly reported M5.0+ earthquakes'}
                  </span>
                </div>

                {notificationPermission === 'default' && (
                  <button
                    onClick={enableNotifications}
                    style={styles.notificationButton}
                  >
                    Enable
                  </button>
                )}

                {notificationPermission === 'granted' && (
                  <span style={styles.enabledLabel}>Enabled ✓</span>
                )}
              </div>

              {significantAlert && (
                <div style={styles.alertBanner}>
                  <div style={styles.alertHeading}>
                    <span>⚠ SIGNIFICANT EARTHQUAKE ALERT</span>
                    <button
                      onClick={() => setSignificantAlert(null)}
                      style={styles.dismissButton}
                    >
                      ×
                    </button>
                  </div>
                  <div style={styles.alertMagnitude}>
                    M{significantAlert.magnitude?.toFixed(1)}
                  </div>
                  <div style={styles.alertPlace}>{significantAlert.place}</div>
                  <div style={styles.alertTime}>
                    Event time: {new Date(significantAlert.time).toLocaleString()}
                  </div>
                  <button
                    onClick={() => flyToEarthquake(significantAlert)}
                    style={styles.alertViewButton}
                  >
                    View on globe
                  </button>
                </div>
              )}

              {earthquakeLoading && earthquakes.length === 0 && (
                <div style={styles.statusMessage}>
                  Loading earthquake information from USGS...
                </div>
              )}
              {earthquakeError && (
                <div style={styles.errorMessage}>{earthquakeError}</div>
              )}
              {!earthquakeLoading && !earthquakeError && earthquakes.length === 0 && (
                <div style={styles.statusMessage}>
                  No earthquakes reported in this feed during the past hour.
                </div>
              )}

              {earthquakes.length > 0 && (
                <div style={styles.eventList}>
                  {earthquakes.slice(0, 8).map((earthquake) => (
                    <button
                      key={earthquake.id}
                      onClick={() => flyToEarthquake(earthquake)}
                      style={styles.eventItem}
                    >
                      <span
                        style={{
                          ...styles.magnitudeBadge,
                          background: getMagnitudeColor(earthquake.magnitude).toCssColorString(),
                        }}
                      >
                        {earthquake.magnitude?.toFixed(1) ?? 'N/A'}
                      </span>
                      <span style={styles.eventText}>
                        <span style={styles.eventPlace}>{earthquake.place}</span>
                        <span style={styles.eventDetails}>
                          Depth {earthquake.depth} km · {new Date(earthquake.time).toLocaleTimeString()}
                        </span>
                      </span>
                      <span style={styles.eventArrow}>›</span>
                    </button>
                  ))}
                </div>
              )}

              <div style={styles.feedFooter}>
                <span>
                  Feed generated: {feedGeneratedAt ? new Date(feedGeneratedAt).toLocaleTimeString() : 'Waiting for data'}
                </span>
                <span>
                  Checked: {lastFetchedAt ? new Date(lastFetchedAt).toLocaleTimeString() : 'Not yet'}
                </span>
              </div>
              <div style={styles.feedSource}>
                Data: USGS Earthquake Hazards Program · Refresh every 60 seconds
                <br />Significant alert threshold: Magnitude 5.0+
                <br />Alerts depend on USGS detection and publication delays.
              </div>
            </section>

            {/* VOLCANO CATALOGUE */}
            <section style={{ ...styles.panel, display: !mobileCategory || mobileCategory === 'volcano' ? 'block' : 'none' }}>
              <div style={styles.panelHeading}>
                <div>
                  <div style={styles.volcanoTitle}>
                    <span style={styles.volcanoDot} />
                    GLOBAL VOLCANOES
                  </div>
                  <div style={styles.panelSubtitle}>
                    Smithsonian · Holocene volcano catalogue
                  </div>
                </div>
                <button
                  onClick={() => setShowVolcanoes((value) => !value)}
                  style={styles.layerButton}
                >
                  {showVolcanoes ? 'Hide layer' : 'Show layer'}
                </button>
              </div>

              <div style={styles.volcanoCount}>
                <span style={styles.statNumber}>{volcanoes.length}</span>
                <span style={styles.statLabel}>Catalogue volcano locations</span>
              </div>

              {volcanoLoading && volcanoes.length === 0 && (
                <div style={styles.statusMessage}>
                  Loading global volcano catalogue...
                </div>
              )}
              {volcanoError && (
                <div style={styles.errorMessage}>{volcanoError}</div>
              )}
              {!volcanoLoading && !volcanoError && volcanoes.length === 0 && (
                <div style={styles.statusMessage}>
                  No volcano records were returned by the data source.
                </div>
              )}

              {volcanoes.length > 0 && (
                <div style={styles.eventList}>
                  {volcanoes.slice(0, 8).map((volcano) => (
                    <button
                      key={volcano.id}
                      onClick={() => {
                        setShowVolcanoes(true)
                        flyToVolcano(volcano)
                      }}
                      style={styles.eventItem}
                    >
                      <span style={styles.volcanoBadge}>▲</span>
                      <span style={styles.eventText}>
                        <span style={styles.eventPlace}>{volcano.name}</span>
                        <span style={styles.eventDetails}>{volcano.country}</span>
                      </span>
                      <span style={styles.eventArrow}>›</span>
                    </button>
                  ))}
                </div>
              )}

              <div style={styles.feedFooter}>
                <span>
                  Catalogue checked: {volcanoFetchedAt ? new Date(volcanoFetchedAt).toLocaleString() : 'Waiting for data'}
                </span>
              </div>
              <div style={styles.feedSource}>
                Data: Smithsonian Global Volcanism Program · Refresh every 24 hours
                <br />Catalogue locations do not indicate current eruptions.
              </div>
            </section>

            {/* USGS VOLCANO ALERTS */}
            <section style={{ ...styles.panel, display: !mobileCategory || mobileCategory === 'volcano' ? 'block' : 'none' }}>
              <div style={styles.panelHeading}>
                <div>
                  <div style={styles.usgsAlertTitle}>
                    <span style={styles.usgsAlertDot} />
                    CURRENT VOLCANO ALERTS
                  </div>
                  <div style={styles.panelSubtitle}>
                    USGS · Elevated monitored volcanoes
                  </div>
                </div>
                <button
                  onClick={() => setShowVolcanoAlerts((value) => !value)}
                  style={styles.layerButton}
                >
                  {showVolcanoAlerts ? 'Hide layer' : 'Show layer'}
                </button>
              </div>

              <div style={styles.statsRow}>
                <div style={styles.statBox}>
                  <div style={styles.statNumber}>{volcanoAlerts.length}</div>
                  <div style={styles.statLabel}>Elevated alerts</div>
                </div>
                <div style={styles.statBox}>
                  <div style={{ ...styles.statNumber, color: '#fb923c' }}>
                    {orangeAlertCount}
                  </div>
                  <div style={styles.statLabel}>Orange</div>
                </div>
                <div style={styles.statBox}>
                  <div style={{ ...styles.statNumber, color: '#facc15' }}>
                    {yellowAlertCount}
                  </div>
                  <div style={styles.statLabel}>Yellow</div>
                </div>
              </div>

              {volcanoAlertLoading && volcanoAlerts.length === 0 && (
                <div style={styles.statusMessage}>
                  Loading current USGS volcano alerts...
                </div>
              )}
              {volcanoAlertError && (
                <div style={styles.errorMessage}>{volcanoAlertError}</div>
              )}
              {!volcanoAlertLoading && !volcanoAlertError && volcanoAlerts.length === 0 && (
                <div style={styles.statusMessage}>
                  The USGS feed currently reports no elevated volcano alerts.
                  This does not mean every volcano worldwide is at normal status.
                </div>
              )}

              {selectedVolcanoAlert && (
                <div style={styles.selectedUSGSAlert}>
                  <div style={styles.alertHeading}>
                    <span>SELECTED USGS ALERT</span>
                    <button
                      onClick={() => setSelectedVolcanoAlert(null)}
                      style={styles.dismissButton}
                    >
                      ×
                    </button>
                  </div>
                  <strong>{selectedVolcanoAlert.volcano_name}</strong>
                  <div style={styles.usgsAlertDetails}>
                    Alert level: {selectedVolcanoAlert.alert_level}
                  </div>
                  <div style={styles.usgsAlertDetails}>
                    Alert colour: {selectedVolcanoAlert.color_code}
                  </div>
                  <div style={styles.usgsAlertDetails}>
                    Observatory: {selectedVolcanoAlert.obs_fullname}
                  </div>
                  <div style={styles.usgsAlertDetails}>
                    Notice issued: {selectedVolcanoAlert.sent_utc} UTC
                  </div>
                  {selectedVolcanoAlert.latitude === null && (
                    <div style={styles.usgsAlertDetails}>
                      Map coordinates were not matched in the Smithsonian catalogue.
                    </div>
                  )}
                  <a
                    href={selectedVolcanoAlert.notice_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={styles.sourceLink}
                  >
                    Open official USGS notice ↗
                  </a>
                </div>
              )}

              {volcanoAlerts.length > 0 && (
                <div style={styles.eventList}>
                  {volcanoAlerts.map((alert) => (
                    <button
                      key={alert.notice_identifier}
                      onClick={() => flyToVolcanoAlert(alert)}
                      style={styles.eventItem}
                    >
                      <span
                        style={{
                          ...styles.usgsAlertBadge,
                          background: getAlertColor(alert.color_code).toCssColorString(),
                          color: alert.color_code.toUpperCase() === 'YELLOW'
                            ? '#111827'
                            : '#ffffff',
                        }}
                      >
                        {alert.color_code}
                      </span>
                      <span style={styles.eventText}>
                        <span style={styles.eventPlace}>{alert.volcano_name}</span>
                        <span style={styles.eventDetails}>{alert.alert_level}</span>
                        <span style={styles.eventDetails}>{alert.obs_fullname}</span>
                        <span style={styles.eventDetails}>
                          Notice: {Number.isFinite(alert.sent_unixtime)
                            ? new Date(alert.sent_unixtime * 1000).toLocaleDateString()
                            : alert.sent_utc}
                        </span>
                      </span>
                      <span style={styles.eventArrow}>›</span>
                    </button>
                  ))}
                </div>
              )}

              <div style={styles.feedFooter}>
                <span>
                  Data checked: {volcanoAlertFetchedAt ? new Date(volcanoAlertFetchedAt).toLocaleString() : 'Waiting for data'}
                </span>
              </div>
              <div style={styles.feedSource}>
                Source: USGS Volcano Notification Service
                <br />Data file: GitHub Actions · Scheduled every 15 minutes
                <br />Website checks the downloaded file every 5 minutes.
                <br />Coverage: USGS monitored volcanoes in the United States and selected territories.
                <br />This is an elevated-alert feed, not a worldwide volcano-status feed.
                <br />Scheduled updates can be delayed by GitHub Actions or the source.
              </div>
            </section>

            {/* WEEKLY VOLCANIC ACTIVITY */}
            <section style={{ ...styles.panel, display: !mobileCategory || mobileCategory === 'volcano' ? 'block' : 'none' }}>
              <div style={styles.panelHeading}>
                <div>
                  <div style={styles.activityTitle}>
                    <span style={styles.activityDot} />
                    REPORTED VOLCANIC ACTIVITY
                  </div>
                  <div style={styles.panelSubtitle}>
                    Smithsonian / USGS · Weekly reports
                  </div>
                </div>
                <button
                  onClick={() => setShowActivity((value) => !value)}
                  style={styles.layerButton}
                >
                  {showActivity ? 'Hide layer' : 'Show layer'}
                </button>
              </div>

              <div style={styles.statsRow}>
                <div style={styles.statBox}>
                  <div style={styles.statNumber}>
                    {activityFeed?.events.length ?? 0}
                  </div>
                  <div style={styles.statLabel}>Activity reports</div>
                </div>
                <div style={styles.statBox}>
                  <div style={{ ...styles.statNumber, color: '#fb923c' }}>
                    {newActivityCount}
                  </div>
                  <div style={styles.statLabel}>New eruptive activity</div>
                </div>
                <div style={styles.statBox}>
                  <div style={{ ...styles.statNumber, color: '#fbbf24' }}>
                    {continuingActivityCount}
                  </div>
                  <div style={styles.statLabel}>Continuing activity</div>
                </div>
              </div>

              {activityLoading && !activityFeed && (
                <div style={styles.statusMessage}>
                  Loading official volcanic activity reports...
                </div>
              )}
              {activityError && (
                <div style={styles.errorMessage}>{activityError}</div>
              )}

              {activityFeed && (
                <>
                  {activityFeed.events.length === 0 && (
                    <div style={styles.statusMessage}>
                      The report feed loaded successfully, but it currently contains no mappable activity entries.
                    </div>
                  )}

                  {selectedActivity && (
                    <div style={styles.selectedActivity}>
                      <div style={styles.alertHeading}>
                        <span>SELECTED REPORT</span>
                        <button
                          onClick={() => setSelectedActivity(null)}
                          style={styles.dismissButton}
                        >
                          ×
                        </button>
                      </div>
                      <strong>
                        {selectedActivity.name} · {selectedActivity.country}
                      </strong>
                      <div style={styles.eventDetails}>
                        {selectedActivity.category}
                      </div>
                      <p style={styles.activityDescription}>
                        {selectedActivity.description}
                      </p>
                      <div style={styles.eventDetails}>
                        Reporting source: {selectedActivity.source}
                      </div>
                      <a
                        href={selectedActivity.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={styles.sourceLink}
                      >
                        Open official report ↗
                      </a>
                    </div>
                  )}

                  <div style={styles.eventList}>
                    {activityFeed.events.slice(0, 8).map((activity) => (
                      <button
                        key={activity.id}
                        onClick={() => flyToActivity(activity)}
                        style={styles.eventItem}
                      >
                        <span
                          style={{
                            ...styles.activityBadge,
                            background: activity.category === 'New eruptive activity'
                              ? '#9a3412'
                              : '#78350f',
                          }}
                        >
                          ▲
                        </span>
                        <span style={styles.eventText}>
                          <span style={styles.eventPlace}>
                            {activity.name} · {activity.country}
                          </span>
                          <span style={styles.eventDetails}>
                            {activity.category}
                          </span>
                          <span style={styles.eventDetails}>
                            Report period: {activity.reportPeriod}
                          </span>
                        </span>
                        <span style={styles.eventArrow}>›</span>
                      </button>
                    ))}
                  </div>

                  <div style={styles.feedFooter}>
                    <span>
                      Report published: {activityFeed.publishedAt
                        ? new Date(activityFeed.publishedAt).toLocaleString()
                        : 'Not available'}
                    </span>
                  </div>
                  <div style={styles.feedFooter}>
                    <span>
                      Data retrieved: {new Date(activityFeed.retrievedAt).toLocaleString()}
                    </span>
                  </div>
                </>
              )}

              <div style={styles.feedSource}>
                Source: Smithsonian Global Volcanism Program / USGS
                <br />Source report updated weekly, by 2300 UTC Thursday.
                <br />This is a weekly report, not a real-time sensor feed.
                <br />The report is not a comprehensive list of all global eruptions.
                <br />The website checks for report updates every 6 hours.
              </div>
            </section>
            <div style={{ display: !mobileCategory || mobileCategory === 'cyclone' ? 'block' : 'none' }}><CycloneMonitoring viewerRef={viewerRef} /></div>
            <div style={{ display: !mobileCategory || mobileCategory === 'wildfire' ? 'block' : 'none' }}><WildfireMonitoring /></div>
          </aside>
        </>
      )}

      {/* ZOOM BUTTONS */}
      <div className="wiv-mobile-zoom" style={styles.zoomControls}>
        <button onClick={zoomIn} style={styles.zoomButton}>+</button>
        <button onClick={zoomOut} style={styles.zoomButton}>−</button>
      </div>
    </main>
  )
}

const styles: Record<string, React.CSSProperties> = {
  app: {
    width: '100%',
    height: '100vh',
    position: 'relative',
    overflow: 'hidden',
    background: '#050914',
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
  },
  viewer: {
    width: '100%',
    height: '100%',
  },
  header: {
    position: 'absolute',
    top: 16,
    left: 16,
    zIndex: 20,
    padding: '11px 15px',
    borderRadius: 11,
    background: 'rgba(8,14,27,0.88)',
    border: '1px solid #263650',
    pointerEvents: 'none',
  },
  logo: {
    margin: 0,
    fontSize: 18,
    letterSpacing: 0.5,
  },
  subtitle: {
    margin: '5px 0 0',
    color: '#9fb1cc',
    fontSize: 11,
  },
  dashboardButton: {
    position: 'absolute',
    top: 20,
    right: 20,
    zIndex: 30,
    padding: '12px 17px',
    border: '1px solid #52749c',
    borderRadius: 9,
    background: 'rgba(16,29,48,0.96)',
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 5px 18px #0008',
  },
  searchPanel: {
    position: 'absolute',
    top: 20,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'min(480px, 90vw)',
    zIndex: 25,
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    background: 'rgba(16,29,48,0.96)',
    border: '1px solid #38516f',
    borderRadius: 10,
    boxShadow: '0 8px 25px #0008',
  },
  input: {
    flex: 1,
    minWidth: 0,
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: 'white',
    fontSize: 14,
  },
  searchButton: {
    padding: '9px 13px',
    border: 'none',
    borderRadius: 7,
    background: '#2563eb',
    color: 'white',
    fontWeight: 600,
    cursor: 'pointer',
  },
  clearButton: {
    background: 'transparent',
    color: 'white',
    border: 'none',
    cursor: 'pointer',
    fontSize: 22,
  },
  suggestions: {
    marginTop: 5,
    background: '#101d30',
    border: '1px solid #38516f',
    borderRadius: 10,
    overflow: 'hidden',
    maxHeight: '55vh',
    overflowY: 'auto',
  },
  suggestion: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: '12px 15px',
    background: 'transparent',
    color: 'white',
    border: 'none',
    borderBottom: '1px solid #263650',
    cursor: 'pointer',
    textAlign: 'left',
  },
  resultText: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    minWidth: 0,
  },
  details: {
    color: '#8da6c5',
    fontSize: 11,
  },
  locationType: {
    color: '#8da6c5',
    fontSize: 12,
    whiteSpace: 'nowrap',
  },
  message: {
    marginTop: 6,
    padding: 12,
    background: '#101d30',
    border: '1px solid #263650',
    borderRadius: 8,
    color: '#cbd5e1',
    fontSize: 12,
  },
  spinner: {
    color: '#60a5fa',
    fontSize: 17,
  },
  attribution: {
    marginTop: 5,
    color: '#cbd5e1',
    fontSize: 10,
    textAlign: 'right',
    textShadow: '0 1px 3px #000',
  },
  selected: {
    padding: 10,
    background: '#101d30',
    borderRadius: 8,
    color: '#80e0a0',
    fontSize: 13,
  },
  backdrop: {
    position: 'absolute',
    inset: 0,
    zIndex: 35,
    border: 'none',
    background: 'rgba(0,0,0,0.20)',
    cursor: 'default',
  },
  remainingSidebar: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    zIndex: 41,
    width: 'min(340px, 30vw)',
    boxSizing: 'border-box',
    overflowY: 'auto',
    padding: 16,
    paddingTop: 18,
    background: 'rgba(5,12,25,0.99)',
    borderRight: '1px solid #344967',
    boxShadow: '12px 0 35px #0009',
  },
  remainingCategory: {
    display: 'flex',
    flexDirection: 'column',
    gap: 7,
    marginBottom: 10,
    padding: 13,
    borderRadius: 9,
    background: '#101d30',
    border: '1px solid #344967',
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 600,
  },
  categoryReady: {
    color: '#4ade80',
    fontSize: 11,
  },
  categoryComing: {
    color: '#fbbf24',
    fontSize: 11,
  },
  dashboard: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
    width: 'min(440px, 38vw)',
    boxSizing: 'border-box',
    overflowY: 'auto',
    padding: 16,
    paddingTop: 18,
    background: 'rgba(5,12,25,0.98)',
    borderLeft: '1px solid #344967',
    boxShadow: '-12px 0 35px #0009',
  },
  dashboardHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 14,
    marginBottom: 14,
    borderBottom: '1px solid #263650',
  },
  dashboardDescription: {
    margin: '6px 0 0',
    color: '#91a7c4',
    fontSize: 11,
    lineHeight: 1.5,
  },
  closeButton: {
    width: 34,
    height: 34,
    border: '1px solid #45617f',
    borderRadius: 8,
    background: '#172a42',
    color: '#ffffff',
    fontSize: 23,
    cursor: 'pointer',
  },
  panel: {
    marginBottom: 14,
    padding: 14,
    borderRadius: 12,
    background: 'rgba(8,14,27,0.98)',
    border: '1px solid #344967',
    boxShadow: '0 5px 18px #0005',
  },
  panelHeading: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  panelTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    fontWeight: 700,
  },
  liveDot: {
    width: 9,
    height: 9,
    borderRadius: '50%',
    background: '#ef4444',
    boxShadow: '0 0 9px #ef4444',
  },
  weatherTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    fontWeight: 700,
  },
  weatherDot: {
    width: 9,
    height: 9,
    borderRadius: '50%',
    background: '#38bdf8',
    boxShadow: '0 0 9px #38bdf8',
  },
  weatherBadge: {
    minWidth: 48,
    height: 38,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    color: '#111827',
    fontWeight: 800,
    fontSize: 13,
  },
  volcanoTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    fontWeight: 700,
  },
  volcanoDot: {
    width: 9,
    height: 9,
    borderRadius: '50%',
    background: '#fb7135',
    boxShadow: '0 0 9px #fb7135',
  },
  usgsAlertTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    fontWeight: 700,
  },
  usgsAlertDot: {
    width: 9,
    height: 9,
    borderRadius: '50%',
    background: '#facc15',
    boxShadow: '0 0 9px #facc15',
  },
  activityTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    fontWeight: 700,
  },
  activityDot: {
    width: 9,
    height: 9,
    borderRadius: '50%',
    background: '#fb923c',
    boxShadow: '0 0 9px #fb923c',
  },
  panelSubtitle: {
    marginTop: 5,
    color: '#91a7c4',
    fontSize: 11,
  },
  layerButton: {
    padding: '7px 10px',
    background: '#1c3554',
    color: 'white',
    border: '1px solid #466080',
    borderRadius: 7,
    cursor: 'pointer',
    fontSize: 11,
    whiteSpace: 'nowrap',
  },
  statsRow: {
    display: 'flex',
    gap: 8,
    marginTop: 12,
  },
  statBox: {
    flex: 1,
    minWidth: 0,
    padding: 10,
    background: '#13243a',
    borderRadius: 8,
  },
  statNumber: {
    fontSize: 21,
    fontWeight: 700,
    color: '#f8fafc',
  },
  statLabel: {
    marginTop: 3,
    fontSize: 10,
    color: '#9fb1cc',
  },
  volcanoCount: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    padding: 10,
    background: '#13243a',
    borderRadius: 8,
  },
  notificationRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
    padding: 10,
    background: '#13243a',
    border: '1px solid #344967',
    borderRadius: 8,
  },
  notificationText: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    fontSize: 11,
  },
  notificationButton: {
    padding: '7px 11px',
    background: '#2563eb',
    color: 'white',
    border: 'none',
    borderRadius: 7,
    cursor: 'pointer',
    fontSize: 11,
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  enabledLabel: {
    color: '#86efac',
    fontSize: 11,
    fontWeight: 700,
    whiteSpace: 'nowrap',
  },
  alertBanner: {
    marginTop: 10,
    padding: 11,
    background: '#481d26',
    border: '1px solid #ef4444',
    borderRadius: 9,
  },
  alertHeading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    color: '#fecaca',
    fontSize: 11,
    fontWeight: 800,
  },
  dismissButton: {
    background: 'transparent',
    color: '#fecaca',
    border: 'none',
    cursor: 'pointer',
    fontSize: 20,
  },
  alertMagnitude: {
    marginTop: 8,
    fontSize: 26,
    fontWeight: 800,
    color: '#ffffff',
  },
  alertPlace: {
    marginTop: 4,
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 600,
  },
  alertTime: {
    marginTop: 5,
    color: '#fecaca',
    fontSize: 10,
  },
  alertViewButton: {
    marginTop: 10,
    padding: '8px 12px',
    background: '#b91c1c',
    color: 'white',
    border: '1px solid #f87171',
    borderRadius: 7,
    cursor: 'pointer',
    fontSize: 11,
    fontWeight: 700,
  },
  statusMessage: {
    padding: 12,
    marginTop: 10,
    background: '#13243a',
    borderRadius: 8,
    color: '#cbd5e1',
    fontSize: 12,
  },
  errorMessage: {
    padding: 10,
    marginTop: 10,
    background: '#451d26',
    borderRadius: 8,
    color: '#fecaca',
    fontSize: 11,
  },
  eventList: {
    marginTop: 10,
    display: 'flex',
    flexDirection: 'column',
    gap: 5,
  },
  eventItem: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: 9,
    border: '1px solid #263c58',
    borderRadius: 8,
    background: '#101d30',
    color: 'white',
    cursor: 'pointer',
    textAlign: 'left',
  },
  magnitudeBadge: {
    minWidth: 38,
    height: 38,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    color: '#101827',
    fontWeight: 800,
    fontSize: 12,
  },
  volcanoBadge: {
    minWidth: 38,
    height: 38,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    background: '#78350f',
    color: '#fed7aa',
    fontWeight: 800,
    fontSize: 17,
  },
  activityBadge: {
    minWidth: 38,
    height: 38,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    color: '#fed7aa',
    fontWeight: 800,
    fontSize: 17,
  },
  usgsAlertBadge: {
    minWidth: 55,
    height: 38,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    fontWeight: 800,
    fontSize: 10,
  },
  eventText: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  eventPlace: {
    fontSize: 11,
    fontWeight: 600,
    lineHeight: 1.3,
  },
  eventDetails: {
    color: '#91a7c4',
    fontSize: 10,
    lineHeight: 1.5,
  },
  eventArrow: {
    color: '#9fb1cc',
    fontSize: 23,
  },
  feedFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 12,
    color: '#91a7c4',
    fontSize: 9,
  },
  feedSource: {
    marginTop: 7,
    color: '#91a7c4',
    fontSize: 9,
    lineHeight: 1.5,
  },
  selectedActivity: {
    marginTop: 10,
    padding: 10,
    background: '#30251d',
    border: '1px solid #8a4b25',
    borderRadius: 8,
    fontSize: 11,
    lineHeight: 1.5,
  },
  selectedUSGSAlert: {
    marginTop: 10,
    padding: 10,
    background: '#302c1d',
    border: '1px solid #9a6b27',
    borderRadius: 8,
    fontSize: 11,
    lineHeight: 1.5,
  },
  usgsAlertDetails: {
    marginTop: 5,
    color: '#cbd5e1',
    fontSize: 10,
  },
  activityDescription: {
    color: '#e2e8f0',
    fontSize: 11,
    lineHeight: 1.5,
  },
  sourceLink: {
    display: 'inline-block',
    marginTop: 8,
    color: '#93c5fd',
    fontSize: 11,
  },
  zoomControls: {
    position: 'absolute',
    right: 20,
    bottom: 25,
    zIndex: 20,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  zoomButton: {
    width: 42,
    height: 42,
    borderRadius: 9,
    border: '1px solid #45617f',
    background: 'rgba(19,36,58,0.92)',
    color: 'white',
    fontSize: 25,
    cursor: 'pointer',
  },
}

export default App
