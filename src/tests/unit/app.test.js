import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildApp } from '../../app.js';
import { WeatherApiError } from '../../errors/WeatherApiError.js';

describe('app.js Unit Tests', () => {
  let mockWeatherService;
  let app;

  beforeEach(() => {
    // Isolate app.js by stubbing the WeatherService dependency
    mockWeatherService = {
      fetchWeather: vi.fn(),
    };
    app = buildApp({ weatherService: mockWeatherService });
  });

  describe('GET /api/weather/:city - Valid Requests', () => {
    it('returns 200 OK with weather data when a valid city is provided', async () => {
      const mockPayload = {
        source: 'provider',
        data: {
          city: 'Melbourne',
          timezone: 'Australia/Melbourne',
          temperature: 21.5,
          conditions: 'Clear',
          humidity: 50,
          provider: 'mock',
        },
      };

      mockWeatherService.fetchWeather.mockResolvedValueOnce(mockPayload);

      const response = await app.inject({
        method: 'GET',
        url: '/api/weather/Melbourne',
      });

      expect(response.statusCode).toBe(200);
      expect(mockWeatherService.fetchWeather).toHaveBeenCalledTimes(1);
      expect(mockWeatherService.fetchWeather).toHaveBeenCalledWith('Melbourne', 1); // Default days = 1
      expect(response.json()).toEqual(mockPayload);
    });

    it('accepts valid "days" query parameters between 1 and 7', async () => {
      mockWeatherService.fetchWeather.mockResolvedValue({ source: 'cache', data: {} });

      for (const days of [1, 4, 7]) {
        const response = await app.inject({
          method: 'GET',
          url: `/api/weather/Sydney?days=${days}`,
        });

        expect(response.statusCode).toBe(200);
      }

      expect(mockWeatherService.fetchWeather).toHaveBeenCalledTimes(3);
    });
  });

  describe('GET /api/weather/:city - Input Validation (400)', () => {
    it('returns 400 BAD_REQUEST when the city parameter is empty or whitespace', async () => {
      // URL-encoded space (%20) triggers the `city.trim() === ''` check in app.js
      const response = await app.inject({
        method: 'GET',
        url: '/api/weather/%20%20',
      });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({
        error: 'BAD_REQUEST',
        message: 'City parameter is required',
      });
      expect(mockWeatherService.fetchWeather).not.toHaveBeenCalled();
    });

    it.each(['0', '8', '-1', '3.5', 'abc', ''])(
      'returns 400 when "days" query parameter is invalid ("%s")',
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
        expect(mockWeatherService.fetchWeather).not.toHaveBeenCalled();
      }
    );
  });

  describe('Centralized Error Handler', () => {
    // Test that the app correctly maps WeatherApiError instances to the appropriate HTTP status codes and payloads
    it.each([
      [400, 'BAD_REQUEST', 'Invalid parameter'],
      [401, 'UNAUTHORIZED', 'Invalid API key'],
      [404, 'NOT_FOUND', 'Endpoint not found'],
      [429, 'TOO_MANY_REQUESTS', 'Rate limit exceeded'],
      [500, 'INTERNAL_SERVER_ERROR', '3rd-party error'],
      [502, 'BAD_GATEWAY', 'Network failure'],
      [504, 'GATEWAY_TIMEOUT', 'Request timed out'],
    ])('maps WeatherApiError (%i %s) to the expected HTTP status and payload', async (statusCode, code, message) => {
      mockWeatherService.fetchWeather.mockRejectedValueOnce(
        new WeatherApiError(message, statusCode, code)
      );

      const response = await app.inject({
        method: 'GET',
        url: '/api/weather/Melbourne',
      });

      expect(response.statusCode).toBe(statusCode);
      expect(response.json()).toEqual({
        error: code,
        message,
      });
    });

    it('catches unexpected errors and returns 500 INTERNAL_SERVER_ERROR without leaking internal details', async () => {
      mockWeatherService.fetchWeather.mockRejectedValueOnce(
        new Error('Sensitive internal crash message')
      );

      const response = await app.inject({
        method: 'GET',
        url: '/api/weather/Melbourne',
      });

      expect(response.statusCode).toBe(500);
      expect(response.json()).toEqual({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      });
    });

    it('returns 404 when requesting an undefined route', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/invalid-route',
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
