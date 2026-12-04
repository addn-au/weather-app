// This is the base class for weather strategy implementations. It defines the interface that all concrete weather strategies must implement.
// The getWeather method is abstract and must be overridden by subclasses to provide specific weather data fetching logic.
export class WeatherStrategy {
    constructor(name) {
        if (!name) {
            throw new Error('WeatherStrategy subclasses must provide a provider name');
        }
        this.name = name;
    }
    async getWeather(city, days = 1) { throw new Error('getWeather method must be implemented by subclasses'); }
}
