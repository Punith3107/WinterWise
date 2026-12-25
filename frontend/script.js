
const canvas = document.getElementById("snow");
const ctx = canvas.getContext("2d");
const cityInput = document.getElementById("city");
const activityInput = document.getElementById("activity");
const analyzeBtn = document.getElementById("analyzeBtn");
const results = document.getElementById("results");

let snowflakes = [];

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    snowflakes = Array.from({ length: 100 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 3 + 1,
        speed: Math.random() * 1.5 + 0.5
    }));
}

function drawSnow() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();

    snowflakes.forEach(flake => {
        ctx.moveTo(flake.x, flake.y);
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        flake.y += flake.speed;

        if (flake.y > canvas.height) {
            flake.y = 0;
            flake.x = Math.random() * canvas.width;
        }
    });

    ctx.fill();
    requestAnimationFrame(drawSnow);
}

resizeCanvas();
drawSnow();
window.addEventListener("resize", resizeCanvas);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function getRiskColor(risk) {
    const level = String(risk || "").toLowerCase();

    if (level === "low") return "#63e6be";
    if (level === "moderate") return "#ffd166";
    if (level === "high") return "#ff9f43";
    return "#ff6b6b";
}

function formatTime(value) {
    if (!value) return "Unknown time";

    return String(value).replace("T", " ").slice(0, 16);
}

function renderWeather(data) {
    const best = data.best_time || {};
    const forecast = data.forecast || [];
    const score = best.safety_score ?? 0;
    const risk = best.risk_level || "Unknown";
    const color = getRiskColor(risk);
    const reasons = best.reasons || [];

    results.innerHTML = `
        <div class="result-card">
            <h2>❄ Weather Intelligence Online</h2>

            <p>Forecast for <strong>
                ${escapeHTML(data.location || cityInput.value)},
                ${escapeHTML(data.country || "")}
            </strong></p>

            <div style="margin:22px 0">
                <h3>Winter Time Machine</h3>
                <p>Recommended time:
                    <strong>${escapeHTML(formatTime(best.time || best.datetime || best.hour))}</strong>
                </p>

                <div style="font-size:38px;font-weight:bold;color:${color}">
                    ${escapeHTML(score)}/100
                </div>

                <div style="background:#26384a;border-radius:20px;height:12px;overflow:hidden">
                    <div style="width:${Math.max(0,Math.min(100,Number(score)))}%;
                    background:${color};height:12px;border-radius:20px"></div>
                </div>

                <p style="color:${color};font-weight:bold">
                    ${escapeHTML(risk)} Risk
                </p>
            </div>

            <h3>Recommended Conditions</h3>
            <p>🌡 ${escapeHTML(best.temperature ?? "N/A")}°C</p>
            <p>💨 Wind: ${escapeHTML(best.wind_speed ?? best.wind ?? "N/A")} km/h</p>
            <p>🌧 Rain: ${escapeHTML(best.precipitation ?? best.rain ?? "N/A")} mm</p>
            <p>👁 Visibility: ${escapeHTML(best.visibility ?? "N/A")} m</p>

            <h3>Why this time?</h3>
            <ul>
                ${reasons.length
                    ? reasons.map(reason => `<li>${escapeHTML(reason)}</li>`).join("")
                    : "<li>Recommendation based on available forecast indicators.</li>"
                }
            </ul>

            <h3>Upcoming Forecast</h3>
            <div>
                ${forecast.slice(0, 8).map(hour => `
                    <div style="padding:10px;margin:8px 0;background:rgba(255,255,255,0.06);border-radius:10px">
                        <strong>${escapeHTML(formatTime(hour.time || hour.datetime || hour.hour))}</strong>
                        · ${escapeHTML(hour.temperature ?? "N/A")}°C
                        · Wind ${escapeHTML(hour.wind_speed ?? hour.wind ?? "N/A")} km/h
                        · Rain ${escapeHTML(hour.precipitation ?? hour.rain ?? "N/A")} mm
                        <span style="color:${getRiskColor(hour.risk_level)}">
                            · ${escapeHTML(hour.risk_level || "")}
                        </span>
                    </div>
                `).join("")}
            </div>

            <p style="margin-top:18px">
                Source: ${escapeHTML(data.source || "Open-Meteo")}
            </p>

            <small>${escapeHTML(data.notice || "Preliminary rule-based guidance, not a guarantee of safety. Check local conditions before starting.")}</small>
        </div>
    `;
}

analyzeBtn.addEventListener("click", async () => {
    const city = cityInput.value.trim();
    const activity = activityInput.value;

    if (!city) {
        results.innerHTML = "<p>Please enter a city.</p>";
        return;
    }

    results.innerHTML = `
        <div class="result-card">
            <h3>❄ Analyzing weather conditions...</h3>
            <p>WinterWise is checking the forecast and finding a better time.</p>
        </div>
    `;

    analyzeBtn.disabled = true;

    try {
        const response = await fetch(
            `http://127.0.0.1:8000/api/analyze?city=${encodeURIComponent(city)}&activity=${encodeURIComponent(activity)}`
        );

        if (!response.ok) {
            throw new Error("Weather service returned an error.");
        }

        const data = await response.json();
        renderWeather(data);

    } catch (error) {
        results.innerHTML = `
            <div class="result-card">
                <h3>⚠ Connection Error</h3>
                <p>WinterWise could not connect to the weather intelligence backend.</p>
                <p>Make sure your Python server is running on port 8000.</p>
                <small>${escapeHTML(error.message)}</small>
            </div>
        `;
    } finally {
        analyzeBtn.disabled = false;
    }
});
