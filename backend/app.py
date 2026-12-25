
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import requests

app = FastAPI(title="WinterWise Safety Intelligence")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

GEO = "https://geocoding-api.open-meteo.com/v1/search"
WEATHER = "https://api.open-meteo.com/v1/forecast"

def analyze_hour(hour, activity):
    score = 100
    reasons = []

    temp = hour["temperature"]
    wind = hour["wind_speed"]
    rain = hour["precipitation"]
    visibility = hour["visibility"]

    if visibility < 1000:
        score -= 45
        reasons.append("Very poor visibility")
    elif visibility < 5000:
        score -= 25
        reasons.append("Reduced visibility")

    if rain >= 2:
        score -= 30
        reasons.append("Heavy precipitation")
    elif rain > 0:
        score -= 12
        reasons.append("Rain may affect conditions")

    if wind >= 40:
        score -= 30
        reasons.append("Strong winds")
    elif wind >= 25:
        score -= 15
        reasons.append("Moderate to strong winds")

    if temp >= 40:
        score -= 35
        reasons.append("Extreme heat")
    elif temp >= 35:
        score -= 20
        reasons.append("High temperature")
    elif temp <= 5:
        score -= 15
        reasons.append("Very cold conditions")

    if activity == "cycling":
        if wind >= 20:
            score -= 15
            reasons.append("Wind may affect cycling stability")
        if rain > 0:
            score -= 10
            reasons.append("Wet surfaces may affect cycling")

    elif activity == "walking":
        if temp >= 32:
            score -= 10
            reasons.append("Heat may make walking uncomfortable")

    elif activity == "sports":
        if temp >= 30:
            score -= 20
            reasons.append("Heat may increase outdoor exertion risk")
        if wind >= 25:
            score -= 10
            reasons.append("Wind may affect outdoor sports")

    elif activity == "travel":
        if visibility < 5000:
            score -= 20
            reasons.append("Visibility may affect travel")
        if rain > 0:
            score -= 10
            reasons.append("Rain may affect road conditions")

    score = max(0, min(100, score))

    if score >= 80:
        risk = "Low"
    elif score >= 60:
        risk = "Moderate"
    elif score >= 35:
        risk = "High"
    else:
        risk = "Severe"

    if not reasons:
        reasons.append("No major risk indicators detected in available forecast data")

    return {
        "safety_score": score,
        "risk_level": risk,
        "reasons": reasons
    }

@app.get("/")
def home():
    return {
        "project": "WinterWise",
        "status": "Weather Intelligence Online"
    }

@app.get("/api/analyze")
def analyze(city: str, activity: str = "walking"):
    try:
        location_response = requests.get(
            GEO,
            params={"name": city, "count": 1, "language": "en", "format": "json"},
            timeout=15
        )
        location_response.raise_for_status()
        places = location_response.json().get("results", [])

        if not places:
            raise HTTPException(status_code=404, detail="City not found")

        place = places[0]

        weather_response = requests.get(
            WEATHER,
            params={
                "latitude": place["latitude"],
                "longitude": place["longitude"],
                "hourly": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,visibility,weather_code",
                "forecast_days": 2,
                "timezone": "auto"
            },
            timeout=20
        )
        weather_response.raise_for_status()
        hourly = weather_response.json()["hourly"]

        forecast = []

        for i in range(min(24, len(hourly["time"]))):
            hour = {
                "time": hourly["time"][i],
                "temperature": hourly["temperature_2m"][i],
                "humidity": hourly["relative_humidity_2m"][i],
                "precipitation": hourly["precipitation"][i],
                "wind_speed": hourly["wind_speed_10m"][i],
                "visibility": hourly["visibility"][i],
                "weather_code": hourly["weather_code"][i]
            }

            hour.update(analyze_hour(hour, activity))
            forecast.append(hour)

        best = max(forecast, key=lambda x: x["safety_score"])

        return {
            "project": "WinterWise",
            "location": place["name"],
            "country": place.get("country", ""),
            "activity": activity,
            "forecast": forecast,
            "best_time": best,
            "source": "Open-Meteo",
            "notice": "Forecast-based guidance, not a guarantee of safety"
        }

    except requests.RequestException:
        raise HTTPException(status_code=502, detail="Weather service unavailable")
