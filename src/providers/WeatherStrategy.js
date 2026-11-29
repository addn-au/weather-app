// This is the base class for weather strategy implementations. It defines the interface that all concrete weather strategies must implement.
// The getWeather method is abstract and must be overridden by subclasses to provide specific weather data fetching logic.
export class WeatherStrategy {
    async getWeather(city) { throw new Error('getWeather method must be implemented by subclasses'); }
}
