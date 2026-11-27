"use strict";

const DEMO_ACCOUNTS_KEY = "rajabsphere.demo.accounts";
const DEMO_SESSION_KEY = "rajabsphere.demo.session";
const PASSWORD_HASH_ITERATIONS = 120000;
const DEMO_SESSION_DURATION_MS = 30 * 60 * 1000;

function setFieldError(field, message, helpTextId = "") {
    const errorId = `${field.id}-error`;
    let errorMessage = document.getElementById(errorId);

    if (message) {
        if (!errorMessage) {
            errorMessage = document.createElement("span");
            errorMessage.id = errorId;
            errorMessage.className = "field-error";
            errorMessage.setAttribute("aria-live", "polite");
            errorMessage.setAttribute("aria-atomic", "true");
            field.insertAdjacentElement("afterend", errorMessage);
        }

        errorMessage.hidden = false;
        errorMessage.textContent = message;
        field.setAttribute("aria-invalid", "true");
        field.setAttribute(
            "aria-describedby",
            helpTextId ? `${helpTextId} ${errorId}` : errorId
        );
        return false;
    }

    field.removeAttribute("aria-invalid");
    if (helpTextId) {
        field.setAttribute("aria-describedby", helpTextId);
    } else {
        field.removeAttribute("aria-describedby");
    }

    if (errorMessage) {
        errorMessage.hidden = true;
        errorMessage.textContent = "";
    }

    return true;
}

function bytesToHex(bytes) {
    return Array.from(bytes, (byte) =>
        byte.toString(16).padStart(2, "0")
    ).join("");
}

function hexToBytes(hex) {
    const bytes = new Uint8Array(hex.length / 2);

    for (let index = 0; index < bytes.length; index += 1) {
        bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
    }

    return bytes;
}

async function derivePasswordVerifier(password, salt) {
    if (!window.crypto || !window.crypto.subtle) {
        throw new Error("Web Crypto is unavailable.");
    }

    const key = await window.crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
    );
    const bits = await window.crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            salt,
            iterations: PASSWORD_HASH_ITERATIONS,
            hash: "SHA-256"
        },
        key,
        256
    );

    return bytesToHex(new Uint8Array(bits));
}

function readDemoAccounts() {
    const storedAccounts = sessionStorage.getItem(DEMO_ACCOUNTS_KEY);

    if (!storedAccounts) {
        return [];
    }

    const accounts = JSON.parse(storedAccounts);
    if (!Array.isArray(accounts)) {
        throw new Error("The demo account data is invalid.");
    }

    return accounts;
}

async function demoPasswordMatches(password, account) {
    if (
        typeof account.salt !== "string"
        || !/^[a-f\d]{32}$/i.test(account.salt)
        || typeof account.verifier !== "string"
        || !/^[a-f\d]{64}$/i.test(account.verifier)
    ) {
        return false;
    }

    const verifier = await derivePasswordVerifier(
        password,
        hexToBytes(account.salt)
    );
    if (verifier.length !== account.verifier.length) {
        return false;
    }

    let difference = 0;
    for (let index = 0; index < verifier.length; index += 1) {
        difference |= verifier.charCodeAt(index)
            ^ account.verifier.charCodeAt(index);
    }

    return difference === 0;
}

function readDemoSession() {
    const storedSession = sessionStorage.getItem(DEMO_SESSION_KEY);

    if (!storedSession) {
        return { session: null, expired: false };
    }

    const session = JSON.parse(storedSession);
    if (
        !session
        || typeof session.email !== "string"
        || !Number.isFinite(session.expiresAt)
    ) {
        sessionStorage.removeItem(DEMO_SESSION_KEY);
        return { session: null, expired: true };
    }

    if (Date.now() >= session.expiresAt) {
        sessionStorage.removeItem(DEMO_SESSION_KEY);
        return { session: null, expired: true };
    }

    return { session, expired: false };
}

function getDemoInitials(name) {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join("")
        .toUpperCase();
}

function renderDemoIdentity(name, profilePhoto) {
    const displayName = typeof name === "string" && name.trim()
        ? name.trim()
        : "Rajab Ahmed";
    const initials = getDemoInitials(displayName);

    document.querySelectorAll("[data-demo-user-name]").forEach((element) => {
        element.textContent = displayName;
    });
    document.querySelectorAll("[data-demo-user-initials]").forEach((element) => {
        const initialsText = element.querySelector(
            "[data-demo-user-initials-text]"
        );
        if (initialsText) {
            initialsText.textContent = initials;
        } else {
            element.textContent = initials;
        }
    });
    document.querySelectorAll("[data-demo-user-avatar]").forEach((image) => {
        const initialsText = image.parentElement.querySelector(
            "[data-demo-user-initials-text]"
        );
        if (typeof profilePhoto === "string" && profilePhoto) {
            image.src = profilePhoto;
            image.hidden = false;
            if (initialsText) {
                initialsText.hidden = true;
            }
        } else {
            image.removeAttribute("src");
            image.hidden = true;
            if (initialsText) {
                initialsText.hidden = false;
            }
        }
    });
}

function updateDemoIdentity(name, profilePhoto) {
    const { session } = readDemoSession();
    if (!session) {
        throw new Error("A signed-in account is required to update identity.");
    }

    session.name = typeof name === "string" && name.trim()
        ? name.trim()
        : "Rajab Ahmed";
    sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    renderDemoIdentity(session.name, profilePhoto);
}

window.RajabSphereAuth = {
    renderIdentity: renderDemoIdentity,
    updateIdentity: updateDemoIdentity
};

const signupForm = document.querySelector(".signup-form");
const loginForm = document.querySelector(".login-form");

if (signupForm) {
    const statusMessage = document.querySelector(".signup-note");
    const defaultStatusMessage = statusMessage.textContent.trim();
    const passwordInput = signupForm.querySelector("#password");
    const passwordToggle = signupForm.querySelector(".password-toggle");
    const passwordStrength = signupForm.querySelector(".password-strength");
    const passwordStrengthStatus = signupForm.querySelector(
        ".password-strength__status"
    );
    const passwordStrengthMeter = signupForm.querySelector(
        ".password-strength__meter"
    );
    const passwordStrengthFill = signupForm.querySelector(
        ".password-strength__meter-fill"
    );
    const submitButton = signupForm.querySelector('button[type="submit"]');
    const validators = {
        "first-name": (field) =>
            field.value.trim() ? "" : "Enter your first name.",
        "last-name": (field) =>
            field.value.trim() ? "" : "Enter your last name.",
        email: (field) => {
            if (!field.value.trim()) {
                return "Enter your email address.";
            }

            return field.validity.typeMismatch
                ? "Enter a valid email address."
                : "";
        },
        password: (field) => {
            if (!field.value.trim()) {
                return "Enter a password.";
            }

            return Array.from(field.value).length < 8
                ? "Use at least 8 characters for your password."
                : "";
        },
        "date-of-birth": (field) => {
            if (!field.value) {
                return "Enter your date of birth.";
            }

            const today = new Date();
            const todayString = [
                today.getFullYear(),
                String(today.getMonth() + 1).padStart(2, "0"),
                String(today.getDate()).padStart(2, "0")
            ].join("-");

            return field.value > todayString
                ? "Date of birth cannot be in the future."
                : "";
        },
        gender: (field) => field.value ? "" : "Choose an option."
    };
    const fields = Object.keys(validators).map((id) =>
        signupForm.querySelector(`#${id}`)
    );
    let hasAttemptedSubmit = false;
    let isSubmitting = false;

    function updatePasswordStrength() {
        const password = passwordInput.value;
        const meetsMinimumLength = Array.from(password).length >= 8;
        const checks = [
            /[A-Z]/.test(password),
            /[a-z]/.test(password),
            /\d/.test(password),
            /[^A-Za-z0-9]/.test(password)
        ];
        const characterTypes = checks.filter(Boolean).length;
        const score = !password
            ? 0
            : meetsMinimumLength
                ? characterTypes + 1
                : Math.min(characterTypes, 2);
        const level = !password
            ? "Not entered"
            : score <= 2
                ? "Weak"
                : score <= 4
                    ? "Medium"
                    : "Strong";

        passwordStrength.classList.remove(
            "is-weak",
            "is-medium",
            "is-strong"
        );

        if (password) {
            passwordStrength.classList.add(`is-${level.toLowerCase()}`);
        }

        passwordStrengthStatus.textContent = `Password strength: ${level}`;
        passwordStrengthMeter.setAttribute("aria-valuenow", String(score));
        passwordStrengthMeter.setAttribute(
            "aria-valuetext",
            password ? level : "Not entered"
        );
        passwordStrengthFill.style.width = `${score * 20}%`;
    }

    passwordToggle.addEventListener("click", () => {
        const shouldShowPassword = passwordInput.type === "password";
        const action = shouldShowPassword ? "Hide" : "Show";

        passwordInput.type = shouldShowPassword ? "text" : "password";
        passwordToggle.textContent = action;
        passwordToggle.setAttribute("aria-label", `${action} password`);
    });

    passwordInput.addEventListener("input", updatePasswordStrength);
    updatePasswordStrength();

    function validateField(field) {
        const message = validators[field.id](field);
        const helpTextId = field.id === "password" ? "password-strength" : "";
        return setFieldError(field, message, helpTextId);
    }

    function handleFieldChange(event) {
        const field = event.currentTarget;

        if (hasAttemptedSubmit) {
            validateField(field);
        }

        statusMessage.textContent = defaultStatusMessage;
    }

    fields.forEach((field) => {
        field.addEventListener("input", handleFieldChange);
        field.addEventListener("change", handleFieldChange);
    });

    signupForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (isSubmitting) {
            return;
        }

        hasAttemptedSubmit = true;

        const invalidFields = fields.filter((field) => !validateField(field));

        if (invalidFields.length) {
            statusMessage.textContent = "Please correct the highlighted fields.";
            invalidFields[0].focus();
            return;
        }

        isSubmitting = true;
        submitButton.disabled = true;
        statusMessage.textContent = "Creating your demo account...";

        try {
            const email = signupForm.querySelector("#email").value
                .trim()
                .toLowerCase();
            const accounts = readDemoAccounts();

            if (accounts.some((account) => account.email === email)) {
                const emailField = signupForm.querySelector("#email");
                setFieldError(
                    emailField,
                    "A demo account with this email already exists in this tab."
                );
                statusMessage.textContent =
                    "This email already has a demo account. Please sign in.";
                emailField.focus();
                isSubmitting = false;
                submitButton.disabled = false;
                return;
            }

            const salt = window.crypto.getRandomValues(new Uint8Array(16));
            const verifier = await derivePasswordVerifier(
                passwordInput.value,
                salt
            );

            // Store only the salt and derived verifier, never the entered password.
            accounts.push({
                email,
                firstName: signupForm.querySelector("#first-name").value.trim(),
                lastName: signupForm.querySelector("#last-name").value.trim(),
                salt: bytesToHex(salt),
                verifier
            });
            sessionStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(accounts));
            sessionStorage.removeItem(DEMO_SESSION_KEY);
            window.location.href = "index.html?registered=1";
        } catch (error) {
            statusMessage.textContent =
                "Demo registration could not complete. This browser must allow Web Crypto and session storage.";
            isSubmitting = false;
            submitButton.disabled = false;
        }
    });
}

if (loginForm) {
    const statusMessage = document.querySelector(".demo-note");
    const defaultStatusMessage = statusMessage.textContent.trim();
    const searchParams = new URLSearchParams(window.location.search);
    const validators = {
        email: (field) => {
            if (!field.value.trim()) {
                return "Enter your email address.";
            }

            return field.validity.typeMismatch
                ? "Enter a valid email address."
                : "";
        },
        password: (field) =>
            field.value ? "" : "Enter your password."
    };
    const fields = Object.keys(validators).map((id) =>
        loginForm.querySelector(`#${id}`)
    );
    const submitButton = loginForm.querySelector('button[type="submit"]');
    let hasAttemptedSubmit = false;
    let credentialMismatch = false;
    let isSubmitting = false;

    if (searchParams.has("registered")) {
        statusMessage.textContent =
            "Demo account created. Sign in with your email and password.";
    } else if (searchParams.has("loggedOut")) {
        statusMessage.textContent = "You have signed out.";
    } else if (searchParams.has("signinRequired")) {
        statusMessage.textContent = "Please sign in to access the demo home page.";
    } else if (searchParams.has("sessionExpired")) {
        statusMessage.textContent = "Your demo session expired. Please sign in again.";
    } else if (searchParams.has("sessionError") || searchParams.has("logoutError")) {
        statusMessage.textContent =
            "The demo session could not be updated. Check that session storage is enabled.";
    }

    function validateField(field) {
        return setFieldError(field, validators[field.id](field));
    }

    function handleFieldChange(event) {
        if (credentialMismatch) {
            setFieldError(loginForm.querySelector("#password"), "");
            credentialMismatch = false;
        }

        if (hasAttemptedSubmit) {
            validateField(event.currentTarget);
        }

        statusMessage.textContent = defaultStatusMessage;
    }

    fields.forEach((field) => {
        field.addEventListener("input", handleFieldChange);
        field.addEventListener("change", handleFieldChange);
    });

    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (isSubmitting) {
            return;
        }

        hasAttemptedSubmit = true;

        const invalidFields = fields.filter((field) => !validateField(field));

        if (invalidFields.length) {
            statusMessage.textContent = "Please correct the highlighted fields.";
            invalidFields[0].focus();
            return;
        }

        isSubmitting = true;
        submitButton.disabled = true;
        statusMessage.textContent = "Checking your demo sign-in...";

        try {
            const email = loginForm.querySelector("#email").value
                .trim()
                .toLowerCase();
            const password = loginForm.querySelector("#password").value;
            const account = readDemoAccounts().find(
                (demoAccount) => demoAccount.email === email
            );

            if (!account || !(await demoPasswordMatches(password, account))) {
                credentialMismatch = true;
                setFieldError(
                    loginForm.querySelector("#password"),
                    "Email or password is incorrect."
                );
                statusMessage.textContent = "Email or password is incorrect.";
                isSubmitting = false;
                submitButton.disabled = false;
                return;
            }

            sessionStorage.setItem(
                DEMO_SESSION_KEY,
                JSON.stringify({
                    email: account.email,
                    name: [
                        account.firstName,
                        account.lastName
                    ].filter((part) => (
                        typeof part === "string" && part.trim()
                    )).join(" ") || "Rajab Ahmed",
                    expiresAt: Date.now() + DEMO_SESSION_DURATION_MS
                })
            );
            window.location.href = "home.html?signedIn=1";
        } catch (error) {
            statusMessage.textContent =
                "Demo sign-in could not complete. This browser must allow Web Crypto and session storage.";
            isSubmitting = false;
            submitButton.disabled = false;
        }
    });
}

if (
    document.body.classList.contains("home-page")
    || document.body.classList.contains("profile-page")
) {
    try {
        const { session: demoSession, expired } = readDemoSession();

        if (!demoSession) {
            const redirectMessage = expired ? "sessionExpired" : "signinRequired";
            window.location.replace(`index.html?${redirectMessage}=1`);
        } else {
            const homeSearchParams = new URLSearchParams(window.location.search);
            if (homeSearchParams.has("signedIn")) {
                const authStatus = document.querySelector(".home-auth-status");
                if (authStatus) {
                    authStatus.textContent =
                        "You are signed in to the RajabSphere demo.";
                    authStatus.hidden = false;
                }
                window.history.replaceState(
                    null,
                    "",
                    `${window.location.pathname}${window.location.hash}`
                );
            }

            let savedProfile = null;
            try {
                if (window.RajabSphereProfileStore) {
                    savedProfile = window.RajabSphereProfileStore.getProfile(
                        demoSession.email
                    );
                }
            } catch (error) {
                const profileStatus = document.querySelector(".home-auth-status");
                if (profileStatus) {
                    profileStatus.textContent =
                        "Saved profile details could not be loaded. Your current session details are still available.";
                    profileStatus.hidden = false;
                }
            }
            const profileName = savedProfile && savedProfile.name
                ? savedProfile.name
                : demoSession.name;
            demoSession.name = profileName;
            sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(demoSession));
            renderDemoIdentity(
                profileName,
                savedProfile ? savedProfile.profilePhoto : ""
            );

            window.setTimeout(() => {
                try {
                    const { session, expired: sessionExpired } = readDemoSession();
                    if (!session && sessionExpired) {
                        window.location.replace("index.html?sessionExpired=1");
                    }
                } catch (error) {
                    window.location.replace("index.html?sessionError=1");
                }
            }, Math.max(0, demoSession.expiresAt - Date.now()));

            document.querySelectorAll("[data-demo-logout]").forEach((link) => {
                link.addEventListener("click", (event) => {
                    event.preventDefault();

                    try {
                        sessionStorage.removeItem(DEMO_SESSION_KEY);
                        window.location.replace("index.html?loggedOut=1");
                    } catch (error) {
                        window.location.replace("index.html?logoutError=1");
                    }
                });
            });
        }
    } catch (error) {
        window.location.replace("index.html?sessionError=1");
    }
}
