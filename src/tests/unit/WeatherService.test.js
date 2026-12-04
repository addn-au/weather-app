import { describe, expect, it, vi, beforeEach } from 'vitest';
import NodeCache from 'node-cache';
import { WeatherService } from '../../services/WeatherService.js';

const MOCK_7_DAY_FORECAST = [
  {"date": "2026-12-03", "tempMax": 24, "tempMin": 14, "temperature": 22.5, "conditions": "Partly Cloudy", "humidity": 55, "windSpeed": 16, "uvIndex": 6},
  {"date": "2026-12-04", "tempMax": 26, "tempMin": 15, "temperature": 24, "conditions": "Sunny", "humidity": 48, "windSpeed": 12, "uvIndex": 8},
  {"date": "2026-12-05", "tempMax": 21, "tempMin": 13, "temperature": 18.5, "conditions": "Light Rain", "humidity": 72, "windSpeed": 24, "uvIndex": 3},
  {"date": "2026-12-06", "tempMax": 23, "tempMin": 12, "temperature": 20, "conditions": "Clear", "humidity": 50, "windSpeed": 14, "uvIndex": 7},
  {"date": "2026-12-07", "tempMax": 25, "tempMin": 14, "temperature": 23, "conditions": "Sunny", "humidity": 45, "windSpeed": 11, "uvIndex": 9},
  {"date": "2026-12-08", "tempMax": 22, "tempMin": 14, "temperature": 19.5, "conditions": "Cloudy", "humidity": 60, "windSpeed": 19, "uvIndex": 4},
  {"date": "2026-12-09", "tempMax": 20, "tempMin": 11, "temperature": 17.5, "conditions": "Showers", "humidity": 78, "windSpeed": 28, "uvIndex": 2}
];

describe('WeatherService Unit Tests', () => {
    let mockProvider;
    let weatherService;
    let cache;

    beforeEach(() => {
        // 1. Create a fresh mock provider before each test
        mockProvider = {
            getWeather: vi.fn(),
        };

        // 2. Use a real NodeCache instance (it runs in-memory and is very fast)
        cache = new NodeCache({ stdTTL: 600 });

        // 3. Inject dependencies into the service
        weatherService = new WeatherService(mockProvider, cache);
    });

    it('fetches from provider and caches data on a cache miss', async () => {
        const mockWeatherData = {
            city: 'Melbourne',
            temperature: 22.5,
            conditions: 'Partly Cloudy',
            forecast: MOCK_7_DAY_FORECAST
        };

        mockProvider.getWeather.mockResolvedValueOnce(mockWeatherData);

        const result = await weatherService.fetchWeather('Melbourne', 7);

        expect(result).toEqual({
            source: 'provider',
            data: mockWeatherData,
        });
        expect(mockProvider.getWeather).toHaveBeenCalledTimes(1);
        expect(mockProvider.getWeather).toHaveBeenCalledWith('Melbourne', 7);

        // Verify the data was actually saved in the cach7
        expect(cache.get('weather:melbourne:7')).toEqual(mockWeatherData);
    });

    it('returns cached data without calling provider on a cache hit', async () => {
        const cachedWeatherData = {
            city: 'Sydney',
            temp: 18,
            condition: 'Cloudy',
            forecast: MOCK_7_DAY_FORECAST
        };
        cache.set('weather:sydney:7', cachedWeatherData);

        const result = await weatherService.fetchWeather('Sydney', 7);

        expect(result).toEqual({
            source: 'cache',
            data: cachedWeatherData,
        });
        // Provider should not be touched
        expect(mockProvider.getWeather).not.toHaveBeenCalled();
    });

    it('normalizes city names (casing and whitespace) for cache lookups', async () => {
        const mockWeatherData = {
            city: 'Brisbane',
            temp: 25,
            condition: 'Clear',
            forecast: MOCK_7_DAY_FORECAST
        };
        mockProvider.getWeather.mockResolvedValueOnce(mockWeatherData);

        // First call populates the cache
        await weatherService.fetchWeather('Brisbane');

        // Second call uses messy formatting
        const result = await weatherService.fetchWeather('  bRiSbAnE   ');

        expect(result).toEqual({
            source: 'cache',
            data: mockWeatherData,
        });
        expect(mockProvider.getWeather).toHaveBeenCalledTimes(1);
    });

    it('propagates errors and does not cache failed provider responses', async () => {
        const apiError = new Error('Provider API timeout');
        mockProvider.getWeather.mockRejectedValueOnce(apiError);

        // Expect the service to reject with the provider's error
        await expect(weatherService.fetchWeather('Perth')).rejects.toThrow(
            'Provider API timeout'
        );

        // Ensure nothing was written to the cache
        expect(cache.get('weather:perth')).toBeUndefined();
    });
});
