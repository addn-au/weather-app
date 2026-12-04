import { WeatherStrategy } from './WeatherStrategy.js';

const MOCK_PROVIDER_7_DAY_FORECAST = [
    { date: '2026-12-03', tempMax: 24, tempMin: 14, temperature: 22.5, conditions: 'Partly Cloudy', humidity: 55, windSpeed: 16, uvIndex: 6 },
    { date: '2026-12-04', tempMax: 26, tempMin: 15, temperature: 24.0, conditions: 'Sunny', humidity: 48, windSpeed: 12, uvIndex: 8 },
    { date: '2026-12-05', tempMax: 21, tempMin: 13, temperature: 18.5, conditions: 'Light Rain', humidity: 72, windSpeed: 24, uvIndex: 3 },
    { date: '2026-12-06', tempMax: 23, tempMin: 12, temperature: 20.0, conditions: 'Clear', humidity: 50, windSpeed: 14, uvIndex: 7 },
    { date: '2026-12-07', tempMax: 25, tempMin: 14, temperature: 23.0, conditions: 'Sunny', humidity: 45, windSpeed: 11, uvIndex: 9 },
    { date: '2026-12-08', tempMax: 22, tempMin: 14, temperature: 19.5, conditions: 'Cloudy', humidity: 60, windSpeed: 19, uvIndex: 4 },
    { date: '2026-12-09', tempMax: 20, tempMin: 11, temperature: 17.5, conditions: 'Showers', humidity: 78, windSpeed: 28, uvIndex: 2 },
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
            forecast: MOCK_PROVIDER_7_DAY_FORECAST.slice(0, days),
            provider: 'mock',
        };
    }
}