"use strict";

(function () {
    const profileStore = window.RajabSphereProfileStore;
    const profileView = window.RajabSphereProfileView;
    const editButton = document.querySelector("#edit-profile-button");
    const editDialog = document.querySelector("#profile-edit-dialog");
    const editForm = document.querySelector("#profile-edit-form");
    const editFeedback = document.querySelector("#profile-edit-feedback");
    const editStatus = document.querySelector("#profile-edit-status");
    const saveButton = document.querySelector("#save-profile-edit");
    const nameField = document.querySelector("#profile-edit-name");
    const fields = {
        name: nameField,
        bio: document.querySelector("#profile-edit-bio"),
        location: document.querySelector("#profile-edit-location"),
        education: document.querySelector("#profile-edit-education"),
        work: document.querySelector("#profile-edit-work")
    };
    const photoInputs = {
        avatar: document.querySelector("#profile-edit-avatar-file"),
        cover: document.querySelector("#profile-edit-cover-file")
    };
    const MAX_FILE_SIZE = 12 * 1024 * 1024;
    const MAX_IMAGE_PIXELS = 20000000;
    const MAX_COMPRESSED_LENGTH = 1000000;
    const DEFAULT_COVER = "assets/images/social/story-waterfront.jpg";
    const fieldLimits = {
        name: 80,
        bio: 160,
        location: 100,
        education: 120,
        work: 120
    };
    const imageSelectionSequence = {
        avatar: 0,
        cover: 0
    };
    const pendingObjectUrls = new Set();
    let photoDrafts = createPhotoDrafts();

    if (
        !profileStore
        || !profileView
        || !editButton
        || !editDialog
        || !editForm
        || !editFeedback
        || !editStatus
        || !saveButton
        || !fields.name
        || !fields.bio
        || !fields.location
        || !fields.education
        || !fields.work
        || !photoInputs.avatar
        || !photoInputs.cover
    ) {
        throw new Error("The RajabSphere profile editor is missing required page elements.");
    }

    function createPhotoDrafts() {
        return {
            avatar: { dirty: false, remove: false, file: null, image: null, objectUrl: "" },
            cover: { dirty: false, remove: false, file: null, image: null, objectUrl: "" }
        };
    }

    function initialsFor(name) {
        return name
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part.charAt(0))
            .join("")
            .toUpperCase() || "RA";
    }

    function setFeedback(message, isError) {
        editFeedback.textContent = message;
        editFeedback.classList.toggle("is-error", Boolean(isError));
    }

    function setFieldError(field, message) {
        const errorMessage = document.querySelector(`#${field.id}-error`);
        field.setAttribute("aria-invalid", message ? "true" : "false");
        if (!message) {
            field.removeAttribute("aria-invalid");
        }
        if (errorMessage) {
            errorMessage.textContent = message;
            errorMessage.hidden = !message;
        }
    }

    function validateField(field) {
        const fieldName = field.name;
        const value = field.value;
        let message = "";
        if (fieldName === "name" && !value.trim()) {
            message = "Enter your name.";
        } else if (value.length > fieldLimits[fieldName]) {
            message = `Use no more than ${fieldLimits[fieldName]} characters.`;
        }

        setFieldError(field, message);
        return !message;
    }

    function validateForm() {
        const invalidFields = Object.values(fields).filter(
            (field) => !validateField(field)
        );
        if (!invalidFields.length) {
            return true;
        }

        invalidFields[0].focus();
        return false;
    }

    function setPhotoError(type, message) {
        const input = photoInputs[type];
        const error = document.querySelector(`#profile-edit-${type}-error`);
        if (message) {
            input.setAttribute("aria-invalid", "true");
        } else {
            input.removeAttribute("aria-invalid");
        }
        error.textContent = message;
        error.hidden = !message;
    }

    function hasPhotoErrors() {
        return ["avatar", "cover"].find((type) => {
            const error = document.querySelector(`#profile-edit-${type}-error`);
            if (!error.hidden) {
                photoInputs[type].focus();
                return true;
            }

            return false;
        }) !== undefined;
    }

    function releaseObjectUrl(url) {
        if (!url) {
            return;
        }

        pendingObjectUrls.delete(url);
        URL.revokeObjectURL(url);
    }

    function updatePhotoPreview(type, source) {
        if (type === "avatar") {
            const image = document.querySelector("#profile-edit-avatar-preview");
            const placeholder = document.querySelector(
                "#profile-edit-avatar-placeholder"
            );
            image.hidden = !source;
            placeholder.hidden = Boolean(source);
            placeholder.textContent = initialsFor(fields.name.value);
            if (source) {
                image.src = source;
            } else {
                image.removeAttribute("src");
            }
            return;
        }

        const image = document.querySelector("#profile-edit-cover-preview");
        image.src = source || DEFAULT_COVER;
    }

    function loadImage(source) {
        return new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error("The selected file is not a readable image."));
            image.src = source;
        });
    }

    async function handlePhotoSelection(event) {
        const input = event.currentTarget;
        const type = input.dataset.photoType;
        const file = input.files && input.files[0];
        if (!file) {
            return;
        }

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            input.value = "";
            setPhotoError(type, "Choose a JPG, PNG, or WebP image.");
            return;
        }
        if (file.size > MAX_FILE_SIZE) {
            input.value = "";
            setPhotoError(type, "Choose an image smaller than 12 MB.");
            return;
        }

        const sequence = ++imageSelectionSequence[type];
        const candidateUrl = URL.createObjectURL(file);
        pendingObjectUrls.add(candidateUrl);

        try {
            const image = await loadImage(candidateUrl);
            if (sequence !== imageSelectionSequence[type]) {
                releaseObjectUrl(candidateUrl);
                return;
            }
            if (image.naturalWidth * image.naturalHeight > MAX_IMAGE_PIXELS) {
                releaseObjectUrl(candidateUrl);
                input.value = "";
                setPhotoError(type, "This image has too many pixels. Choose a smaller image.");
                return;
            }

            const oldDraft = photoDrafts[type];
            if (oldDraft.objectUrl) {
                releaseObjectUrl(oldDraft.objectUrl);
            }
            pendingObjectUrls.delete(candidateUrl);
            photoDrafts[type] = {
                dirty: true,
                remove: false,
                file,
                image,
                objectUrl: candidateUrl
            };
            updatePhotoPreview(type, candidateUrl);
            setPhotoError(type, "");
        } catch (error) {
            releaseObjectUrl(candidateUrl);
            if (sequence === imageSelectionSequence[type]) {
                input.value = "";
                setPhotoError(type, error.message);
            }
        }
    }

    function removePhoto(type) {
        const currentDraft = photoDrafts[type];
        if (currentDraft.objectUrl) {
            releaseObjectUrl(currentDraft.objectUrl);
        }
        imageSelectionSequence[type] += 1;
        photoDrafts[type] = {
            dirty: true,
            remove: true,
            file: null,
            image: null,
            objectUrl: ""
        };
        photoInputs[type].value = "";
        setPhotoError(type, "");
        updatePhotoPreview(type, "");
    }

    function compressImage(image, maxWidth, maxHeight) {
        const scale = Math.min(
            1,
            maxWidth / image.naturalWidth,
            maxHeight / image.naturalHeight
        );
        let width = Math.max(1, Math.round(image.naturalWidth * scale));
        let height = Math.max(1, Math.round(image.naturalHeight * scale));

        for (let attempt = 0; attempt < 4; attempt += 1) {
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext("2d");
            if (!context) {
                throw new Error("Image processing is unavailable in this browser.");
            }

            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, width, height);
            context.drawImage(image, 0, 0, width, height);
            const dataUrl = canvas.toDataURL(
                "image/jpeg",
                Math.max(0.5, 0.82 - attempt * 0.1)
            );
            if (dataUrl.length <= MAX_COMPRESSED_LENGTH) {
                return dataUrl;
            }

            width = Math.max(1, Math.round(width * 0.78));
            height = Math.max(1, Math.round(height * 0.78));
        }

        throw new Error("This photo is still too large after compression. Choose a smaller image.");
    }

    async function buildProfileForSave() {
        const profile = profileView.getCurrentProfile();
        Object.keys(fields).forEach((fieldName) => {
            profile[fieldName] = fields[fieldName].value.trim();
        });

        for (const type of ["avatar", "cover"]) {
            const draft = photoDrafts[type];
            if (!draft.dirty) {
                continue;
            }

            const property = type === "avatar" ? "profilePhoto" : "coverPhoto";
            profile[property] = draft.remove
                ? ""
                : compressImage(
                    draft.image,
                    type === "avatar" ? 512 : 1600,
                    type === "avatar" ? 512 : 700
                );
        }

        return profile;
    }

    function populateEditor() {
        const profile = profileView.getCurrentProfile();
        Object.keys(fields).forEach((fieldName) => {
            fields[fieldName].value = profile[fieldName] || "";
            setFieldError(fields[fieldName], "");
        });
        setFeedback("", false);
        editStatus.textContent = "";
        photoDrafts = createPhotoDrafts();
        Object.values(photoInputs).forEach((input) => {
            input.value = "";
            input.removeAttribute("aria-invalid");
        });
        setPhotoError("avatar", "");
        setPhotoError("cover", "");
        updatePhotoPreview("avatar", profile.profilePhoto);
        updatePhotoPreview("cover", profile.coverPhoto);
    }

    function cleanupTemporaryImages() {
        Object.keys(imageSelectionSequence).forEach((type) => {
            imageSelectionSequence[type] += 1;
        });
        pendingObjectUrls.forEach((url) => URL.revokeObjectURL(url));
        pendingObjectUrls.clear();
        Object.keys(photoDrafts).forEach((type) => {
            if (photoDrafts[type].objectUrl) {
                URL.revokeObjectURL(photoDrafts[type].objectUrl);
            }
        });
        photoDrafts = createPhotoDrafts();
        Object.values(photoInputs).forEach((input) => {
            input.value = "";
        });
    }

    editButton.addEventListener("click", () => {
        populateEditor();
        editDialog.showModal();
        nameField.focus();
    });

    document.querySelector("#cancel-profile-edit").addEventListener("click", () => {
        editDialog.close("cancel");
    });
    document.querySelector("#close-profile-editor").addEventListener("click", () => {
        editDialog.close("cancel");
    });

    editDialog.addEventListener("close", cleanupTemporaryImages);

    Object.values(fields).forEach((field) => {
        field.addEventListener("input", () => {
            validateField(field);
            setFeedback("", false);
            if (field === nameField && !photoDrafts.avatar.dirty) {
                updatePhotoPreview(
                    "avatar",
                    profileView.getCurrentProfile().profilePhoto
                );
            }
        });
    });

    Object.values(photoInputs).forEach((input) => {
        input.addEventListener("change", handlePhotoSelection);
    });
    document.querySelector("#remove-profile-picture").addEventListener(
        "click",
        () => removePhoto("avatar")
    );
    document.querySelector("#remove-cover-photo").addEventListener(
        "click",
        () => removePhoto("cover")
    );

    editForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!validateForm()) {
            setFeedback("Please correct the highlighted fields.", true);
            return;
        }
        if (hasPhotoErrors()) {
            setFeedback("Please choose valid images or clear the photo errors.", true);
            return;
        }
        if (pendingObjectUrls.size) {
            setFeedback("Wait for the selected photo to finish loading.", true);
            return;
        }

        saveButton.disabled = true;
        setFeedback("Saving your profile...", false);
        try {
            const profile = await buildProfileForSave();
            const session = JSON.parse(
                sessionStorage.getItem("rajabsphere.demo.session") || "null"
            );
            if (!session || typeof session.email !== "string") {
                throw new Error("Please sign in again before saving your profile.");
            }
            const savedProfile = profileStore.saveProfile(
                session.email,
                profile
            );
            profileView.applyProfile(savedProfile);
            try {
                window.RajabSphereAuth.updateIdentity(
                    savedProfile.name,
                    savedProfile.profilePhoto
                );
            } catch (error) {
                editStatus.textContent =
                    "Profile saved. The current tab could not refresh its sign-in details.";
            }
            if (!editStatus.textContent) {
                editStatus.textContent = "Profile updated.";
            }
            editDialog.close("saved");
        } catch (error) {
            setFeedback(
                error && error.name === "QuotaExceededError"
                    ? "The browser's storage is full. Remove a photo or choose smaller images before saving."
                    : `Profile could not be saved: ${error.message}`,
                true
            );
        } finally {
            saveButton.disabled = false;
        }
    });

    window.addEventListener("pagehide", cleanupTemporaryImages);
})();
