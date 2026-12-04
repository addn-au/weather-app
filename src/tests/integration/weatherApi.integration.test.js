import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import NodeCache from 'node-cache';
import { buildApp } from '../../app.js';
import { WeatherService } from '../../services/WeatherService.js';
import { WeatherProviderFactory } from '../../providers/WeatherProviderFactory.js';
import { WeatherApiError } from '../../errors/WeatherApiError.js';

describe('Weather API Integration Tests', () => {
  let app;
  let cache;
  let provider;
  let weatherService;

  beforeEach(() => {
    // Wire up real dependencies just like src/server.js
    cache = new NodeCache({ stdTTL: 600 });
    provider = WeatherProviderFactory.createProvider('mock');
    weatherService = new WeatherService(provider, cache);
    app = buildApp({ weatherService });
  });

  afterEach(async () => {
    cache.flushAll();
    cache.close();
    await app.close();
    vi.restoreAllMocks();
  });

  it('GET /api/weather/:city fetches from provider first, then serves from cache on repeat requests', async () => {
    const getWeatherSpy = vi.spyOn(provider, 'getWeather');

    // 1. First request -> cache miss -> fetches from provider
    const firstResponse = await app.inject({
      method: 'GET',
      url: '/api/weather/Melbourne',
    });

    expect(firstResponse.statusCode).toBe(200);
    const firstBody = firstResponse.json();
    expect(firstBody).toEqual({
      source: 'provider',
      data: expect.any(Object),
    });
    expect(firstBody.source).toBe('provider');
    expect(firstBody.data.city).toBe('Melbourne');
    expect(firstBody.data.forecast).toHaveLength(1);
    expect(getWeatherSpy).toHaveBeenCalledTimes(1);
    expect(getWeatherSpy).toHaveBeenCalledWith('Melbourne', 1); // Default days = 1

    // 2. Second request (even with different casing/whitespace) -> cache hit
    const secondResponse = await app.inject({
      method: 'GET',
      url: '/api/weather/%20melbourne%20',
    });

    expect(secondResponse.statusCode).toBe(200);
    const secondBody = secondResponse.json();
    expect(secondBody).toEqual({
      source: 'cache',
      data: firstBody.data,
    });
    // Provider should NOT be called a second time
    expect(getWeatherSpy).toHaveBeenCalledTimes(1);
  });

  it('GET /api/weather/:city?days=7 returns a 7-day forecast and caches separately from 1-day requests', async () => {
    const getWeatherSpy = vi.spyOn(provider, 'getWeather');

    // Populate 1-day cache first
    await app.inject({
      method: 'GET',
      url: '/api/weather/Melbourne',
    });

    // Request 7-day forecast -> should NOT collide with 1-day cache
    const sevenDayResponse = await app.inject({
      method: 'GET',
      url: '/api/weather/Melbourne?days=7',
    });

    expect(sevenDayResponse.statusCode).toBe(200);
    const sevenDayBody = sevenDayResponse.json();
    expect(sevenDayBody.source).toBe('provider');
    expect(sevenDayBody.data.forecast).toHaveLength(7);
    expect(sevenDayBody.data.forecast[0]).toEqual({
      date: expect.any(String),
      tempMax: expect.any(Number),
      tempMin: expect.any(Number),
      temperature: expect.any(Number),
      conditions: expect.any(String),
      humidity: expect.any(Number),
      windSpeed: expect.any(Number),
      uvIndex: expect.any(Number),
    });
    expect(getWeatherSpy).toHaveBeenCalledTimes(2);
    expect(getWeatherSpy).toHaveBeenLastCalledWith('Melbourne', 7);
  });

  it.each(['0', '8', '-1', '3.5', 'abc'])(
    'returns 400 BAD_REQUEST when days query parameter is invalid (%s)',
    async (invalidDays) => {
      const response = await app.inject({
        method: 'GET',
        url: `/api/weather/Melbourne?days=${invalidDays}`,
      });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({
        error: 'BAD_REQUEST',
        message: 'Query parameter "days" must be an integer between 1 and 7',
      });
    }
  );

  it('returns 400 BAD_REQUEST when the city parameter is blank whitespace', async () => {
    // %20 decodes to ' ', which reaches the route handler and triggers city.trim() === ''
    const response = await app.inject({
      method: 'GET',
      url: '/api/weather/%20',
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({
      error: 'BAD_REQUEST',
      message: 'City parameter is required',
    });
  });

  it('returns custom status code and error payload when provider throws WeatherApiError', async () => {
    vi.spyOn(provider, 'getWeather').mockRejectedValueOnce(
      new WeatherApiError('City not found', 404, 'CITY_NOT_FOUND')
    );

    const response = await app.inject({
      method: 'GET',
      url: '/api/weather/Atlantis',
    });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: 'CITY_NOT_FOUND',
      message: 'City not found',
    });

    // Ensure failed responses are NOT cached
    expect(cache.get('weather:atlantis')).toBeUndefined();
  });

  it('returns 500 INTERNAL_SERVER_ERROR when an unexpected error occurs', async () => {
    vi.spyOn(provider, 'getWeather').mockRejectedValueOnce(
      new Error('Unexpected database or network failure')
    );

    const response = await app.inject({
      method: 'GET',
      url: '/api/weather/Sydney',
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
    });
  });
});
