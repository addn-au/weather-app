import Fastify from 'fastify';
import { WeatherApiError } from './errors/WeatherApiError.js';

// Build and configure the Fastify application
// This function takes a weatherService instance as a dependency and sets up the routes and error handling
export function buildApp({ weatherService }) {
    const app = Fastify({ logger: true });

    // Route to fetch weather data for a given city
    app.get('/api/weather/:city', async (request, reply) => {
        const { city } = request.params;
        if (!city || city.trim() === '') {
            throw new WeatherApiError('City parameter is required', 400, 'BAD_REQUEST');
        }

        const rawDays = request.query.days;
        const days = rawDays === undefined ? 1 : Number(rawDays);

        if (!Number.isInteger(days) || days < 1 || days > 7) {
            throw new WeatherApiError(
                'Query parameter "days" must be an integer between 1 and 7',
                400,
                'BAD_REQUEST'
            );
        }

        const result = await weatherService.fetchWeather(city, days);
        return reply.code(200).send(result);
    });


    // Centralized error handler
    app.setErrorHandler((error, request, reply) => {
        if (error instanceof WeatherApiError) {
            return reply.code(error.statusCode).send({
                error: error.code,
                message: error.message,
            });
        }

        // Unhandled crashes return 500
        return reply.code(500).send({
            error: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected error occurred',
        });
    });

    return app;
}