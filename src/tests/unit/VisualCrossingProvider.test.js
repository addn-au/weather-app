import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { VisualCrossingProvider } from '../../providers/VisualCrossingProvider.js';

const MOCK_7_DAY_FORECAST = [
    { datetime: '2026-12-03', tempmax: 24, tempmin: 14, temp: 22.5, conditions: 'Partly Cloudy', humidity: 55, windspeed: 16, uvindex: 6 },
    { datetime: '2026-12-04', tempmax: 26, tempmin: 15, temp: 24.0, conditions: 'Sunny', humidity: 48, windspeed: 12, uvindex: 8 },
    { datetime: '2026-12-05', tempmax: 21, tempmin: 13, temp: 18.5, conditions: 'Light Rain', humidity: 72, windspeed: 24, uvindex: 3 },
    { datetime: '2026-12-06', tempmax: 23, tempmin: 12, temp: 20.0, conditions: 'Clear', humidity: 50, windspeed: 14, uvindex: 7 },
    { datetime: '2026-12-07', tempmax: 25, tempmin: 14, temp: 23.0, conditions: 'Sunny', humidity: 45, windspeed: 11, uvindex: 9 },
    { datetime: '2026-12-08', tempmax: 22, tempmin: 14, temp: 19.5, conditions: 'Cloudy', humidity: 60, windspeed: 19, uvindex: 4 },
    { datetime: '2026-12-09', tempmax: 20, tempmin: 11, temp: 17.5, conditions: 'Showers', humidity: 78, windspeed: 28, uvindex: 2 },
];

const mockRawApiResponse = {
    resolvedAddress: 'Melbourne, VIC, Australia',
    timezone: 'Australia/Melbourne',
    currentConditions: {
        temp: 21.5,
        conditions: 'Mostly Sunny',
        humidity: 52,
    },
    days: MOCK_7_DAY_FORECAST,
};

describe('VisualCrossingProvider Unit Tests', () => {
    let mockFetch; // Mock fetch function
    let provider; // Instance of VisualCrossingProvider

    beforeEach(() => {
        mockFetch = vi.fn(); // Create a mock fetch function
        provider = new VisualCrossingProvider('test_api_key', mockFetch);
    });

    afterEach(() => {
        vi.useRealTimers(); // Reset timers after each test
        vi.restoreAllMocks(); // Restore all mocks after each test
    });

    it('throws an error if constructed without an API key', () => {
        expect(() => new VisualCrossingProvider()).toThrow(
            'VisualCrossingProvider requires an API key'
        );
    });

    it('200 OK: fetches and normalises a 7-day forecast successfully when days = 7', async () => {
        mockFetch.mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => (mockRawApiResponse)
        });

        const result = await provider.getWeather('Melbourne', 7);

        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(mockFetch.mock.calls[0][0]).toContain('Melbourne'); // Check if the URL contains the city name
        expect(mockFetch.mock.calls[0][0]).toContain('test_api_key'); // Check if the URL contains the API key
        expect(result.city).toBe(mockRawApiResponse.resolvedAddress);
        expect(result.forecast.length).toBe(7);
        MOCK_7_DAY_FORECAST.forEach((expectedDay, index) => {
            expect(result.forecast[index].date).toEqual(expectedDay.datetime);
            expect(result.forecast[index].tempMax).toEqual(expectedDay.tempmax);
            expect(result.forecast[index].tempMin).toEqual(expectedDay.tempmin);
            expect(result.forecast[index].temperature).toEqual(expectedDay.temp);
            expect(result.forecast[index].conditions).toEqual(expectedDay.conditions);
            expect(result.forecast[index].humidity).toEqual(expectedDay.humidity);
            expect(result.forecast[index].windSpeed).toEqual(expectedDay.windspeed);
            expect(result.forecast[index].uvIndex).toEqual(expectedDay.uvindex);
        })
    });

    // Test error mapping for multiple HTTP status codes using parameterized tests
    it.each([
        [400, 'BAD_REQUEST'],
        [401, 'UNAUTHORIZED'],
        [404, 'NOT_FOUND'],
        [429, 'TOO_MANY_REQUESTS'],
        [500, 'INTERNAL_SERVER_ERROR'],
    ])('maps HTTP %i response to WeatherApiError with code %s', async (status, expectedCode) => {
        mockFetch.mockResolvedValueOnce({
            ok: false,
            status,
        });
        await provider.getWeather('Melbourne')
            .catch(error => {
                expect(error).toMatchObject({
                    name: 'WeatherApiError',
                    statusCode: status,
                    code: expectedCode,
                });
            });
    });

    // Test for timeout handling and error throwing when the 3rd-party API takes longer than 5 seconds to respond
    it('aborts and throws 504 GATEWAY_TIMEOUT if 3rd-party API freezes beyond 5 seconds', async () => {
        vi.useFakeTimers();

        // Simulate a hanging fetch that respects AbortSignal
        mockFetch.mockImplementationOnce((_url, { signal }) => {
            return new Promise((_resolve, reject) => {
                signal?.addEventListener('abort', () => {
                    reject(signal.reason || new DOMException('The operation was aborted', 'TimeoutError'));
                });
            });
        });

        const weatherPromise = provider.getWeather('Melbourne');

        // Fast-forward time by 5000ms
        vi.advanceTimersByTime(5000);

        await expect(weatherPromise).rejects.toMatchObject({
            name: 'WeatherApiError',
            statusCode: 504,
            code: 'GATEWAY_TIMEOUT',
        });
    }, 15000); // Set a timeout of 15 seconds for this test
});