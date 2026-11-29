"use strict";

/* =========================================
   RIDO TAXI - CONFIGURATION
========================================= */

// Paste your own Google Maps API key between the quotes.
const GOOGLE_MAPS_API_KEY = "bba83a22e23947a690379300ba5eacf8";

const STORAGE = {
    drivers: "rido_v2_drivers",
    vehicles: "rido_v2_vehicles",
    bookings: "rido_v2_bookings"
};

/* =========================================
   DATA STORAGE
========================================= */

function loadData(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

let drivers = loadData(STORAGE.drivers);
let vehicles = loadData(STORAGE.vehicles);
let bookings = loadData(STORAGE.bookings);

const $ = id => document.getElementById(id);

function saveData() {
    localStorage.setItem(STORAGE.drivers, JSON.stringify(drivers));
    localStorage.setItem(STORAGE.vehicles, JSON.stringify(vehicles));
    localStorage.setItem(STORAGE.bookings, JSON.stringify(bookings));
}

function makeID(prefix) {
    return prefix + "-" +
        Date.now().toString(36).toUpperCase() +
        "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function safe(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function money(value) {
    return "₹" + Number(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function toast(message) {
    const box = $("toast");
    box.textContent = message;
    box.classList.add("show");

    clearTimeout(window.toastTimer);

    window.toastTimer = setTimeout(() => {
        box.classList.remove("show");
    }, 2800);
}

function today() {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
}

/* =========================================
   NAVIGATION
========================================= */

function openPage(id) {
    const allowed = [
        "dashboard", "drivers", "vehicles",
        "bookings", "allocation", "history", "reports"
    ];

    if (!allowed.includes(id)) id = "dashboard";

    document.querySelectorAll(".page").forEach(page => {
        page.classList.toggle("active-page", page.id === id);
    });

    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.toggle("active", link.dataset.page === id);
    });

    const active = document.querySelector(`[data-page="${id}"]`);

    $("pageTitle").textContent = active
        ? active.textContent.trim()
        : "Dashboard";

    $("sidebar").classList.remove("open");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

document.querySelectorAll(".nav-link, .hero-content a, .text-link")
.forEach(link => {
    link.addEventListener("click", event => {
        const href = link.getAttribute("href");

        if (!href || !href.startsWith("#")) return;

        event.preventDefault();

        openPage(href.substring(1));

        history.replaceState(null, "", href);
    });
});

$("menuToggle").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
});

/* =========================================
   DRIVER REGISTRATION
========================================= */

$("driverForm").addEventListener("submit", function(event) {
    event.preventDefault();

    const name = $("driverName").value.trim();
    const phone = $("driverPhone").value.trim();
    const license = $("driverLicense").value.trim();
    const availability = $("driverAvailability").value;

    if (!name || !license || !/^[0-9]{10}$/.test(phone)) {
        toast("Enter valid driver details and a 10-digit phone number.");
        return;
    }

    if (drivers.some(d =>
        d.license.toLowerCase() === license.toLowerCase()
    )) {
        toast("Driving licence already registered!");
        return;
    }

    drivers.push({
        id: makeID("DRV"),
        name,
        phone,
        license,
        availability
    });

    saveData();

    this.reset();

    renderAll();

    toast("Driver registered successfully!");
});

/* =========================================
   VEHICLE REGISTRATION
========================================= */

$("vehicleForm").addEventListener("submit", function(event) {
    event.preventDefault();

    const model = $("vehicleModel").value.trim();
    const number = $("vehicleNumber").value.trim().toUpperCase();
    const category = $("vehicleCategory").value;
    const rate = Number($("vehicleRate").value);

    if (!model || !number || !Number.isFinite(rate) || rate <= 0) {
        toast("Enter valid vehicle details and rate.");
        return;
    }

    if (vehicles.some(v => v.number.toUpperCase() === number)) {
        toast("Vehicle number already registered!");
        return;
    }

    vehicles.push({
        id: makeID("VEH"),
        model,
        number,
        category,
        rate
    });

    saveData();

    this.reset();

    renderAll();

    toast("Vehicle registered successfully!");
});

/* =========================================
   DELETE DRIVER
========================================= */

$("driverTable").addEventListener("click", event => {
    const button = event.target.closest("[data-delete-driver]");

    if (!button) return;

    const id = button.dataset.deleteDriver;

    if (bookings.some(b =>
        b.driverID === id && b.status === "Booked"
    )) {
        toast("Driver has an active booking.");
        return;
    }

    if (!confirm("Delete this driver?")) return;

    drivers = drivers.filter(d => d.id !== id);

    saveData();
    renderAll();

    toast("Driver deleted.");
});

/* =========================================
   DELETE VEHICLE
========================================= */

$("vehicleTable").addEventListener("click", event => {
    const button = event.target.closest("[data-delete-vehicle]");

    if (!button) return;

    const id = button.dataset.deleteVehicle;

    if (bookings.some(b =>
        b.vehicleID === id && b.status === "Booked"
    )) {
        toast("Vehicle has an active booking.");
        return;
    }

    if (!confirm("Delete this vehicle?")) return;

    vehicles = vehicles.filter(v => v.id !== id);

    saveData();
    renderAll();

    toast("Vehicle deleted.");
});

/* =========================================
   DROPDOWNS
========================================= */

function renderDriverOptions() {
    const select = $("bookingDriver");
    const selected = select.value;

    select.innerHTML =
        '<option value="">Select registered driver</option>' +
        drivers.map(d => `
            <option value="${safe(d.id)}"
            ${d.availability !== "Available" ? "disabled" : ""}>
                ${safe(d.name)} - ${safe(d.availability)}
            </option>
        `).join("");

    if (drivers.some(d =>
        d.id === selected && d.availability === "Available"
    )) {
        select.value = selected;
    }
}

function renderVehicleOptions() {
    const select = $("bookingVehicle");
    const selected = select.value;

    select.innerHTML =
        '<option value="">Select registered vehicle</option>' +
        vehicles.map(v => `
            <option value="${safe(v.id)}">
                ${safe(v.model)} - ${safe(v.category)}
            </option>
        `).join("");

    if (vehicles.some(v => v.id === selected)) {
        select.value = selected;
    }
}

/* =========================================
   GOOGLE MAPS CONFIGURATION
========================================= */

let googleMap = null;
let RouteAPI = null;
let mapPolylines = [];

let selectedPlaces = {
    pickup: null,
    destination: null
};

const TAMIL_NADU_BOUNDS = {
    north: 13.6,
    south: 8.0,
    east: 80.5,
    west: 76.2
};

/* =========================================
   LOAD GOOGLE MAPS
========================================= */

function loadGoogleMaps() {
    return new Promise((resolve, reject) => {

        if (window.google && window.google.maps) {
            resolve();
            return;
        }

        if (
            !GOOGLE_MAPS_API_KEY ||
            GOOGLE_MAPS_API_KEY === "PASTE_YOUR_GOOGLE_MAPS_API_KEY_HERE"
        ) {
            reject(new Error("Add your Google Maps API key in script.js."));
            return;
        }

        const script = document.createElement("script");

        script.src =
            "https://maps.googleapis.com/maps/api/js?key=" +
            encodeURIComponent(GOOGLE_MAPS_API_KEY) +
            "&v=weekly&loading=async";

        script.async = true;
        script.defer = true;

        script.onload = resolve;

        script.onerror = () => {
            reject(new Error("Google Maps could not be loaded. Check your API key."));
        };

        document.head.appendChild(script);
    });
}

/* =========================================
   INITIALIZE GOOGLE MAPS
========================================= */

async function initializeGoogleMaps() {
    try {
        await loadGoogleMaps();

        const [{ Map }, { PlaceAutocompleteElement }, { Route }] =
            await Promise.all([
                google.maps.importLibrary("maps"),
                google.maps.importLibrary("places"),
                google.maps.importLibrary("routes")
            ]);

        RouteAPI = Route;

        googleMap = new Map($("routeMap"), {
            center: {
                lat: 11.0168,
                lng: 76.9558
            },
            zoom: 8,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            mapTypeId: "roadmap"
        });

        createPlaceAutocomplete(
            "pickupAutocompleteHost",
            "pickup",
            PlaceAutocompleteElement
        );

        createPlaceAutocomplete(
            "destinationAutocompleteHost",
            "destination",
            PlaceAutocompleteElement
        );

        $("distanceStatus").textContent =
            "Google Maps ready. Select both destinations.";

        console.log("RIDO TAXI Google Maps initialized.");

    } catch (error) {
        console.error("Google Maps error:", error);

        $("distanceStatus").textContent =
            error.message || "Google Maps could not be initialized.";

        toast(error.message || "Google Maps loading failed.");
    }
}

/* =========================================
   GOOGLE PLACES AUTOCOMPLETE
========================================= */

function createPlaceAutocomplete(hostID, fieldID, Widget) {
    const host = $(hostID);

    host.innerHTML = "";

    const autocomplete = new Widget({
        includedRegionCodes: ["in"],
        locationBias: TAMIL_NADU_BOUNDS,
        placeholder: fieldID === "pickup"
            ? "Search pickup location"
            : "Search destination location"
    });

    autocomplete.classList.add("google-place-input");

    host.appendChild(autocomplete);

    autocomplete.addEventListener("gmp-select", async event => {
        try {
            const place = event.placePrediction.toPlace();

            await place.fetchFields({
                fields: [
                    "displayName",
                    "formattedAddress",
                    "location"
                ]
            });

            if (!place.location) {
                throw new Error("Location details are unavailable.");
            }

            selectedPlaces[fieldID] = place;

            $(fieldID).value =
                place.formattedAddress || place.displayName || "";

            $("distance").value = "";

            clearRoute();

            updateFare();

            $("distanceStatus").textContent =
                (fieldID === "pickup" ? "Pickup" : "Destination") +
                " selected: " + $(fieldID).value;

            toast(
                fieldID === "pickup"
                    ? "Pickup location selected."
                    : "Destination selected."
            );

        } catch (error) {
            console.error(error);
            toast("Could not select this place. Try another result.");
        }
    });
}

/* =========================================
   CLEAR MAP ROUTE
========================================= */

function clearRoute() {
    mapPolylines.forEach(polyline => {
        polyline.setMap(null);
    });

    mapPolylines = [];
}

/* =========================================
   GOOGLE MAPS ROAD DISTANCE
========================================= */

async function calculateGoogleRoute() {
    if (!RouteAPI || !googleMap) {
        throw new Error("Google Maps is not ready. Check your API key.");
    }

    if (!selectedPlaces.pickup || !selectedPlaces.destination) {
        throw new Error("Select both locations from Google Maps suggestions.");
    }

    if (
        $("pickup").value.toLowerCase() ===
        $("destination").value.toLowerCase()
    ) {
        throw new Error("Pickup and destination cannot be the same.");
    }

    clearRoute();

    const response = await RouteAPI.computeRoutes({
        origin: selectedPlaces.pickup,
        destination: selectedPlaces.destination,
        travelMode: "DRIVING",
        fields: [
            "path",
            "distanceMeters",
            "durationMillis"
        ]
    });

    if (!response.routes || response.routes.length === 0) {
        throw new Error("No driving route found for these locations.");
    }

    const route = response.routes[0];

    if (!route.distanceMeters || !route.path) {
        throw new Error("Google Maps did not return a valid road route.");
    }

    const distanceKM = route.distanceMeters / 1000;

    mapPolylines = route.createPolylines();

    mapPolylines.forEach(polyline => {
        polyline.setMap(googleMap);
    });

    const { LatLngBounds } = await google.maps.importLibrary("core");

    const bounds = new LatLngBounds();

    route.path.forEach(point => {
        bounds.extend(point);
    });

    googleMap.fitBounds(bounds);

    return {
        distance: distanceKM,
        duration: route.durationMillis
    };
}

/* =========================================
   DISTANCE BUTTON
========================================= */

$("calculateDistance").addEventListener("click", async function() {
    const button = this;

    if (!selectedPlaces.pickup || !selectedPlaces.destination) {
        toast("Select both destinations from Google Maps suggestions.");
        return;
    }

    button.disabled = true;
    button.textContent = "Calculating...";

    $("distanceStatus").textContent =
        "Google Maps is calculating the driving route...";

    try {
        const result = await calculateGoogleRoute();

        $("distance").value = result.distance.toFixed(1);

        const minutes = result.duration
            ? Math.round(result.duration / 60000)
            : 0;

        $("distanceStatus").textContent =
            "Google Maps road distance: " +
            result.distance.toFixed(1) +
            " KM" +
            (minutes ? " | Approx. " + minutes + " minutes" : "") +
            ". You can edit KM manually.";

        updateFare();

        toast("Google Maps distance calculated successfully!");

    } catch (error) {
        console.error(error);

        $("distanceStatus").textContent =
            error.message + " You can enter KM manually.";

        toast(error.message);

    } finally {
        button.disabled = false;
        button.textContent = "Calculate Road Distance";
    }
});

/* =========================================
   FARE CALCULATION
========================================= */

function getFare() {
    const km = Number($("distance").value);
    const extra = Number($("extraCharge").value || 0);

    const vehicle = vehicles.find(v =>
        v.id === $("bookingVehicle").value
    );

    if (
        !vehicle ||
        !Number.isFinite(km) ||
        km <= 0 ||
        !Number.isFinite(extra) ||
        extra < 0
    ) {
        return null;
    }

    const base = km * vehicle.rate;

    return {
        km,
        extra,
        rate: vehicle.rate,
        base,
        total: base + extra
    };
}

function updateFare() {
    const fare = getFare();

    $("fareDisplay").textContent = fare
        ? money(fare.total)
        : "₹0.00";

    $("fareBreakdown").textContent = fare
        ? `${fare.km.toFixed(1)} KM × ${money(fare.rate)} + ${money(fare.extra)} additional charges`
        : "Distance × vehicle rate + additional charges";
}

["distance", "extraCharge", "bookingVehicle"].forEach(id => {
    $(id).addEventListener("input", updateFare);
    $(id).addEventListener("change", updateFare);
});

$("calculateFare").addEventListener("click", () => {
    const fare = getFare();

    if (!fare) {
        toast("Enter distance and select a vehicle.");
        return;
    }

    updateFare();

    toast("Estimated fare: " + money(fare.total));
});

/* =========================================
   RESET BOOKING FORM
========================================= */

$("bookingForm").addEventListener("reset", () => {
    setTimeout(() => {

        selectedPlaces = {
            pickup: null,
            destination: null
        };

        $("pickup").value = "";
        $("destination").value = "";
        $("distance").value = "";

        clearRoute();

        if (googleMap) {
            googleMap.setCenter({
                lat: 11.0168,
                lng: 76.9558
            });

            googleMap.setZoom(8);
        }

        if (window.google && window.google.maps) {
            google.maps.importLibrary("places").then(({ PlaceAutocompleteElement }) => {

                createPlaceAutocomplete(
                    "pickupAutocompleteHost",
                    "pickup",
                    PlaceAutocompleteElement
                );

                createPlaceAutocomplete(
                    "destinationAutocompleteHost",
                    "destination",
                    PlaceAutocompleteElement
                );
            });
        }

        $("bookingDate").value = today();

        $("distanceStatus").textContent =
            "Select both destinations from Google Maps suggestions.";

        updateFare();

    }, 0);
});

/* =========================================
   CUSTOMER BOOKING
========================================= */

$("bookingForm").addEventListener("submit", function(event) {
    event.preventDefault();

    const customer = $("customerName").value.trim();
    const phone = $("customerPhone").value.trim();
    const pickup = $("pickup").value.trim();
    const destination = $("destination").value.trim();
    const date = $("bookingDate").value;

    const driver = drivers.find(d =>
        d.id === $("bookingDriver").value
    );

    const vehicle = vehicles.find(v =>
        v.id === $("bookingVehicle").value
    );

    const fare = getFare();

    if (!customer || !/^[0-9]{10}$/.test(phone)) {
        toast("Enter customer name and valid phone number.");
        return;
    }

    if (!pickup || !destination ||
        pickup.toLowerCase() === destination.toLowerCase()) {
        toast("Select two different destinations.");
        return;
    }

    if (!selectedPlaces.pickup || !selectedPlaces.destination) {
        toast("Select both destinations using Google Maps.");
        return;
    }

    if (!date || date < today()) {
        toast("Select today or a future booking date.");
        return;
    }

    if (!driver || !vehicle || !fare) {
        toast("Select driver, vehicle and valid distance.");
        return;
    }

    if (driver.availability !== "Available") {
        toast("Selected driver is unavailable.");
        return;
    }

    const conflict = bookings.some(b =>
        b.status === "Booked" &&
       