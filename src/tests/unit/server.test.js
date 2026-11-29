import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// 1. Define mock instances and spies
const mockCacheInstance = { get: vi.fn(), set: vi.fn() };
const mockWeatherProviderInstance = { name: 'mock' };
const mockWeatherServiceInstance = { getWeather: vi.fn() };
const mockListen = vi.fn();
const mockAppInstance = { listen: mockListen };

// 2. Define constructor/factory spies (using regular functions for `new` constructors)
const MockNodeCache = vi.fn(function () {
    return mockCacheInstance;
});
const mockCreateProvider = vi.fn(() => mockWeatherProviderInstance);
const MockWeatherService = vi.fn(function () {
    return mockWeatherServiceInstance;
});
const mockBuildApp = vi.fn(() => mockAppInstance);

// 3. Mock all dependencies imported by src/server.js
vi.mock('node-cache', () => ({
    default: MockNodeCache,
}));

vi.mock('../../providers/WeatherProviderFactory.js', () => ({
    WeatherProviderFactory: {
        createProvider: mockCreateProvider,
    },
}));

vi.mock('../../services/WeatherService.js', () => ({
    WeatherService: MockWeatherService,
}));

vi.mock('../../app.js', () => ({
    buildApp: mockBuildApp,
}));

describe('server.js Entry Point Unit Tests', () => {
    const originalEnv = process.env;

    beforeEach(() => {
        vi.clearAllMocks();
        vi.resetModules(); // Force server.js to re-execute on each dynamic import

        // Reset relevant environment variables before each test
        delete process.env.CACHE_TTL_SECONDS;
        delete process.env.WEATHER_PROVIDER;
        delete process.env.PORT;

        // Reset mock provider name
        mockWeatherProviderInstance.name = 'mock';

        // Default happy-path implementation for app.listen
        mockListen.mockImplementation((opts, callback) => {
            callback(null, `http://${opts.host}:${opts.port}`);
        });
    });

    afterEach(() => {
        process.env = { ...originalEnv };
        vi.restoreAllMocks();
    });

    it('initializes dependencies with default configuration and starts listening', async () => {
        const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => { });

        await import('../../server.js');

        // Cache initialized with default TTL (600)
        expect(MockNodeCache).toHaveBeenCalledTimes(1);
        expect(MockNodeCache).toHaveBeenCalledWith({ stdTTL: 600 });

        // Provider created with default 'mock'
        expect(mockCreateProvider).toHaveBeenCalledTimes(1);
        expect(mockCreateProvider).toHaveBeenCalledWith('mock');

        // WeatherService initialized with provider and cache
        expect(MockWeatherService).toHaveBeenCalledTimes(1);
        expect(MockWeatherService).toHaveBeenCalledWith(mockWeatherProviderInstance, mockCacheInstance);

        // App built with weatherService
        expect(mockBuildApp).toHaveBeenCalledTimes(1);
        expect(mockBuildApp).toHaveBeenCalledWith({ weatherService: mockWeatherServiceInstance });

        // Server listening on default port 3000 and host 0.0.0.0
        expect(mockListen).toHaveBeenCalledTimes(1);
        expect(mockListen).toHaveBeenCalledWith(
            { port: 3000, host: '0.0.0.0' },
            expect.any(Function)
        );

        expect(consoleLogSpy).toHaveBeenCalledWith(
            'Server listening at http://0.0.0.0:3000 using [mock] provider'
        );
    });

    it('uses custom environment variables for CACHE_TTL_SECONDS, WEATHER_PROVIDER, and PORT', async () => {
        process.env.CACHE_TTL_SECONDS = '1200';
        process.env.WEATHER_PROVIDER = 'visualcrossing';
        process.env.PORT = '8080';
        mockWeatherProviderInstance.name = 'visualcrossing';

        const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => { });

        await import('../../server.js');

        expect(MockNodeCache).toHaveBeenCalledWith({ stdTTL: 1200 });
        expect(mockCreateProvider).toHaveBeenCalledWith('visualcrossing');
        expect(mockListen).toHaveBeenCalledWith(
            { port: 8080, host: '0.0.0.0' },
            expect.any(Function)
        );
        expect(consoleLogSpy).toHaveBeenCalledWith(
            'Server listening at http://0.0.0.0:8080 using [visualcrossing] provider'
        );
    });

    it('logs the error and exits with code 1 when app.listen fails', async () => {
        const startupError = new Error('EADDRINUSE: address already in use');
        mockListen.mockImplementation((opts, callback) => {
            callback(startupError);
        });

        const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });
        const processExitSpy = vi.spyOn(process, 'exit').mockImplementation(() => { });

        await import('../../server.js');

        expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
        expect(consoleErrorSpy).toHaveBeenCalledWith(startupError);
        expect(processExitSpy).toHaveBeenCalledTimes(1);
        expect(processExitSpy).toHaveBeenCalledWith(1);
    });
});
