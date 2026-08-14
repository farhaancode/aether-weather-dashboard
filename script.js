// --- Configuration ---
const WEATHER_API = 'https://api.open-meteo.com/v1';
const NOMINATIM_API = 'https://nominatim.openstreetmap.org';

// State
let currentCity = 'New York';
let currentCityTimezone = null;
let isCelsius = true;

// DOM Elements
const elements = {
    search: document.getElementById('search-input'),
    geoBtn: document.getElementById('geo-btn'),
    clock: document.getElementById('live-clock'),
    date: document.getElementById('live-date'),
    unitToggle: document.getElementById('unit-checkbox'),
    loading: document.getElementById('loading-state'),
    error: document.getElementById('error-state'),
    dashboard: document.getElementById('dashboard'),
    errorMsg: document.getElementById('error-message'),
    retryBtn: document.getElementById('retry-btn'),

    city: document.getElementById('city-name'),
    country: document.getElementById('country-name'),
    temp: document.getElementById('current-temp'),
    desc: document.getElementById('weather-desc'),
    icon: document.getElementById('weather-icon'),

    // AI Elements
    aiLoading: document.getElementById('ai-loading'),
    aiError: document.getElementById('ai-error'),
    aiContent: document.getElementById('ai-content'),
    aiSummary: document.getElementById('ai-summary'),
    aiActivity: document.getElementById('ai-activity'),
    aiClothing: document.getElementById('ai-clothing'),

    feelsLike: document.getElementById('feels-like'),
    humidity: document.getElementById('humidity'),
    windSpeed: document.getElementById('wind-speed'),
    windDir: document.getElementById('wind-dir'),
    pressure: document.getElementById('pressure'),
    visibility: document.getElementById('visibility'),
    sunrise: document.getElementById('sunrise'),
    sunset: document.getElementById('sunset'),

    hourly: document.getElementById('hourly-forecast'),
    daily: document.getElementById('daily-forecast'),

    favBtn: document.getElementById('add-favorite-btn'),
    favIcon: document.getElementById('fav-icon'),
    favList: document.getElementById('favorites-list'),
    recentList: document.getElementById('recent-list'),

    // Landing Page & View States
    landingView: document.getElementById('landing-view'),
    landingSearch: document.getElementById('landing-search-input'),
    landingSearchBtn: document.getElementById('landing-search-btn'),
    landingGeoBtn: document.getElementById('landing-geo-btn'),
    landingSuggestions: document.getElementById('landing-suggestions'),
    appContainer: document.getElementById('dashboard-view'),
    
    // Dashboard suggestions & mic
    dashSuggestions: document.getElementById('dashboard-suggestions'),

    // Mobile Nav
    sidebarBrand: document.getElementById('sidebar-brand-btn'),
    mobileBrand: document.getElementById('mobile-brand-btn'),
    mobileMenuBtn: document.getElementById('mobile-menu-btn'),
    sidebar: document.getElementById('sidebar'),
    sidebarOverlay: document.getElementById('sidebar-overlay')
};

// --- Initialization ---
function init() {
    startClock();
    setupEventListeners();
    loadStorage();
    initMouseGlow();
    // Do not fetch data initially; wait on the landing page
}

function startClock() {
    const updateTime = () => {
        const now = new Date();
        const tzOptions = currentCityTimezone ? { timeZone: currentCityTimezone } : {};
        elements.clock.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', ...tzOptions });
        elements.date.textContent = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', ...tzOptions });
    };
    updateTime();
    setInterval(updateTime, 1000);
}

function initMouseGlow() {
    const glow = document.getElementById('mouse-glow');
    document.addEventListener('mousemove', (e) => {
        requestAnimationFrame(() => {
            glow.style.left = e.clientX + 'px';
            glow.style.top = e.clientY + 'px';
        });
    });
}

function setupEventListeners() {
    // Wire up autocomplete for both search inputs
    setupAutocomplete(elements.landingSearch, elements.landingSuggestions, true);
    setupAutocomplete(elements.search, elements.dashSuggestions, false);

    // --- Landing Page Search ---
    elements.landingSearch.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const val = elements.landingSearch.value.trim();
            if (val !== '') {
                closeSuggestions(elements.landingSuggestions);
                triggerSearch(val);
            }
        }
    });

    elements.landingSearchBtn.addEventListener('click', () => {
        if (elements.landingSearch.value.trim() !== '') {
            closeSuggestions(elements.landingSuggestions);
            triggerSearch(elements.landingSearch.value.trim());
        }
    });

    elements.landingGeoBtn.addEventListener('click', handleGeoLocation);

    // --- Dashboard Search ---
    elements.search.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && elements.search.value.trim() !== '') {
            closeSuggestions(elements.dashSuggestions);
            triggerSearch(elements.search.value.trim());
            elements.search.blur();
        }
    });

    elements.geoBtn.addEventListener('click', handleGeoLocation);

    // --- Mobile Nav & Routing ---
    const goHome = () => showLandingView();
    elements.sidebarBrand.addEventListener('click', goHome);
    elements.mobileBrand.addEventListener('click', goHome);

    elements.mobileMenuBtn.addEventListener('click', () => {
        elements.sidebar.classList.add('active');
        elements.sidebarOverlay.classList.add('active');
    });

    elements.sidebarOverlay.addEventListener('click', () => {
        elements.sidebar.classList.remove('active');
        elements.sidebarOverlay.classList.remove('active');
    });
    
    // Auto-close sidebar on mobile when a nav item (recent/favorite) is clicked
    const closeSidebar = () => { if(window.innerWidth <= 768) elements.sidebarOverlay.click(); };
    elements.favList.addEventListener('click', closeSidebar);
    elements.recentList.addEventListener('click', closeSidebar);

    // --- Settings & Actions ---
    elements.unitToggle.addEventListener('change', () => {
        isCelsius = !elements.unitToggle.checked;
        fetchWeatherData(currentCity);
    });

    elements.retryBtn.addEventListener('click', () => {
        fetchWeatherData(currentCity);
    });

    elements.favBtn.addEventListener('click', toggleFavorite);
}

// --- View Routing & Actions ---
function triggerSearch(city) {
    currentCity = city;
    elements.search.value = city; // Sync dashboard input
    elements.landingSearch.value = city; // Sync landing input
    showDashboardView();
    fetchWeatherData(currentCity);
}

function handleGeoLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                showDashboardView();
                fetchWeatherByCoords(latitude, longitude);
            },
            (error) => {
                showDashboardView();
                showError("Geolocation denied or unavailable.");
            }
        );
    } else {
        showDashboardView();
        showError("Geolocation not supported by this browser.");
    }
}

function showLandingView() {
    elements.appContainer.classList.remove('view-active');
    elements.appContainer.classList.add('view-hidden');
    elements.landingView.classList.remove('view-hidden');
    elements.landingView.classList.add('view-active');
}

function showDashboardView() {
    elements.landingView.classList.remove('view-active');
    elements.landingView.classList.add('view-hidden');
    elements.appContainer.classList.remove('view-hidden');
    elements.appContainer.classList.add('view-active');
    
    // Trigger resize to fix canvas chart rendering
    setTimeout(() => window.dispatchEvent(new Event('resize')), 100);
}

// --- Data Fetching ---
async function fetchWeatherData(city) {
    showLoading();
    try {
        const geoRes = await fetch(`${NOMINATIM_API}/search?q=${encodeURIComponent(city)}&format=json&limit=1&accept-language=en`);
        if (!geoRes.ok) throw new Error('Geocoding failed');
        const geoData = await geoRes.json();

        if (!geoData || geoData.length === 0) {
            throw new Error('Location not found');
        }

        const location = geoData[0];
        
        // Parse display_name (e.g., "Inaruwa, Sunsari, Koshi Province, Nepal")
        const parts = location.display_name.split(',').map(p => p.trim());
        const name = parts[0];
        const country = parts.length > 1 ? parts[parts.length - 1] : '';

        currentCity = name;

        await fetchAndDisplayWeather(location.lat, location.lon, name, country);

        saveRecentSearch(currentCity);
        checkFavoriteStatus();
    } catch (err) {
        showError(err.message);
    }
}

async function fetchWeatherByCoords(lat, lon) {
    showLoading();
    try {
        const revRes = await fetch(`${NOMINATIM_API}/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=en`);
        let name = "Unknown Location";
        let country = "";
        if (revRes.ok) {
            const revData = await revRes.json();
            if (revData.address) {
                // Try to get the most specific local area name
                name = revData.address.village || revData.address.town || revData.address.city || revData.address.suburb || revData.address.county || revData.name || "Current Location";
                country = revData.address.country || "";
            } else {
                name = revData.name || "Current Location";
            }
        }

        currentCity = name;
        await fetchAndDisplayWeather(lat, lon, name, country);

        saveRecentSearch(currentCity);
        checkFavoriteStatus();
    } catch (err) {
        showError(err.message);
    }
}

async function fetchAndDisplayWeather(lat, lon, name, country) {
    const tempUnit = isCelsius ? 'celsius' : 'fahrenheit';
    const windUnit = isCelsius ? 'kmh' : 'mph';

    const url = `${WEATHER_API}/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,visibility&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&temperature_unit=${tempUnit}&wind_speed_unit=${windUnit}&models=best_match`;
    const weatherRes = await fetch(url);

    if (!weatherRes.ok) throw new Error('Weather data failed');
    const weatherData = await weatherRes.json();
    
    currentCityTimezone = weatherData.timezone;

    updateUI(weatherData, name, country);

    // Call AI Insights
    generateAIInsights(weatherData, name);
}

// --- Smart AI Insights Engine (Local) ---
function generateAIInsights(data, city) {
    // Show loading state briefly for a polished feel
    elements.aiContent.classList.add('hidden');
    elements.aiError.classList.add('hidden');
    elements.aiLoading.classList.remove('hidden');

    // Simulate brief analysis delay for smooth UX
    setTimeout(() => {
        try {
            const current = data.current;
            const [_, desc] = mapWMO(current.weather_code, current.is_day);
            const temp = current.temperature_2m;
            const humidity = current.relative_humidity_2m;
            const wind = current.wind_speed_10m;
            const pressure = current.surface_pressure;
            const isDay = current.is_day;
            const speedUnit = isCelsius ? 'km/h' : 'mph';

            // Normalize temp to Celsius for logic (if user is in Fahrenheit mode)
            const tempC = isCelsius ? temp : (temp - 32) * 5 / 9;

            // --- Generate Summary ---
            const summary = buildSummary(city, temp, tempC, humidity, wind, pressure, desc, isDay, speedUnit);

            // --- Generate Activity ---
            const activity = buildActivity(tempC, wind, desc, isDay);

            // --- Generate Clothing ---
            const clothing = buildClothing(tempC, wind, humidity, desc);

            // Update DOM
            elements.aiSummary.textContent = summary;
            elements.aiActivity.textContent = activity;
            elements.aiClothing.textContent = clothing;

            elements.aiLoading.classList.add('hidden');
            elements.aiContent.classList.remove('hidden');
        } catch (err) {
            console.error("AI Insight Error:", err);
            elements.aiLoading.classList.add('hidden');
            elements.aiError.classList.remove('hidden');
        }
    }, 600);
}

function buildSummary(city, temp, tempC, humidity, wind, pressure, desc, isDay, speedUnit) {
    const unitLabel = isCelsius ? '°C' : '°F';
    let comfort = '';
    if (tempC >= 20 && tempC <= 26 && humidity < 65) comfort = 'Conditions feel very comfortable right now.';
    else if (tempC > 35) comfort = 'Extreme heat detected — stay hydrated and limit outdoor exposure.';
    else if (tempC > 30) comfort = 'It\'s quite warm — take precautions against heat.';
    else if (tempC < 0) comfort = 'Freezing conditions are present — watch for ice.';
    else if (tempC < 10) comfort = 'It\'s chilly outside — bundle up before heading out.';
    else if (humidity > 85) comfort = 'High humidity is making it feel muggy.';
    else comfort = 'Overall conditions are moderate.';

    let windNote = '';
    const windKmh = isCelsius ? wind : wind * 1.609;
    if (windKmh > 50) windNote = ` Strong winds of ${wind} ${speedUnit} may affect travel.`;
    else if (windKmh > 30) windNote = ` Noticeable winds at ${wind} ${speedUnit}.`;

    let pressureNote = '';
    if (pressure < 1000) pressureNote = ' Low pressure suggests unsettled weather ahead.';
    else if (pressure > 1025) pressureNote = ' High pressure indicates stable, fair conditions.';

    const timeNote = isDay ? '' : ' Nighttime temperatures may drop further.';

    return `${city} is currently ${Math.round(temp)}${unitLabel} with ${desc.toLowerCase()}. ${comfort}${windNote}${pressureNote}${timeNote}`;
}

function buildActivity(tempC, wind, desc, isDay) {
    const condition = desc.toLowerCase();
    const windKmh = isCelsius ? wind : wind * 1.609;

    if (condition.includes('thunderstorm')) return '⚡ Stay indoors — thunderstorm activity detected';
    if (condition.includes('snow') || condition.includes('blizzard')) return '❄️ Ideal for indoor activities or snow sports';
    if (condition.includes('rain') || condition.includes('drizzle')) return '🌧️ Best for indoor activities — bring an umbrella if going out';
    if (condition.includes('fog')) return '🌫️ Low visibility — drive carefully, indoor activities preferred';

    if (!isDay) {
        if (tempC >= 15 && tempC <= 28) return '🌙 Pleasant evening for a night walk or stargazing';
        if (tempC < 15) return '🏠 Cozy night in — perfect for reading or a warm drink';
        return '🌙 Warm night — great for an evening stroll';
    }

    if (windKmh > 40) return '🪁 Great for kite flying or wind sports, beware of gusts';

    if (tempC > 35) return '🏊 Too hot for outdoor exercise — try swimming or stay cool indoors';
    if (tempC >= 25 && tempC <= 35) return '☀️ Great for a morning jog or early outdoor activities';
    if (tempC >= 18 && tempC < 25) return '🚴 Perfect weather for cycling, hiking, or a park walk';
    if (tempC >= 10 && tempC < 18) return '🏃 Ideal for running or brisk outdoor exercise';
    if (tempC >= 0 && tempC < 10) return '🧣 Good for a brisk walk — dress warmly';
    return '🏔️ Very cold — winter sports if equipped, otherwise stay warm indoors';
}

function buildClothing(tempC, wind, humidity, desc) {
    const condition = desc.toLowerCase();
    const windKmh = isCelsius ? wind : wind * 1.609;

    let base = '';
    if (tempC > 30) base = 'Light breathable clothes, shorts & sandals';
    else if (tempC > 25) base = 'Light t-shirt and shorts or a summer dress';
    else if (tempC > 20) base = 'Comfortable shirt with light pants';
    else if (tempC > 15) base = 'Long sleeves and jeans or a light sweater';
    else if (tempC > 10) base = 'Layered outfit with a jacket';
    else if (tempC > 5) base = 'Warm coat with a hoodie or sweater underneath';
    else if (tempC > 0) base = 'Heavy winter coat, scarf, and gloves';
    else base = 'Full winter gear — insulated coat, thermal layers, hat & gloves';

    if (condition.includes('rain') || condition.includes('drizzle')) base += ' + waterproof jacket';
    else if (condition.includes('snow')) base += ' + waterproof boots & warm hat';

    if (windKmh > 30 && tempC < 15) base += ' + windbreaker';
    if (humidity > 80 && tempC > 25) base = 'Moisture-wicking fabrics, light & airy clothing';

    return base;
}

// --- WMO Mapping ---
function mapWMO(code, isDay) {
    const dayStr = isDay ? 'd' : 'n';
    if (code === 0) return [`01${dayStr}`, 'Clear sky', 'clear'];
    if (code === 1) return [`02${dayStr}`, 'Mainly clear', 'clouds'];
    if (code === 2) return [`03${dayStr}`, 'Partly cloudy', 'clouds'];
    if (code === 3) return [`04${dayStr}`, 'Overcast', 'clouds'];
    if (code === 45 || code === 48) return [`50${dayStr}`, 'Fog', 'clouds'];
    if ([51, 53, 55, 56, 57].includes(code)) return [`09${dayStr}`, 'Drizzle', 'drizzle'];
    if ([61, 63, 65, 66, 67].includes(code)) return [`10${dayStr}`, 'Rain', 'rain'];
    if ([71, 73, 75, 77, 85, 86].includes(code)) return [`13${dayStr}`, 'Snow', 'snow'];
    if ([80, 81, 82].includes(code)) return [`09${dayStr}`, 'Rain showers', 'rain'];
    if ([95, 96, 99].includes(code)) return [`11${dayStr}`, 'Thunderstorm', 'thunderstorm'];
    return [`01${dayStr}`, 'Unknown', 'clear'];
}

// --- UI Updates ---
function updateUI(data, name, country) {
    hideLoading();

    const current = data.current;
    const daily = data.daily;
    const hourly = data.hourly;

    const [iconCode, desc, theme] = mapWMO(current.weather_code, current.is_day);
    updateTheme(theme, iconCode, desc);

    // Main
    elements.city.textContent = name;
    elements.country.textContent = country;
    elements.temp.textContent = `${Math.round(current.temperature_2m)}°`;
    elements.desc.textContent = desc;

    elements.icon.src = `https://openweathermap.org/img/wn/${iconCode}@4x.png`;

    // Insights
    const unitSpeed = isCelsius ? 'km/h' : 'mph';
    elements.feelsLike.textContent = `${Math.round(current.apparent_temperature)}°`;
    elements.humidity.textContent = `${current.relative_humidity_2m}%`;
    elements.windSpeed.textContent = `${current.wind_speed_10m} ${unitSpeed}`;
    elements.windDir.textContent = getWindDirection(current.wind_direction_10m);
    elements.pressure.textContent = `${current.surface_pressure} hPa`;

    const vis = current.visibility ? (current.visibility / 1000).toFixed(1) : '--';
    elements.visibility.textContent = `${vis} km`;

    const timeOpts = currentCityTimezone ? { hour: '2-digit', minute: '2-digit', timeZone: currentCityTimezone } : { hour: '2-digit', minute: '2-digit' };
    const sunriseStr = daily.sunrise[0] ? new Date(daily.sunrise[0]).toLocaleTimeString([], timeOpts) : '--:--';
    const sunsetStr = daily.sunset[0] ? new Date(daily.sunset[0]).toLocaleTimeString([], timeOpts) : '--:--';

    elements.sunrise.textContent = sunriseStr;
    elements.sunset.textContent = sunsetStr;

    // Forecasts - Next 24h
    const now = new Date();
    let hourIdx = hourly.time.findIndex(t => new Date(t) > now);
    if (hourIdx === -1) hourIdx = 0;

    const next24h = [];
    for (let i = 0; i < 8; i++) {
        const idx = hourIdx + (i * 3);
        if (idx < hourly.time.length) {
            next24h.push({
                time: hourly.time[idx],
                temp: hourly.temperature_2m[idx],
                code: hourly.weather_code[idx]
            });
        }
    }

    updateHourly(next24h);
    updateDaily(daily);

    // Draw chart
    setTimeout(() => drawChart(next24h), 100);
}

function updateHourly(data) {
    elements.hourly.innerHTML = '';
    data.forEach(item => {
        const time = new Date(item.time).toLocaleTimeString([], { hour: '2-digit' });
        const hour = new Date(item.time).getHours();
        const isDay = hour > 6 && hour < 18;
        const [iconCode] = mapWMO(item.code, isDay);

        const html = `
            <div class="hourly-item">
                <span class="hourly-time">${time}</span>
                <span class="hourly-icon"><img src="https://openweathermap.org/img/wn/${iconCode}.png" alt="icon"></span>
                <span class="hourly-temp">${Math.round(item.temp)}°</span>
            </div>
        `;
        elements.hourly.insertAdjacentHTML('beforeend', html);
    });
}

function updateDaily(daily) {
    elements.daily.innerHTML = '';
    for (let i = 1; i <= 5; i++) {
        if (i >= daily.time.length) break;

        const dateStr = daily.time[i];
        const day = new Date(dateStr).toLocaleDateString([], { weekday: 'short' });
        const [iconCode] = mapWMO(daily.weather_code[i], true);

        const html = `
            <div class="daily-card">
                <span class="daily-day">${day}</span>
                <span class="daily-card-icon"><img src="https://openweathermap.org/img/wn/${iconCode}@2x.png" alt="icon"></span>
                <div class="daily-card-temps">
                    <span class="temp-max">${Math.round(daily.temperature_2m_max[i])}°</span>
                    <span class="temp-min">${Math.round(daily.temperature_2m_min[i])}°</span>
                </div>
            </div>
        `;
        elements.daily.insertAdjacentHTML('beforeend', html);
    }
}

// --- Dynamic Theme ---
function updateTheme(condition, iconCode, desc = "") {
    const root = document.documentElement;
    const isNight = iconCode.includes('n');

    let color, glow, bgBase;

    if (isNight) {
        color = '#8b5cf6'; // Purple
        glow = 'rgba(139, 92, 246, 0.4)';
        bgBase = '#0f1016'; // Deep night blue
    } else {
        switch (condition.toLowerCase()) {
            case 'clear':
                color = '#f59e0b'; // Yellow/Orange
                glow = 'rgba(245, 158, 11, 0.4)';
                bgBase = '#1a1814'; // Warm dark
                break;
            case 'clouds':
                color = '#94a3b8'; // Blue/Gray
                glow = 'rgba(148, 163, 184, 0.4)';
                bgBase = '#14161a'; // Cool dark
                break;
            case 'rain':
            case 'drizzle':
                color = '#3b82f6'; // Blue
                glow = 'rgba(59, 130, 246, 0.4)';
                bgBase = '#0d131f'; // Rain blue-dark
                break;
            case 'snow':
                color = '#06b6d4'; // Cyan
                glow = 'rgba(6, 182, 212, 0.4)';
                bgBase = '#0f171a'; // Frost dark
                break;
            case 'thunderstorm':
                color = '#ef4444'; // Red
                glow = 'rgba(239, 68, 68, 0.4)';
                bgBase = '#1a0d0d'; // Storm red-dark
                break;
            default:
                color = '#6366f1'; // Indigo
                glow = 'rgba(99, 102, 241, 0.4)';
                bgBase = '#0a0a0f';
        }
    }

    root.style.setProperty('--accent-color', color);
    root.style.setProperty('--accent-glow', glow);
    root.style.setProperty('--bg-base', bgBase);

    // Apply brief flash effect to container to make transition very obvious
    const appContainer = document.getElementById('dashboard-view');
    if (appContainer) {
        appContainer.style.opacity = '0.7';
        setTimeout(() => appContainer.style.opacity = '1', 300);
    }

    const blob1 = document.querySelector('.blob-1');
    const blob2 = document.querySelector('.blob-2');
    const blob3 = document.querySelector('.blob-3');
    
    if (blob1) blob1.style.background = `radial-gradient(circle, ${glow}, transparent 70%)`;
    if (blob2) blob2.style.background = `radial-gradient(circle, rgba(255,255,255,0.05), transparent 60%)`;
    if (blob3) blob3.style.background = `radial-gradient(circle, ${glow}, transparent 80%)`;

    // Use the mapped theme condition for accurate animations
    let animCondition = condition;
    if (desc && desc.toLowerCase().includes('fog')) {
        animCondition = 'fog';
    }
    applyWeatherAnimation(animCondition, !isNight);
}

function applyWeatherAnimation(condition, isDay) {
    const container = document.getElementById('weather-anim-container');
    if (!container) return;

    // Clear previous animations
    container.innerHTML = '';

    const c = condition.toLowerCase();

    // ☔ RAIN / DRIZZLE
    if (c === 'rain' || c === 'drizzle') {
        const count = c === 'drizzle' ? 25 : 55;
        for (let i = 0; i < count; i++) {
            const drop = document.createElement('div');
            drop.className = 'drop';
            drop.style.left              = `${Math.random() * 105}vw`;
            drop.style.height            = `${50 + Math.random() * 60}px`;
            drop.style.opacity           = `${0.4 + Math.random() * 0.5}`;
            drop.style.animationDuration = `${0.35 + Math.random() * 0.45}s`;
            drop.style.animationDelay    = `${Math.random() * 2}s`;
            container.appendChild(drop);
        }
    }

    // ⛈️ THUNDERSTORM — rain + lightning flash
    if (c === 'thunderstorm') {
        for (let i = 0; i < 65; i++) {
            const drop = document.createElement('div');
            drop.className = 'drop';
            drop.style.left              = `${Math.random() * 105}vw`;
            drop.style.height            = `${70 + Math.random() * 40}px`;
            drop.style.opacity           = `${0.5 + Math.random() * 0.4}`;
            drop.style.animationDuration = `${0.25 + Math.random() * 0.3}s`;
            drop.style.animationDelay    = `${Math.random() * 1.5}s`;
            container.appendChild(drop);
        }
        const flash = document.createElement('div');
        flash.className = 'thunder-flash';
        container.appendChild(flash);
    }

    // ❄️ SNOW
    if (c === 'snow') {
        for (let i = 0; i < 55; i++) {
            const flake = document.createElement('div');
            flake.className = 'flake';
            const size = 3 + Math.random() * 5;
            flake.style.left              = `${Math.random() * 100}vw`;
            flake.style.width             = `${size}px`;
            flake.style.height            = `${size}px`;
            flake.style.opacity           = `${0.5 + Math.random() * 0.5}`;
            flake.style.animationDuration = `${4 + Math.random() * 5}s, ${2 + Math.random() * 2}s`;
            flake.style.animationDelay    = `${Math.random() * 5}s, ${Math.random() * 2}s`;
            container.appendChild(flake);
        }
    }

    // ☁️ CLOUDS (partly or overcast)
    if (c === 'clouds') {
        const count = 5;
        for (let i = 0; i < count; i++) {
            const cloud = document.createElement('div');
            cloud.className = 'anim-cloud';
            cloud.style.top              = `${5 + Math.random() * 50}vh`;
            cloud.style.width            = `${35 + Math.random() * 45}vw`;
            cloud.style.height           = `${25 + Math.random() * 25}vh`;
            cloud.style.opacity          = `${0.5 + Math.random() * 0.5}`;
            cloud.style.animationDuration= `${22 + Math.random() * 20}s`;
            cloud.style.animationDelay   = `-${Math.random() * 25}s`;
            container.appendChild(cloud);
        }
    }

    // 🌫️ FOG
    if (c === 'fog') {
        for (let i = 0; i < 6; i++) {
            const wisp = document.createElement('div');
            wisp.className = 'fog-wisp';
            wisp.style.top              = `${10 + Math.random() * 70}vh`;
            wisp.style.width            = `${40 + Math.random() * 50}vw`;
            wisp.style.height           = `${20 + Math.random() * 30}vh`;
            wisp.style.animationDuration= `${30 + Math.random() * 25}s`;
            wisp.style.animationDelay   = `-${Math.random() * 20}s`;
            container.appendChild(wisp);
        }
    }

    // ☀️ CLEAR DAY — sun rays
    if (c === 'clear' && isDay) {
        const sun = document.createElement('div');
        sun.className = 'sun-rays';
        container.appendChild(sun);
    }

    // 🌙 CLEAR NIGHT — stars
    if (c === 'clear' && !isDay) {
        for (let i = 0; i < 80; i++) {
            const star = document.createElement('div');
            star.className = 'star';
            star.style.left              = `${Math.random() * 100}vw`;
            star.style.top               = `${Math.random() * 65}vh`;
            const size = 1 + Math.random() * 2.5;
            star.style.width             = `${size}px`;
            star.style.height            = `${size}px`;
            star.style.animationDuration = `${0.8 + Math.random() * 3}s`;
            star.style.animationDelay    = `${Math.random() * 3}s`;
            container.appendChild(star);
        }
    }
}

// --- Canvas Chart ---
let lastChartData = null;

function drawChart(data) {
    if (data) lastChartData = data;
    if (!lastChartData || lastChartData.length === 0) return;

    const canvas = document.getElementById('temp-chart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const container = canvas.parentElement;

    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;

    const padding = 30;
    const width = canvas.width - padding * 2;
    const height = canvas.height - padding * 2;

    const temps = lastChartData.map(d => Math.round(d.temp));
    const labels = lastChartData.map(d => {
        let h = new Date(d.time).getHours();
        return h + 'h';
    });

    const maxTemp = Math.max(...temps);
    const minTemp = Math.min(...temps);
    const range = maxTemp - minTemp === 0 ? 1 : maxTemp - minTemp;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const xStep = width / (temps.length - 1);

    ctx.beginPath();
    const computedStyle = getComputedStyle(document.documentElement);
    const accentColor = computedStyle.getPropertyValue('--accent-color').trim() || '#6366f1';
    const accentGlow = computedStyle.getPropertyValue('--accent-glow').trim() || 'rgba(99, 102, 241, 0.4)';

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const points = [];
    temps.forEach((temp, i) => {
        const x = padding + (i * xStep);
        const y = padding + height - ((temp - minTemp) / range * height);
        points.push({ x, y });

        if (i === 0) {
            ctx.moveTo(x, y);
        } else {
            const prev = points[i - 1];
            const cpX = (prev.x + x) / 2;
            ctx.quadraticCurveTo(prev.x, prev.y, cpX, (prev.y + y) / 2);
            ctx.lineTo(x, y);
        }
    });
    ctx.stroke();

    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, accentGlow);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.lineTo(padding + width, canvas.height - padding);
    ctx.lineTo(padding, canvas.height - padding);
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.font = '12px Inter, sans-serif';
    ctx.textAlign = 'center';

    points.forEach((p, i) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = accentColor;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fff';
        ctx.stroke();

        ctx.fillStyle = '#a0a5b5';
        ctx.fillText(labels[i], p.x, canvas.height - 5);
        ctx.fillStyle = '#fff';
        ctx.fillText(temps[i] + '°', p.x, p.y - 15);
    });
}

window.addEventListener('resize', () => {
    if (elements.dashboard.classList.contains('hidden')) return;
    clearTimeout(window.resizeTimer);
    window.resizeTimer = setTimeout(() => drawChart(), 200);
});

// --- Utilities ---
function getWindDirection(degree) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return dirs[Math.round(degree / 45) % 8];
}

function showLoading() {
    elements.loading.classList.remove('hidden');
    elements.dashboard.classList.add('hidden');
    elements.error.classList.add('hidden');
    elements.dashboard.classList.remove('fade-in');
}

function hideLoading() {
    elements.loading.classList.add('hidden');
    elements.dashboard.classList.remove('hidden');
    void elements.dashboard.offsetWidth;
    elements.dashboard.classList.add('fade-in');
}

function showError(msg) {
    elements.loading.classList.add('hidden');
    elements.dashboard.classList.add('hidden');
    elements.error.classList.remove('hidden');
    elements.errorMsg.textContent = msg;
}

// --- Local Storage ---
function loadStorage() {
    renderList('recent');
    renderList('favorites');
}

function saveRecentSearch(city) {
    let recent = JSON.parse(localStorage.getItem('weather_recent') || '[]');
    recent = recent.filter(c => c.toLowerCase() !== city.toLowerCase());
    recent.unshift(city);
    if (recent.length > 5) recent.pop();
    localStorage.setItem('weather_recent', JSON.stringify(recent));
    renderList('recent');
}

function toggleFavorite() {
    let favs = JSON.parse(localStorage.getItem('weather_favs') || '[]');
    const index = favs.findIndex(c => c.toLowerCase() === currentCity.toLowerCase());

    if (index === -1) {
        favs.push(currentCity);
        elements.favIcon.textContent = 'favorite';
        elements.favIcon.style.color = '#ef4444';
    } else {
        favs.splice(index, 1);
        elements.favIcon.textContent = 'favorite_border';
        elements.favIcon.style.color = 'inherit';
    }

    localStorage.setItem('weather_favs', JSON.stringify(favs));
    renderList('favorites');
}

function checkFavoriteStatus() {
    let favs = JSON.parse(localStorage.getItem('weather_favs') || '[]');
    const isFav = favs.some(c => c.toLowerCase() === currentCity.toLowerCase());
    elements.favIcon.textContent = isFav ? 'favorite' : 'favorite_border';
    elements.favIcon.style.color = isFav ? '#ef4444' : 'inherit';
}

function renderList(type) {
    const listKey = type === 'recent' ? 'weather_recent' : 'weather_favs';
    const listEl = type === 'recent' ? elements.recentList : elements.favList;
    const icon = type === 'recent' ? 'history' : 'star';

    const items = JSON.parse(localStorage.getItem(listKey) || '[]');
    listEl.innerHTML = '';

    if (items.length === 0) {
        listEl.innerHTML = `<li style="opacity: 0.5; cursor: default;">No ${type}</li>`;
        return;
    }

    items.forEach(item => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="material-symbols-outlined" style="font-size: 1rem;">${icon}</span> ${item}`;
        li.addEventListener('click', () => {
            currentCity = item;
            fetchWeatherData(item);
        });
        listEl.appendChild(li);
    });
}

// --- Autocomplete Engine ---
function setupAutocomplete(inputEl, dropdownEl, isLanding) {
    let debounceTimer = null;
    let activeIndex = -1;
    let lastResults = [];

    function getItems() {
        return dropdownEl.querySelectorAll('li:not(.loading-suggestion)');
    }

    function highlight(idx) {
        const items = getItems();
        items.forEach(i => i.classList.remove('active'));
        if (idx >= 0 && idx < items.length) {
            items[idx].classList.add('active');
            items[idx].scrollIntoView({ block: 'nearest' });
        }
        activeIndex = idx;
    }

    inputEl.addEventListener('input', () => {
        const q = inputEl.value.trim();
        activeIndex = -1;

        clearTimeout(debounceTimer);

        if (q.length < 2) {
            closeSuggestions(dropdownEl);
            return;
        }

        // Show loading
        dropdownEl.innerHTML = `<li class="loading-suggestion"><div class="suggest-spinner"></div> Searching...</li>`;
        dropdownEl.classList.add('visible');

        debounceTimer = setTimeout(async () => {
            try {
                const res = await fetch(`${NOMINATIM_API}/search?q=${encodeURIComponent(q)}&format=json&limit=6&accept-language=en&addressdetails=1`);
                const data = await res.json();
                lastResults = data;
                renderSuggestions(data, dropdownEl, inputEl, isLanding);
            } catch {
                closeSuggestions(dropdownEl);
            }
        }, 320);
    });

    inputEl.addEventListener('keydown', (e) => {
        if (!dropdownEl.classList.contains('visible')) return;
        const items = getItems();

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            highlight(Math.min(activeIndex + 1, items.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            highlight(Math.max(activeIndex - 1, 0));
        } else if (e.key === 'Escape') {
            closeSuggestions(dropdownEl);
        } else if (e.key === 'Enter' && activeIndex >= 0) {
            e.preventDefault();
            e.stopPropagation();
            const result = lastResults[activeIndex];
            if (result) selectSuggestion(result, inputEl, dropdownEl);
        }
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
        if (!inputEl.contains(e.target) && !dropdownEl.contains(e.target)) {
            closeSuggestions(dropdownEl);
        }
    });
}

function renderSuggestions(results, dropdownEl, inputEl, isLanding) {
    dropdownEl.innerHTML = '';

    if (!results || results.length === 0) {
        dropdownEl.innerHTML = `<li class="loading-suggestion">No results found</li>`;
        return;
    }

    results.forEach((r, i) => {
        const parts = r.display_name.split(',').map(p => p.trim());
        const name = parts[0];
        const sub = parts.slice(1, 3).join(', ');

        // Pick icon based on type
        let iconName = 'location_on';
        if (r.type === 'administrative' || r.addresstype === 'state' || r.addresstype === 'country') iconName = 'flag';
        else if (r.type === 'city' || r.type === 'town') iconName = 'location_city';
        else if (r.type === 'village' || r.type === 'hamlet') iconName = 'cottage';
        else if (r.class === 'natural') iconName = 'park';

        const li = document.createElement('li');
        li.innerHTML = `
            <span class="material-symbols-outlined suggestion-icon">${iconName}</span>
            <div class="suggestion-text">
                <span class="suggestion-name">${name}</span>
                ${sub ? `<span class="suggestion-sub">${sub}</span>` : ''}
            </div>
        `;
        li.addEventListener('mousedown', (e) => {
            e.preventDefault(); // prevent blur before click fires
            selectSuggestion(r, inputEl, dropdownEl);
        });
        dropdownEl.appendChild(li);
    });
}

function selectSuggestion(result, inputEl, dropdownEl) {
    const parts = result.display_name.split(',').map(p => p.trim());
    const name = parts[0];
    const country = parts.length > 1 ? parts[parts.length - 1] : '';

    inputEl.value = name;
    closeSuggestions(dropdownEl);

    // Sync both inputs
    elements.search.value = name;
    elements.landingSearch.value = name;

    currentCity = name;
    showDashboardView();
    fetchAndDisplayWeather(result.lat, result.lon, name, country).then(() => {
        saveRecentSearch(name);
        checkFavoriteStatus();
    }).catch(err => showError(err.message));
}

function closeSuggestions(dropdownEl) {
    if (dropdownEl) {
        dropdownEl.classList.remove('visible');
        dropdownEl.innerHTML = '';
    }
}

// --- Voice Features (TTS & Mic) ---
function startVoiceRecognition(inputEl) {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        const originalPlaceholder = inputEl.placeholder;
        inputEl.placeholder = "Listening...";
        
        // Visual feedback
        const btn = inputEl.parentElement.querySelector('.mic-btn');
        if (btn) btn.style.color = '#ef4444'; // Red recording state

        recognition.start();

        recognition.onresult = (event) => {
            const speechResult = event.results[0][0].transcript;
            inputEl.value = speechResult;
            
            // Trigger the autocomplete input event to show suggestions automatically
            const inputEvent = new Event('input', {
                bubbles: true,
                cancelable: true,
            });
            inputEl.dispatchEvent(inputEvent);
        };

        recognition.onspeechend = () => {
            recognition.stop();
        };

        recognition.onend = () => {
            inputEl.placeholder = originalPlaceholder;
            if (btn) btn.style.color = '';
        };

        recognition.onerror = (event) => {
            console.error("Speech recognition error:", event.error);
            inputEl.placeholder = originalPlaceholder;
            if (btn) btn.style.color = '';
            
            let errMsg = "Voice search error: " + event.error;
            if (event.error === 'not-allowed') {
                errMsg = "Microphone access blocked. If you are opening this directly from a folder (file:///), browsers block microphone access. Please use a local web server (like VSCode Live Server) or allow permissions.";
            } else if (event.error === 'network') {
                errMsg = "Network error. Voice search requires an internet connection and may be blocked on file:/// protocol.";
            } else if (event.error === 'no-speech') {
                return; // Silently ignore if they just didn't speak
            }
            alert(errMsg);
        };
    } else {
        alert("Sorry, your browser doesn't support voice search!");
    }
}

function readWeatherAloud() {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel(); // Stop any ongoing speech

        if (!currentCity || !lastChartData || lastChartData.length === 0) {
            const speech = new SpeechSynthesisUtterance("No weather data available yet. Please search for a city first.");
            window.speechSynthesis.speak(speech);
            return;
        }

        const temp = elements.temp.textContent;
        const condition = elements.desc.textContent;
        const feelsLike = elements.feelsLike.textContent;
        const humidity = elements.humidity.textContent;
        const wind = elements.windSpeed.textContent;

        const text = `The current weather in ${currentCity} is ${condition}, with a temperature of ${temp}. It feels like ${feelsLike}. The humidity is ${humidity}, and the wind speed is ${wind}.`;

        const speech = new SpeechSynthesisUtterance(text);
        speech.lang = 'en-US';
        speech.rate = 0.95;
        
        // Add visual feedback to button
        if (elements.ttsBtn) {
            elements.ttsBtn.style.color = 'var(--accent-color)';
            elements.ttsBtn.style.animation = 'pulseSun 2s infinite alternate';
        }
        
        speech.onend = () => {
            if (elements.ttsBtn) {
                elements.ttsBtn.style.color = '';
                elements.ttsBtn.style.animation = '';
            }
        };

        window.speechSynthesis.speak(speech);
    } else {
        showError("Sorry, your browser doesn't support text to speech!");
    }
}

// Start
init();
