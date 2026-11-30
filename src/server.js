import NodeCache from 'node-cache';
import { WeatherProviderFactory } from './providers/WeatherProviderFactory.js';
import { WeatherService } from './services/WeatherService.js';
import { buildApp } from './app.js';

// 1. Initialize dependencies based on environment variables
const ttl = Number(process.env.CACHE_TTL_SECONDS) || 600;
const cache = new NodeCache({ stdTTL: ttl });
console.log("process.env.WEATHER_PROVIDER =", process.env.WEATHER_PROVIDER);
const provider = WeatherProviderFactory.createProvider(process.env.WEATHER_PROVIDER || 'mock');
const weatherService = new WeatherService(provider, cache);
const app = buildApp({ weatherService });

// 2. Start the Fastify server and listen on the specified port
const port = Number(process.env.PORT) || 3000;
app.listen({ port, host: '0.0.0.0' }, (err, address) => {
    if (err) {
        console.error(err);
        process.exit(1);
    }
    console.log(`Server listening at ${address} using [${provider.name}] provider`);
});
