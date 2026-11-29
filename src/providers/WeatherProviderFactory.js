import { VisualCrossingProvider } from './VisualCrossingProvider.js';
import { MockWeatherProvider } from './MockWeatherProvider.js';

// Factory class to create weather provider instances based on the specified provider name
// This class provides a static method to create instances of different weather providers
// based on the provider name passed as an argument or from environment variables
export class WeatherProviderFactory {
  static createProvider(providerName = process.env.WEATHER_PROVIDER, options = {}) {
    switch (providerName?.toLowerCase()) {
      case 'visualcrossing':
        return new VisualCrossingProvider(
          options.apiKey || process.env.VISUAL_CROSSING_API_KEY,
          options.fetchFn
        );
      case 'mock':
        return new MockWeatherProvider();
      default:
        throw new Error(`Unsupported weather provider: "${providerName}"`);
    }
  }
}