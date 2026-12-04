import { WeatherStrategy } from './WeatherStrategy.js';

const MOCK_7_DAY_FORECAST = [
    { datetime: '2026-12-03', tempmax: 24, tempmin: 14, temp: 22.5, conditions: 'Partly Cloudy', humidity: 55, windspeed: 16, uvindex: 6 },
    { datetime: '2026-12-04', tempmax: 26, tempmin: 15, temp: 24.0, conditions: 'Sunny', humidity: 48, windspeed: 12, uvindex: 8 },
    { datetime: '2026-12-05', tempmax: 21, tempmin: 13, temp: 18.5, conditions: 'Light Rain', humidity: 72, windspeed: 24, uvindex: 3 },
    { datetime: '2026-12-06', tempmax: 23, tempmin: 12, temp: 20.0, conditions: 'Clear', humidity: 50, windspeed: 14, uvindex: 7 },
    { datetime: '2026-12-07', tempmax: 25, tempmin: 14, temp: 23.0, conditions: 'Sunny', humidity: 45, windspeed: 11, uvindex: 9 },
    { datetime: '2026-12-08', tempmax: 22, tempmin: 14, temp: 19.5, conditions: 'Cloudy', humidity: 60, windspeed: 19, uvindex: 4 },
    { datetime: '2026-12-09', tempmax: 20, tempmin: 11, temp: 17.5, conditions: 'Showers', humidity: 78, windspeed: 28, uvindex: 2 },
];

// This class is a mock implementation of a weather provider for testing purposes
// It allows for simulating various scenarios, including successful responses and error conditions
export class MockWeatherProvider extends WeatherStrategy {
    constructor() {
        super('mock');
        this.simulatedError = null;
    }

    // Programmatic error injection for automated tests
    simulateNextError(statusCode, code, message) {
        this.simulatedError = new WeatherApiError(message, statusCode, code);
    }

    clearSimulatedError() {
        this.simulatedError = null;
    }

    async getWeather(city, days = 1) {
        // 1. Check programmatic error simulation
        if (this.simulatedError) {
            const err = this.simulatedError;
            this.simulatedError = null; // Reset after throwing
            throw err;
        }

        // 2. Check prefix-based error simulation (useful for frontend offline testing)
        const normalizedCity = city.toLowerCase().trim();
        if (normalizedCity === 'sim_400') throw new WeatherApiError('Simulated Bad Request', 400, 'BAD_REQUEST');
        if (normalizedCity === 'sim_401') throw new WeatherApiError('Simulated Unauthorized', 401, 'UNAUTHORIZED');
        if (normalizedCity === 'sim_404') throw new WeatherApiError('Simulated Not Found', 404, 'NOT_FOUND');
        if (normalizedCity === 'sim_429') throw new WeatherApiError('Simulated Rate Limit', 429, 'TOO_MANY_REQUESTS');
        if (normalizedCity === 'sim_500') throw new WeatherApiError('Simulated Server Error', 500, 'INTERNAL_SERVER_ERROR');
        if (normalizedCity === 'sim_timeout') throw new WeatherApiError('Simulated Timeout', 504, 'GATEWAY_TIMEOUT');
        if (normalizedCity === 'sim_crash') throw new Error('Unexpected unhandled mock engine crash');

        // 3. Return deterministic mock weather payload
        return {
            city: city,
            timezone: 'Australia/Melbourne',
            temperature: 22.5,
            conditions: 'Partly Cloudy',
            humidity: 55,
            windSpeed: 0.3,
            uvIndex: 10,
            forecast: MOCK_7_DAY_FORECAST.slice(0, days),
            provider: 'mock',
        };
    }
}