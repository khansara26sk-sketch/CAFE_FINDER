
const FOURSQUARE_API_KEY = "VCMZIO4IJUNYKTYN4LY0UMXRSTF2KYXMS53SNTDSTQ531DTY";
const UNSPLASH_ACCESS_KEY = "b_LqSKcg2wIMDxIrmxzJSBeweoP8cxUMtW06KKr3mYo";


class CafeFinderApp {
    constructor() {
        this.searchInput = document.getElementById("search");
        this.resultsContainer = document.getElementById("cafe-list");
        this.statusText = document.getElementById("status");

        this.modal = document.getElementById("cafe-modal");
        this.closeButton = document.getElementById("close-modal");

        this.cafes = [];

        this.searchInput.addEventListener("keypress", e => {
            if (e.key === "Enter") this.searchCafes();
        });

        this.closeButton.addEventListener("click", () => this.closeModal());

        this.modal.addEventListener("click", e => {
            if (e.target === this.modal) this.closeModal();
        });

        this.resultsContainer.addEventListener("click", e => {
            const card = e.target.closest(".cafe-item");
            if (card) this.openModal(card.dataset.id);
        });
    }

    async searchCafes() {
        const city = this.searchInput.value.trim();
        if (!city) return;

        this.resultsContainer.innerHTML = "";
        this.statusText.textContent = "Fetching cafes from OpenStreetMap...";

        try {
            this.cafes = await this.fetchCafesFromOSM(city);

            if (!this.cafes.length) {
                this.statusText.textContent = "No cafes found in this city.";
                return;
            }

            this.statusText.textContent = `Found ${this.cafes.length} cafes in ${city}`;

            for (const cafe of this.cafes) {
                cafe.image = this.placeholder();

                const card = document.createElement("div");
                card.className = "cafe-item";
                card.dataset.id = cafe.id;
                card.innerHTML = `
                    <img src="${cafe.image}" alt="${cafe.name}">
                    <h3>${cafe.name}</h3>
                    <p>Rating: ${cafe.rating}</p>
                    <p>${cafe.address}</p>
                `;
                this.resultsContainer.appendChild(card);

                // Load real image asynchronously
                this.loadRealImage(cafe, city, card);
            }
        } catch (err) {
            console.error(err);
            this.statusText.textContent = "Error fetching cafes.";
        }
    }

    /* ===== FETCH CAFES FROM OSM ===== */
    async fetchCafesFromOSM(city) {
        const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(city)}`);
        const geoData = await geoRes.json();
        if (!geoData.length) return [];

        const lat = geoData[0].lat;
        const lon = geoData[0].lon;

        const query = `
            [out:json][timeout:60][maxsize:1073741824];
            (
              node["amenity"="cafe"](around:20000,${lat},${lon});
              way["amenity"="cafe"](around:20000,${lat},${lon});
              relation["amenity"="cafe"](around:20000,${lat},${lon});
            );
            out center;
        `;

        const url = "https://overpass.kumi.systems/api/interpreter?data=" + encodeURIComponent(query);

        const res = await fetch(url);
        const data = await res.json();

        return data.elements.map(el => ({
            id: el.id,
            name: el.tags?.name || "Unnamed Cafe",
            address: el.tags?.["addr:street"] || "Address not available",
            hours: el.tags?.opening_hours || "Hours not available",
            phone: el.tags?.phone || "Phone not available",
            rating: Math.round(Math.random() * 2 + 3) // demo rating
        }));
    }

    /* ===== IMAGE PIPELINE ===== */
    async loadRealImage(cafe, city, card) {
        let img = await this.fetchFoursquareImage(cafe.name, city);
        if (!img) img = await this.fetchUnsplashImage(cafe.name, city);

        cafe.image = img;
        card.querySelector("img").src = img;
    }

    async fetchFoursquareImage(name, city) {
        try {
            const searchUrl = `https://api.foursquare.com/v3/places/search?query=${encodeURIComponent(name)}&near=${encodeURIComponent(city)}&limit=1`;
            const searchRes = await fetch(searchUrl, { headers: { Authorization: FOURSQUARE_API_KEY } });
            const searchData = await searchRes.json();

            if (!searchData.results?.length) return null;

            const fsqId = searchData.results[0].fsq_id;

            const photoRes = await fetch(`https://api.foursquare.com/v3/places/${fsqId}/photos`, { headers: { Authorization: FOURSQUARE_API_KEY } });
            const photos = await photoRes.json();

            if (!photos.length) return null;

            return `${photos[0].prefix}original${photos[0].suffix}`;
        } catch {
            return null;
        }
    }

    async fetchUnsplashImage(name, city) {
        try {
            const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(name + " cafe " + city)}&per_page=1&client_id=${UNSPLASH_ACCESS_KEY}`;
            const res = await fetch(url);
            const data = await res.json();

            return data.results?.[0]?.urls?.small || this.placeholder();
        } catch {
            return this.placeholder();
        }
    }

    placeholder() {
        return "https://via.placeholder.com/400x300?text=Cafe";
    }

    /* ===== MODAL ===== */
    openModal(id) {
        const cafe = this.cafes.find(c => c.id == id);
        if (!cafe) return;

        document.getElementById("modal-name").textContent = cafe.name;
        document.getElementById("modal-address").textContent = cafe.address;
        document.getElementById("modal-hours").textContent = cafe.hours;
        document.getElementById("modal-phone").textContent = cafe.phone;
        document.getElementById("modal-image").src = cafe.image;

        document.getElementById("modal-map").href =
            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cafe.name + " " + cafe.address)}`;

        this.modal.classList.remove("hidden");
    }

    closeModal() {
        this.modal.classList.add("hidden");
    }
}

/* ===== INIT ===== */
window.addEventListener("DOMContentLoaded", () => {
    new CafeFinderApp();
});
