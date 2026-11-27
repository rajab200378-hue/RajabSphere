"use strict";

(function () {
    const PROFILE_STORAGE_KEY = "rajabsphere.demo.profiles.v1";
    const MAX_PHOTO_DATA_URL_LENGTH = 1000000;
    const TEXT_LIMITS = {
        name: 80,
        bio: 160,
        location: 100,
        education: 120,
        work: 120
    };

    function emptyProfile() {
        return {
            name: "",
            bio: "",
            location: "",
            education: "",
            work: "",
            profilePhoto: "",
            coverPhoto: ""
        };
    }

    function normalizePhoto(photo) {
        if (
            typeof photo === "string"
            && photo.length <= MAX_PHOTO_DATA_URL_LENGTH
            && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)
        ) {
            return photo;
        }

        return "";
    }

    function normalizeProfile(profile) {
        const source = profile && typeof profile === "object" ? profile : {};
        const normalized = emptyProfile();

        Object.keys(TEXT_LIMITS).forEach((field) => {
            normalized[field] = typeof source[field] === "string"
                ? source[field].trim().slice(0, TEXT_LIMITS[field])
                : "";
        });
        normalized.profilePhoto = normalizePhoto(source.profilePhoto);
        normalized.coverPhoto = normalizePhoto(source.coverPhoto);
        return normalized;
    }

    function readProfiles() {
        const serialized = window.localStorage.getItem(PROFILE_STORAGE_KEY);
        if (!serialized) {
            return {};
        }

        let profiles;
        try {
            profiles = JSON.parse(serialized);
        } catch (error) {
            throw new Error("Saved profile data is corrupted.");
        }

        if (!profiles || typeof profiles !== "object" || Array.isArray(profiles)) {
            throw new Error("Saved profile data has an invalid format.");
        }

        return profiles;
    }

    function getProfile(email) {
        if (typeof email !== "string" || !email.trim()) {
            throw new Error("A signed-in account is required to load a profile.");
        }

        return normalizeProfile(readProfiles()[email.trim().toLowerCase()]);
    }

    function saveProfile(email, profile) {
        if (typeof email !== "string" || !email.trim()) {
            throw new Error("A signed-in account is required to save a profile.");
        }

        const normalized = normalizeProfile(profile);
        if (!normalized.name) {
            throw new Error("A profile name is required.");
        }

        const profiles = readProfiles();
        profiles[email.trim().toLowerCase()] = normalized;
        window.localStorage.setItem(
            PROFILE_STORAGE_KEY,
            JSON.stringify(profiles)
        );
        return normalized;
    }

    window.RajabSphereProfileStore = {
        getProfile,
        saveProfile
    };
})();
