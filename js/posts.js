"use strict";

(function () {
    const MEDIA_UPLOAD_CONFIG = Object.freeze({
        maxFileSizeBytes: 25 * 1024 * 1024
    });
    const SUPPORTED_MEDIA_TYPES = {
        jpg: { kind: "image", mimeType: "image/jpeg" },
        jpeg: { kind: "image", mimeType: "image/jpeg" },
        png: { kind: "image", mimeType: "image/png" },
        webp: { kind: "image", mimeType: "image/webp" },
        mp4: { kind: "video", mimeType: "video/mp4" },
        webm: { kind: "video", mimeType: "video/webm" }
    };
    const POST_REACTIONS = [
        { type: "like", label: "Like", emoji: "👍" },
        { type: "love", label: "Love", emoji: "❤️" },
        { type: "care", label: "Care", emoji: "🤗" },
        { type: "haha", label: "Haha", emoji: "😂" },
        { type: "wow", label: "Wow", emoji: "😮" },
        { type: "sad", label: "Sad", emoji: "😢" },
        { type: "angry", label: "Angry", emoji: "😡" }
    ];
    const POST_AUDIENCES = [
        { value: "public", label: "Public" },
        { value: "friends", label: "Friends" },
        { value: "only-me", label: "Only Me" }
    ];
    const FEED_PREFERENCES_KEY = "rajabsphere.feed-preferences.v1";
    const FEED_PREFERENCES_VERSION = 1;
    const FEED_SORT_OPTIONS = ["latest", "oldest", "popular"];
    const FEED_FILTER_OPTIONS = ["all", "text", "media"];
    const postStore = window.RajabSpherePostStore;
    const feed = document.querySelector("#post-feed");
    const feedColumn = document.querySelector(".feed-column");
    const savedFeed = document.querySelector("#saved-posts-feed");
    const savedPostsHeading = document.querySelector("#saved-posts-title");
    const feedSearchInput = document.querySelector("#site-search");
    const feedSortSelect = document.querySelector("#feed-sort");
    const feedFilterSelect = document.querySelector("#feed-filter");
    const feedPreferencesStatus = document.querySelector(
        "#feed-controls-status"
    );
    const clearFeedControlsButton = document.querySelector(
        "#clear-feed-controls"
    );
    const notificationsMenu = document.querySelector(".notifications-menu");
    const notificationsToggle = document.querySelector(
        "#notifications-toggle"
    );
    const notificationsPanel = document.querySelector("#notifications-panel");
    const notificationsList = document.querySelector("#notifications-list");
    const notificationsEmpty = document.querySelector("#notifications-empty");
    const notificationCount = document.querySelector("#notification-count");
    const markAllNotificationsButton = document.querySelector(
        "#mark-all-notifications-read"
    );
    const postComposer = document.querySelector("#post-composer");
    const postAudienceInput = document.querySelector("#post-audience");
    const mediaInput = document.querySelector("#post-media-input");
    const mediaButton = document.querySelector("#choose-post-media");
    const mediaPreviews = document.querySelector("#media-previews");
    const dropzone = document.querySelector("#media-dropzone");
    const mediaDropHint = document.querySelector("#media-drop-hint");

    if (
        !postStore
        || !feed
        || !feedColumn
        || !savedFeed
        || !savedPostsHeading
        || !feedSearchInput
        || !feedSortSelect
        || !feedFilterSelect
        || !feedPreferencesStatus
        || !clearFeedControlsButton
        || !notificationsMenu
        || !notificationsToggle
        || !notificationsPanel
        || !notificationsList
        || !notificationsEmpty
        || !notificationCount
        || !markAllNotificationsButton
        || !postComposer
        || !postAudienceInput
        || !mediaInput
        || !mediaButton
        || !mediaPreviews
        || !dropzone
        || !mediaDropHint
    ) {
        throw new Error("The RajabSphere feed requires its store and page elements.");
    }

    const postInput = postComposer.querySelector("#post-text");
    const postStatus = postComposer.querySelector("#post-status");
    const profileName = document.querySelector(
        ".profile-menu__identity strong"
    );
    const authorName = profileName
        ? profileName.textContent.trim()
        : "Rajab Ahmed";
    const selectedMedia = [];
    const activeObjectUrls = new Set();
    let mediaSequence = 0;
    let commentPanelSequence = 0;
    let editingPostId = null;
    let editDraft = null;
    let currentUserId = "";
    let currentUserPhoto = "";
    let activeMediaTarget = "composer";
    let feedPreferencesNotice = "";

    function showPostStatus(message, isError) {
        postStatus.textContent = message;
        postStatus.classList.toggle("is-error", isError);
    }

    function showFeedPreferencesStatus(message, isError) {
        feedPreferencesStatus.textContent = message;
        feedPreferencesStatus.classList.toggle("is-error", Boolean(isError));
    }

    function getPostAuthorName(post) {
        return currentUserId
            && post.ownerId === currentUserId
            && authorName
            ? authorName
            : post.author.name;
    }

    function getPostAuthor(post) {
        if (
            currentUserId
            && post.ownerId === currentUserId
            && currentUserPhoto
        ) {
            return {
                ...post.author,
                avatarUrl: currentUserPhoto
            };
        }

        return post.author;
    }

    function getCurrentFeedPreferences() {
        return {
            version: FEED_PREFERENCES_VERSION,
            sort: feedSortSelect.value,
            filter: feedFilterSelect.value,
            search: feedSearchInput.value
        };
    }

    function persistFeedPreferences() {
        try {
            window.localStorage.setItem(
                FEED_PREFERENCES_KEY,
                JSON.stringify(getCurrentFeedPreferences())
            );
            return true;
        } catch (error) {
            return false;
        }
    }

    function clearStoredFeedPreferences() {
        try {
            window.localStorage.removeItem(FEED_PREFERENCES_KEY);
            return true;
        } catch (error) {
            return false;
        }
    }

    function resetFeedPreferenceControls() {
        feedSortSelect.value = "latest";
        feedFilterSelect.value = "all";
        feedSearchInput.value = "";
    }

    function restoreFeedPreferences() {
        let serializedPreferences;
        try {
            serializedPreferences = window.localStorage.getItem(
                FEED_PREFERENCES_KEY
            );
        } catch (error) {
            showFeedPreferencesStatus(
                "Feed preferences could not be loaded from browser storage.",
                true
            );
            return;
        }

        if (!serializedPreferences) {
            return;
        }

        let savedPreferences;
        try {
            savedPreferences = JSON.parse(serializedPreferences);
        } catch (error) {
            resetFeedPreferenceControls();
            const cleared = clearStoredFeedPreferences();
            showFeedPreferencesStatus(
                cleared
                    ? "Invalid saved feed preferences were reset."
                    : "Invalid saved feed preferences were reset for this page, but could not be cleared from storage.",
                true
            );
            return;
        }

        if (
            !savedPreferences
            || typeof savedPreferences !== "object"
            || Array.isArray(savedPreferences)
            || savedPreferences.version !== FEED_PREFERENCES_VERSION
        ) {
            resetFeedPreferenceControls();
            const cleared = clearStoredFeedPreferences();
            showFeedPreferencesStatus(
                cleared
                    ? "Invalid saved feed preferences were reset."
                    : "Invalid saved feed preferences were reset for this page, but could not be cleared from storage.",
                true
            );
            return;
        }

        const validSort = FEED_SORT_OPTIONS.includes(savedPreferences.sort);
        const validFilter = FEED_FILTER_OPTIONS.includes(
            savedPreferences.filter
        );
        const validSearch = typeof savedPreferences.search === "string";

        feedSortSelect.value = validSort
            ? savedPreferences.sort
            : "latest";
        feedFilterSelect.value = validFilter
            ? savedPreferences.filter
            : "all";
        feedSearchInput.value = validSearch
            ? savedPreferences.search
            : "";

        if (!validSort || !validFilter || !validSearch) {
            const saved = persistFeedPreferences();
            showFeedPreferencesStatus(
                saved
                    ? "Invalid saved feed options were corrected."
                    : "Invalid saved feed options were corrected for this page, but could not be saved.",
                !saved
            );
        }
    }

    function updateFeedFromControls() {
        renderFilteredFeed();
        const saved = persistFeedPreferences();
        showFeedPreferencesStatus(
            saved
                ? ""
                : "Feed settings are active for this page but could not be saved.",
            !saved
        );
    }

    function getPostSearchText(post) {
        if (!post || typeof post !== "object") {
            return "";
        }

        const searchableParts = [
            post.author && typeof post.author.name === "string"
                ? post.author.name
                : "",
            typeof post.text === "string" ? post.text : ""
        ];
        if (typeof post.sharedPostId === "string") {
            const originalPost = postStore.getOriginalPost(post.id);
            if (originalPost) {
                searchableParts.push(
                    originalPost.author.name,
                    originalPost.text
                );
            }
        }

        return searchableParts.join(" ").toLowerCase();
    }

    function isMediaPost(post) {
        const originalPost = typeof post.sharedPostId === "string"
            ? postStore.getOriginalPost(post.id)
            : null;
        const mediaPost = originalPost || post;
        return Boolean(
            (Array.isArray(post.media) && post.media.length)
            || (Array.isArray(mediaPost.media) && mediaPost.media.length)
        );
    }

    function getPostPopularity(post) {
        const engagement = post.engagement || {};
        const count = (item) => (
            item && Number.isFinite(item.count) && item.count > 0
                ? item.count
                : 0
        );
        const reactionCount = Object.values(engagement.reactions || {})
            .reduce((total, reaction) => total + count(reaction), 0);

        return count(engagement.likes)
            + count(engagement.comments)
            + count(engagement.shares)
            + reactionCount;
    }

    function getPostTimestamp(post) {
        if (!post || typeof post.createdAt !== "string") {
            return null;
        }
        const timestamp = Date.parse(post.createdAt);
        return Number.isFinite(timestamp) ? timestamp : null;
    }

    function canViewerSeePost(post) {
        if (!post || typeof post !== "object") {
            return false;
        }

        if (typeof post.sharedPostId === "string") {
            const originalPost = postStore.getOriginalPost(post.id);
            if (originalPost && !canViewerSeePost(originalPost)) {
                return false;
            }
        }

        const audience = POST_AUDIENCES.some(
            (option) => option.value === post.audience
        )
            ? post.audience
            : "public";
        if (audience === "public") {
            return true;
        }

        return Boolean(currentUserId && post.ownerId === currentUserId);
    }

    function getVisiblePosts(posts) {
        const sourcePosts = Array.isArray(posts) ? posts : [];
        const searchTerms = feedSearchInput.value
            .trim()
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean);
        const selectedFilter = ["all", "text", "media"].includes(
            feedFilterSelect.value
        )
            ? feedFilterSelect.value
            : "all";
        const selectedSort = ["latest", "oldest", "popular"].includes(
            feedSortSelect.value
        )
            ? feedSortSelect.value
            : "latest";

        return sourcePosts
            .map((post, index) => ({ post, index }))
            .filter(({ post }) => post && typeof post === "object")
            .filter(({ post }) => canViewerSeePost(post))
            .filter(({ post }) => {
                if (
                    selectedFilter === "text"
                    && isMediaPost(post)
                ) {
                    return false;
                }
                if (
                    selectedFilter === "media"
                    && !isMediaPost(post)
                ) {
                    return false;
                }

                const searchableText = getPostSearchText(post);
                return searchTerms.every((term) => searchableText.includes(term));
            })
            .sort((first, second) => {
                if (selectedSort === "popular") {
                    const popularityDifference =
                        getPostPopularity(second.post)
                        - getPostPopularity(first.post);
                    if (popularityDifference) {
                        return popularityDifference;
                    }
                }

                const firstTimestamp = getPostTimestamp(first.post);
                const secondTimestamp = getPostTimestamp(second.post);
                if (firstTimestamp === null || secondTimestamp === null) {
                    if (firstTimestamp === null && secondTimestamp !== null) {
                        return 1;
                    }
                    if (secondTimestamp === null && firstTimestamp !== null) {
                        return -1;
                    }
                    return first.index - second.index;
                }

                const timestampDifference = selectedSort === "oldest"
                    ? firstTimestamp - secondTimestamp
                    : secondTimestamp - firstTimestamp;
                return timestampDifference || first.index - second.index;
            })
            .map(({ post }) => post);
    }

    function getReactionDetails(type) {
        return POST_REACTIONS.find((reaction) => reaction.type === type)
            || POST_REACTIONS[0];
    }

    function setPostReaction(postId, reactionType, button) {
        const fromSavedFeed = savedFeed.contains(button);
        const result = postStore.toggleReaction(
            postId,
            currentUserId,
            reactionType,
            authorName
        );
        if (!result.success) {
            showPostStatus(
                result.reason === "unauthenticated"
                    ? "Sign in to react to posts."
                    : "This reaction could not be saved.",
                true
            );
            return;
        }

        renderAllFeeds();
        const currentFeed = fromSavedFeed ? savedFeed : feed;
        const updatedCard = Array.from(
            currentFeed.querySelectorAll(".post-card")
        ).find((card) => card.dataset.postId === postId);
        const reactionButton = updatedCard
            ? updatedCard.querySelector(
                '[data-post-action="toggle-reaction"]'
            )
            : null;
        if (reactionButton) {
            reactionButton.focus();
        }

        const persistenceWarning = result.persisted
            ? ""
            : postStore.getPersistenceWarning();
        const message = result.reaction
            ? `Your ${getReactionDetails(result.reaction).label} reaction was added.`
            : "Your reaction was removed.";
        showPostStatus(
            persistenceWarning || message,
            Boolean(persistenceWarning)
        );
    }

    function closeReactionPickers() {
        feedColumn.querySelectorAll(".reaction-picker:not([hidden])")
            .forEach((picker) => {
                picker.hidden = true;
                const control = picker.closest(".post-reaction-control");
                const toggle = control
                    ? control.querySelector(
                        '[data-post-action="reaction-picker"]'
                    )
                    : null;
                if (toggle) {
                    toggle.setAttribute("aria-expanded", "false");
                }
            });
    }

    function toggleReactionPicker(postCard, button) {
        const picker = postCard.querySelector(".reaction-picker");
        if (!picker) {
            return;
        }

        const opening = picker.hidden;
        closeReactionPickers();
        if (!opening) {
            return;
        }

        picker.hidden = false;
        button.setAttribute("aria-expanded", "true");
        const selectedReaction = picker.querySelector(
            '[data-post-action="set-reaction"][aria-pressed="true"]'
        );
        const firstReaction = picker.querySelector(
            '[data-post-action="set-reaction"]'
        );
        (selectedReaction || firstReaction).focus();
    }

    function togglePostBookmark(postId, button) {
        const fromSavedFeed = savedFeed.contains(button);
        const result = postStore.toggleBookmark(postId, currentUserId);
        if (!result.success) {
            showPostStatus(
                result.reason === "unauthenticated"
                    ? "Sign in to save posts."
                    : "This post could not be saved.",
                true
            );
            return;
        }

        renderAllFeeds();
        const currentFeed = fromSavedFeed ? savedFeed : feed;
        const updatedCard = Array.from(
            currentFeed.querySelectorAll(".post-card")
        ).find((card) => card.dataset.postId === postId);
        const updatedButton = updatedCard
            ? updatedCard.querySelector('[data-post-action="bookmark"]')
            : null;
        if (updatedButton) {
            updatedButton.focus();
        } else if (fromSavedFeed) {
            savedPostsHeading.focus();
        }

        const persistenceWarning = result.persisted
            ? ""
            : postStore.getPersistenceWarning();
        const message = result.saved
            ? "Post saved to Saved posts."
            : "Post removed from Saved posts.";
        showPostStatus(
            persistenceWarning || message,
            Boolean(persistenceWarning)
        );
    }

    function sharePost(postId) {
        const result = postStore.sharePost(
            postId,
            currentUserId,
            authorName
        );
        if (!result.success) {
            const message = result.reason === "duplicate"
                ? "You have already shared this post."
                : result.reason === "unauthenticated"
                    ? "Sign in to share posts."
                    : "This original post is no longer available to share.";
            showPostStatus(message, true);
            return;
        }

        renderAllFeeds();
        const sharedCard = Array.from(feed.querySelectorAll(".post-card"))
            .find((card) => card.dataset.postId === result.post.id);
        const sharedButton = sharedCard
            ? sharedCard.querySelector('[data-post-action="share"]')
            : null;
        if (sharedButton) {
            sharedButton.focus();
        }

        const persistenceWarning = result.persisted
            ? ""
            : postStore.getPersistenceWarning();
        showPostStatus(
            persistenceWarning || "Post shared to your feed.",
            Boolean(persistenceWarning)
        );
    }

    try {
        const demoSession = JSON.parse(
            sessionStorage.getItem("rajabsphere.demo.session") || "null"
        );
        if (demoSession && typeof demoSession.email === "string") {
            currentUserId = demoSession.email;
            try {
                const profile = window.RajabSphereProfileStore.getProfile(
                    currentUserId
                );
                currentUserPhoto = profile.profilePhoto;
            } catch (error) {
                showPostStatus(
                    "Your profile photo could not be loaded for the feed.",
                    true
                );
            }
        }
    } catch (error) {
        showPostStatus(
            "The demo session could not be read. Please sign in again.",
            true
        );
    }

    function formatFileSize(bytes) {
        if (bytes < 1024) {
            return `${bytes} B`;
        }

        const units = ["KB", "MB", "GB"];
        let size = bytes;
        let unitIndex = -1;

        while (size >= 1024 && unitIndex < units.length - 1) {
            size /= 1024;
            unitIndex += 1;
        }

        return `${size.toFixed(size < 10 ? 1 : 0)} ${units[unitIndex]}`;
    }

    mediaDropHint.textContent =
        `Attach JPG, JPEG, PNG, WebP, MP4, or WebM files (up to ${
            formatFileSize(MEDIA_UPLOAD_CONFIG.maxFileSizeBytes)
        } each), or drop them here. Files are previewed locally only.`;

    function getMediaType(file) {
        const extension = file.name.split(".").pop().toLowerCase();
        const mediaType = SUPPORTED_MEDIA_TYPES[extension];

        if (!mediaType) {
            return {
                error: "Use JPG, JPEG, PNG, WebP, MP4, or WebM files."
            };
        }

        if (file.type && file.type.toLowerCase() !== mediaType.mimeType) {
            return {
                error: "The file type does not match its extension."
            };
        }

        return { mediaType };
    }

    function validateMediaFile(file) {
        const typeResult = getMediaType(file);

        if (typeResult.error) {
            return typeResult;
        }

        if (file.size === 0) {
            return { error: "The file is empty." };
        }

        if (file.size > MEDIA_UPLOAD_CONFIG.maxFileSizeBytes) {
            return {
                error: `The file exceeds the ${formatFileSize(
                    MEDIA_UPLOAD_CONFIG.maxFileSizeBytes
                )} per-file limit.`
            };
        }

        return typeResult;
    }

    function revokeObjectUrl(url) {
        if (activeObjectUrls.delete(url)) {
            URL.revokeObjectURL(url);
        }
    }

    function isFileDrag(event) {
        return Boolean(
            event.dataTransfer
            && Array.from(event.dataTransfer.types).includes("Files")
        );
    }

    function renderMediaPreviews() {
        const previewElements = document.createDocumentFragment();

        selectedMedia.forEach((item) => {
            previewElements.append(createMediaPreviewElement(
                {
                    id: item.id,
                    kind: item.kind,
                    src: item.objectUrl,
                    name: item.file.name,
                    sizeBytes: item.file.size
                },
                "data-remove-media",
                "Preview"
            ));
        });

        mediaPreviews.replaceChildren(previewElements);
    }

    function createMediaPreviewElement(item, removeAttribute, previewLabel) {
        const preview = document.createElement("article");
        preview.className = "media-preview";
        preview.dataset.mediaId = item.id;

        const visual = document.createElement("figure");
        visual.className = "media-preview__visual";

        if (!item.src || item.available === false) {
            const unavailable = document.createElement("p");
            unavailable.className = "media-preview__unavailable";
            unavailable.textContent =
                "Preview unavailable after reload. Remove it or attach the file again.";
            visual.append(unavailable);
        } else if (item.kind === "video" || item.type === "video") {
            const video = document.createElement("video");
            video.src = item.src;
            video.controls = true;
            video.preload = "metadata";
            video.playsInline = true;
            video.setAttribute(
                "aria-label",
                `${previewLabel} of ${item.name || "video attachment"}`
            );
            visual.append(video);
        } else {
            const image = document.createElement("img");
            image.src = item.src;
            image.alt = `${previewLabel} of ${item.name || "photo attachment"}`;
            visual.append(image);
        }

        const details = document.createElement("div");
        details.className = "media-preview__details";

        const name = document.createElement("span");
        name.className = "media-preview__name";
        name.textContent = item.name || "Photo attachment";

        const size = document.createElement("span");
        size.className = "media-preview__size";
        size.textContent = formatFileSize(item.sizeBytes || 0);
        details.append(name, size);

        const removeButton = document.createElement("button");
        removeButton.className = "media-preview__remove";
        removeButton.type = "button";
        removeButton.setAttribute(removeAttribute, item.id);
        removeButton.setAttribute("aria-label", `Remove ${name.textContent}`);
        removeButton.textContent = "Remove";

        preview.append(visual, details, removeButton);
        return preview;
    }

    function renderEditMediaPreviews() {
        if (!editDraft) {
            return;
        }

        const editForm = Array.from(feed.querySelectorAll("[data-edit-form]"))
            .find((form) => form.dataset.postId === editDraft.postId);
        const previews = editForm
            ? editForm.querySelector(".post-edit-media")
            : null;
        if (!previews) {
            return;
        }

        const previewElements = document.createDocumentFragment();
        editDraft.media.forEach((item) => {
            previewElements.append(createMediaPreviewElement(
                item,
                "data-remove-edit-media",
                "Attachment"
            ));
        });
        previews.replaceChildren(previewElements);
    }

    function clearEditDraft() {
        if (editDraft) {
            editDraft.newUrls.forEach(revokeObjectUrl);
        }
        editDraft = null;
        editingPostId = null;
        activeMediaTarget = "composer";
    }

    function createEditForm(post) {
        const form = document.createElement("form");
        form.className = "post-edit-form";
        form.dataset.editForm = "";
        form.dataset.postId = post.id;

        const label = document.createElement("label");
        label.className = "post-edit-label";
        label.textContent = "Edit post text";

        const textInput = document.createElement("textarea");
        textInput.className = "post-edit-text";
        textInput.rows = 4;
        textInput.value = post.text;
        label.append(textInput);

        const audienceControl = document.createElement("div");
        audienceControl.className =
            "post-audience-control post-edit-audience-control";
        const audienceLabel = document.createElement("label");
        audienceLabel.htmlFor = "post-edit-audience";
        audienceLabel.textContent = "Audience";
        const audienceSelect = document.createElement("select");
        audienceSelect.id = "post-edit-audience";
        audienceSelect.className = "post-audience-select";
        audienceSelect.dataset.editAudience = "";
        audienceSelect.setAttribute(
            "aria-describedby",
            "post-edit-audience-help"
        );
        POST_AUDIENCES.forEach((audience) => {
            const option = document.createElement("option");
            option.value = audience.value;
            option.textContent = audience.label;
            audienceSelect.append(option);
        });
        audienceSelect.value = POST_AUDIENCES.some(
            (audience) => audience.value === post.audience
        )
            ? post.audience
            : "public";
        const audienceHelp = document.createElement("small");
        audienceHelp.id = "post-edit-audience-help";
        audienceHelp.textContent =
            "Friends posts are author-only in this demo.";
        audienceControl.append(audienceLabel, audienceSelect, audienceHelp);

        const mediaHeading = document.createElement("p");
        mediaHeading.className = "post-edit-media-heading";
        mediaHeading.textContent = "Attachments";

        const mediaList = document.createElement("div");
        mediaList.className = "post-edit-media";
        mediaList.setAttribute("role", "group");
        mediaList.setAttribute("aria-label", "Edit post attachments");

        const mediaActions = document.createElement("div");
        mediaActions.className = "post-edit-media-actions";
        const addMediaButton = document.createElement("button");
        addMediaButton.className = "composer-tool";
        addMediaButton.type = "button";
        addMediaButton.dataset.postAction = "add-edit-media";
        addMediaButton.textContent = "Add photos or videos";
        mediaActions.append(addMediaButton);

        const footer = document.createElement("div");
        footer.className = "post-edit-footer";
        const saveButton = document.createElement("button");
        saveButton.className = "composer-submit";
        saveButton.type = "submit";
        saveButton.textContent = "Save changes";

        const cancelButton = document.createElement("button");
        cancelButton.className = "post-edit-cancel";
        cancelButton.type = "button";
        cancelButton.dataset.postAction = "cancel-edit";
        cancelButton.textContent = "Cancel";

        footer.append(saveButton, cancelButton);
        form.append(
            label,
            audienceControl,
            mediaHeading,
            mediaList,
            mediaActions,
            footer
        );
        return form;
    }

    function openPostEditor(postId) {
        const post = postStore.getPostById(postId);
        if (!post || !currentUserId || post.ownerId !== currentUserId) {
            showPostStatus("You can only edit your own posts.", true);
            return;
        }

        if (editingPostId) {
            clearEditDraft();
            renderAllFeeds();
        }

        editingPostId = post.id;
        editDraft = {
            postId: post.id,
            text: post.text,
            originalMedia: post.media.map((item) => ({ ...item })),
            media: post.media.map((item) => ({ ...item })),
            newUrls: new Set()
        };

        const card = Array.from(feed.querySelectorAll(".post-card"))
            .find((postCard) => postCard.dataset.postId === post.id);
        if (!card) {
            clearEditDraft();
            showPostStatus("This post could not be opened for editing.", true);
            return;
        }

        card.classList.add("is-editing");
        card.querySelector(".post-copy").hidden = true;
        card.querySelectorAll(".post-media, .post-summary, .post-actions")
            .forEach((element) => {
                element.hidden = true;
            });
        const options = card.querySelector(".post-options");
        if (options) {
            options.open = false;
        }

        const editForm = createEditForm(post);
        const firstMedia = card.querySelector(".post-media");
        card.insertBefore(
            editForm,
            firstMedia || card.querySelector(".post-summary")
        );
        renderEditMediaPreviews();
        editForm.querySelector(".post-edit-text").focus();
    }

    function cancelPostEdit() {
        if (!editingPostId) {
            return;
        }

        clearEditDraft();
        renderAllFeeds();
        showPostStatus("Editing cancelled.", false);
    }

    function savePostEdit(form) {
        if (!editDraft || form.dataset.postId !== editDraft.postId) {
            showPostStatus("The post could not be updated.", true);
            return;
        }

        const text = form.querySelector(".post-edit-text").value.trim();
        if (!text && !editDraft.media.length) {
            const status = document.createElement("p");
            status.className = "post-edit-error";
            status.setAttribute("role", "alert");
            status.textContent = "Add text or keep at least one attachment.";
            const existingStatus = form.querySelector(".post-edit-error");
            if (existingStatus) {
                existingStatus.replaceWith(status);
            } else {
                form.append(status);
            }
            form.querySelector(".post-edit-text").focus();
            return;
        }

        const originalMedia = editDraft.originalMedia;
        const result = postStore.updatePost(
            editDraft.postId,
            currentUserId,
            {
                text,
                media: editDraft.media,
                audience: form.querySelector("[data-edit-audience]").value
            }
        );

        if (!result.success) {
            showPostStatus(
                result.reason === "forbidden"
                    ? "You can only edit your own posts."
                    : "This post could not be updated.",
                true
            );
            return;
        }

        const retainedUrls = new Set(
            editDraft.media.map((item) => item.src)
        );
        originalMedia.forEach((item) => {
            if (!retainedUrls.has(item.src)) {
                revokeObjectUrl(item.src);
            }
        });

        editDraft.newUrls.clear();
        clearEditDraft();
        renderAllFeeds();
        const persistenceWarning = postStore.getPersistenceWarning();
        showPostStatus(
            persistenceWarning || "Your post was updated.",
            Boolean(persistenceWarning)
        );
    }

    function deletePost(postId) {
        const post = postStore.getPostById(postId);
        if (!post || !currentUserId || post.ownerId !== currentUserId) {
            showPostStatus("You can only delete your own posts.", true);
            return;
        }

        if (!window.confirm("Delete this post? This cannot be undone.")) {
            showPostStatus("Post deletion cancelled.", false);
            return;
        }

        const result = postStore.deletePost(postId, currentUserId);
        if (!result.success) {
            showPostStatus(
                result.reason === "forbidden"
                    ? "You can only delete your own posts."
                    : "This post could not be deleted.",
                true
            );
            return;
        }

        result.post.media.forEach((item) => revokeObjectUrl(item.src));
        if (editingPostId === postId) {
            clearEditDraft();
        }
        renderAllFeeds();
        const persistenceWarning = postStore.getPersistenceWarning();
        showPostStatus(
            persistenceWarning || "Your post was deleted.",
            Boolean(persistenceWarning)
        );
    }

    function addMediaFiles(files) {
        const errors = [];
        let addedCount = 0;

        Array.from(files).forEach((file) => {
            const validation = validateMediaFile(file);
            if (validation.error) {
                errors.push(`${file.name}: ${validation.error}`);
                return;
            }

            try {
                const objectUrl = URL.createObjectURL(file);
                mediaSequence += 1;
                activeObjectUrls.add(objectUrl);
                const item = {
                    id: `media-${Date.now()}-${mediaSequence}`,
                    file,
                    kind: validation.mediaType.kind,
                    mimeType: validation.mediaType.mimeType,
                    objectUrl
                };
                if (activeMediaTarget === "edit" && editDraft) {
                    editDraft.media.push({
                        id: item.id,
                        type: item.kind,
                        src: item.objectUrl,
                        alt: item.kind === "image"
                            ? `Photo attachment: ${file.name}`
                            : "",
                        name: file.name,
                        sizeBytes: file.size,
                        mimeType: item.mimeType
                    });
                    editDraft.newUrls.add(objectUrl);
                } else {
                    selectedMedia.push(item);
                }
                addedCount += 1;
            } catch (error) {
                errors.push(`${file.name}: A preview could not be created.`);
            }
        });

        if (activeMediaTarget === "edit" && editDraft) {
            renderEditMediaPreviews();
        } else {
            renderMediaPreviews();
        }

        if (errors.length) {
            showPostStatus(errors.join(" "), true);
        } else if (addedCount) {
            showPostStatus(
                `${addedCount} file${addedCount === 1 ? "" : "s"} added.`,
                false
            );
        }
    }

    function formatPostTime(timestamp) {
        const seconds = Math.max(
            0,
            Math.floor((Date.now() - Date.parse(timestamp)) / 1000)
        );
        const relativeTime = new Intl.RelativeTimeFormat(undefined, {
            numeric: "auto"
        });

        if (seconds < 60) {
            return "Just now";
        }

        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) {
            return relativeTime.format(-minutes, "minute");
        }

        const hours = Math.floor(minutes / 60);
        if (hours < 24) {
            return relativeTime.format(-hours, "hour");
        }

        const days = Math.floor(hours / 24);
        if (days < 7) {
            return relativeTime.format(-days, "day");
        }

        const weeks = Math.floor(days / 7);
        if (weeks < 5) {
            return relativeTime.format(-weeks, "week");
        }

        const months = Math.floor(days / 30);
        if (months < 12) {
            return relativeTime.format(-months, "month");
        }

        return relativeTime.format(-Math.floor(days / 365), "year");
    }

    function createCommentForm(post, comment) {
        const isEditing = Boolean(comment);
        const form = document.createElement("form");
        form.className = isEditing ? "comment-edit-form" : "comment-form";
        form.noValidate = true;
        form.dataset[isEditing ? "commentEditForm" : "commentForm"] = "";
        form.dataset.postId = post.id;
        if (comment) {
            form.dataset.commentId = comment.id;
        }

        const label = document.createElement("label");
        label.className = "visually-hidden";
        label.textContent = isEditing ? "Edit comment" : "Write a comment";

        const textarea = document.createElement("textarea");
        textarea.rows = 2;
        textarea.value = comment ? comment.text : "";
        label.append(textarea);

        const feedback = document.createElement("p");
        feedback.className = "comment-feedback";
        feedback.setAttribute("role", "status");
        feedback.setAttribute("aria-live", "polite");

        const controls = document.createElement("div");
        controls.className = "comment-form__controls";

        const submitButton = document.createElement("button");
        submitButton.type = "submit";
        submitButton.textContent = isEditing ? "Save" : "Post comment";
        controls.append(submitButton);

        if (isEditing) {
            const cancelButton = document.createElement("button");
            cancelButton.type = "button";
            cancelButton.dataset.commentAction = "cancel-edit";
            cancelButton.textContent = "Cancel";
            controls.append(cancelButton);
        }

        form.append(label, feedback, controls);
        return form;
    }

    function createCommentElement(post, comment) {
        const item = document.createElement("li");
        item.className = "post-comment";
        item.dataset.commentId = comment.id;

        const header = document.createElement("div");
        header.className = "post-comment__header";

        const author = document.createElement("strong");
        author.className = "post-comment__author";
        author.textContent = comment.authorName;

        const timestamp = document.createElement("time");
        timestamp.className = "post-comment__time";
        timestamp.dateTime = comment.createdAt;
        timestamp.textContent = formatPostTime(comment.createdAt);
        timestamp.title = new Intl.DateTimeFormat(undefined, {
            dateStyle: "medium",
            timeStyle: "short"
        }).format(new Date(comment.createdAt));
        header.append(author, timestamp);

        if (comment.editedAt) {
            const edited = document.createElement("span");
            edited.className = "post-comment__edited";
            edited.textContent = "Edited";
            edited.title = `Edited ${new Intl.DateTimeFormat(undefined, {
                dateStyle: "medium",
                timeStyle: "short"
            }).format(new Date(comment.editedAt))}`;
            header.append(edited);
        }

        const text = document.createElement("p");
        text.className = "post-comment__text";
        text.textContent = comment.text;
        item.append(header, text);

        if (currentUserId && comment.userId === currentUserId) {
            const actions = document.createElement("div");
            actions.className = "post-comment__actions";

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.dataset.commentAction = "edit";
            editButton.textContent = "Edit";

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.dataset.commentAction = "delete";
            deleteButton.textContent = "Delete";
            deleteButton.setAttribute(
                "aria-label",
                `Delete comment by ${comment.authorName}`
            );

            actions.append(editButton, deleteButton);
            item.append(actions);
        }

        return item;
    }

    function renderCommentList(post, section) {
        const list = section.querySelector(".post-comment-list");
        const emptyMessage = section.querySelector(".post-comments__empty");
        const comments = post.engagement.comments.items;

        list.replaceChildren(
            ...comments.map((comment) => createCommentElement(post, comment))
        );
        emptyMessage.hidden = comments.length > 0;
        if (!comments.length) {
            emptyMessage.textContent =
                post.engagement.comments.baseCount > 0
                    ? "The sample comment count is available, but its comment text is not included in this demo."
                    : "No comments yet. Be the first to comment.";
        }
    }

    function createPostComments(post) {
        const section = document.createElement("section");
        section.className = "post-comments";
        section.id = `post-comments-${++commentPanelSequence}`;
        section.setAttribute(
            "aria-label",
            `Comments on ${post.author.name}'s post`
        );
        section.hidden = post.engagement.comments.items.length === 0;

        const heading = document.createElement("h3");
        heading.className = "post-comments__heading";
        heading.textContent = "Comments";

        const emptyMessage = document.createElement("p");
        emptyMessage.className = "post-comments__empty";

        const list = document.createElement("ol");
        list.className = "post-comment-list";
        list.setAttribute("aria-label", "Comments");

        section.append(
            heading,
            emptyMessage,
            list,
            createCommentForm(post, null)
        );
        renderCommentList(post, section);
        return section;
    }

    function updateCommentCount(postCard, post) {
        const summary = postCard.querySelector(
            ".post-summary [data-comment-count]"
        );
        if (!summary) {
            return;
        }

        const count = post.engagement.comments.count;
        summary.textContent =
            `${count} ${count === 1 ? "comment" : "comments"}`;
    }

    function setCommentFeedback(form, message, isError) {
        const feedback = form.querySelector(".comment-feedback");
        const textarea = form.querySelector("textarea");
        feedback.textContent = message;
        feedback.classList.toggle("is-error", isError);
        if (isError) {
            textarea.setAttribute("aria-invalid", "true");
        } else {
            textarea.removeAttribute("aria-invalid");
        }
    }

    function toggleCommentPanel(postCard, button) {
        const section = postCard.querySelector(".post-comments");
        if (!section) {
            return;
        }

        section.hidden = !section.hidden;
        button.setAttribute("aria-expanded", String(!section.hidden));
        if (!section.hidden) {
            section.querySelector("textarea").focus();
        }
    }

    function commentErrorMessage(reason) {
        if (reason === "duplicate") {
            return "You have already posted that comment on this post.";
        }
        if (reason === "unauthenticated") {
            return "Sign in to add or edit comments.";
        }
        if (reason === "invalid") {
            return "Enter a comment before submitting.";
        }
        if (reason === "forbidden") {
            return "You can only edit or delete your own comments.";
        }
        return "This comment could not be saved.";
    }

    function submitComment(form) {
        const postCard = form.closest(".post-card");
        const textarea = form.querySelector("textarea");
        const result = postStore.addComment(
            postCard.dataset.postId,
            currentUserId,
            authorName,
            textarea.value
        );

        if (!result.success) {
            setCommentFeedback(
                form,
                commentErrorMessage(result.reason),
                true
            );
            textarea.focus();
            return;
        }

        textarea.value = "";
        const persistenceWarning = result.persisted
            ? ""
            : postStore.getPersistenceWarning();
        setCommentFeedback(
            form,
            persistenceWarning || "Comment added.",
            Boolean(persistenceWarning)
        );

        const section = postCard.querySelector(".post-comments");
        section.hidden = false;
        const commentButton = postCard.querySelector(
            '[data-post-action="comments"]'
        );
        commentButton.setAttribute("aria-expanded", "true");
        renderCommentList(result.post, section);
        updateCommentCount(postCard, result.post);
        renderSavedPosts();
        renderNotifications();
        textarea.focus();
    }

    function submitCommentEdit(form) {
        const postCard = form.closest(".post-card");
        const textarea = form.querySelector("textarea");
        const result = postStore.updateComment(
            postCard.dataset.postId,
            form.dataset.commentId,
            currentUserId,
            textarea.value
        );

        if (!result.success) {
            setCommentFeedback(
                form,
                commentErrorMessage(result.reason),
                true
            );
            textarea.focus();
            return;
        }

        const section = postCard.querySelector(".post-comments");
        renderCommentList(result.post, section);
        updateCommentCount(postCard, result.post);
        renderSavedPosts();
        const addForm = section.querySelector("[data-comment-form]");
        const persistenceWarning = result.persisted
            ? ""
            : postStore.getPersistenceWarning();
        setCommentFeedback(
            addForm,
            persistenceWarning || "Comment updated.",
            Boolean(persistenceWarning)
        );

        const updatedItem = Array.from(
            section.querySelectorAll(".post-comment")
        ).find((item) => item.dataset.commentId === result.comment.id);
        const editButton = updatedItem
            ? updatedItem.querySelector('[data-comment-action="edit"]')
            : null;
        if (editButton) {
            editButton.focus();
        }
    }

    function openCommentEditor(postCard, commentItem) {
        const post = postStore.getPostById(postCard.dataset.postId);
        const comment = post && post.engagement.comments.items.find(
            (item) => item.id === commentItem.dataset.commentId
        );
        if (!post || !comment || comment.userId !== currentUserId) {
            return;
        }

        const form = createCommentForm(post, comment);
        commentItem.querySelector(".post-comment__header").hidden = true;
        commentItem.querySelector(".post-comment__text").hidden = true;
        commentItem.querySelector(".post-comment__actions").hidden = true;
        commentItem.append(form);
        form.querySelector("textarea").focus();
    }

    function cancelCommentEdit(form) {
        const commentItem = form.closest(".post-comment");
        if (!commentItem) {
            return;
        }

        form.remove();
        commentItem.querySelector(".post-comment__header").hidden = false;
        commentItem.querySelector(".post-comment__text").hidden = false;
        const actions = commentItem.querySelector(".post-comment__actions");
        actions.hidden = false;
        actions.querySelector('[data-comment-action="edit"]').focus();
    }

    function deleteComment(postCard, commentItem) {
        const result = postStore.deleteComment(
            postCard.dataset.postId,
            commentItem.dataset.commentId,
            currentUserId
        );
        const section = postCard.querySelector(".post-comments");
        const addForm = section.querySelector("[data-comment-form]");

        if (!result.success) {
            setCommentFeedback(
                addForm,
                commentErrorMessage(result.reason),
                true
            );
            return;
        }

        renderCommentList(result.post, section);
        updateCommentCount(postCard, result.post);
        renderSavedPosts();
        renderNotifications();
        const persistenceWarning = result.persisted
            ? ""
            : postStore.getPersistenceWarning();
        setCommentFeedback(
            addForm,
            persistenceWarning || "Comment deleted.",
            Boolean(persistenceWarning)
        );
    }

    function createAvatar(author) {
        const avatar = document.createElement("span");
        avatar.className = "avatar";
        avatar.setAttribute("aria-hidden", "true");

        if (author.avatarUrl) {
            avatar.classList.add("avatar--photo");
            const image = document.createElement("img");
            image.src = author.avatarUrl;
            image.alt = "";
            image.loading = "lazy";
            avatar.append(image);
        } else {
            avatar.textContent = author.initials;
        }

        return avatar;
    }

    function createPostMediaFigure(media) {
        const figure = document.createElement("figure");
        figure.className = "post-media";

        if (!media.available || !media.src) {
            const unavailable = document.createElement("p");
            unavailable.className = "post-media-unavailable";
            unavailable.textContent =
                `Preview unavailable after reload. ${
                    media.name || "This attachment"
                } was not saved.`;
            figure.append(unavailable);
        } else if (media.type === "video") {
            const video = document.createElement("video");
            video.src = media.src;
            video.controls = true;
            video.preload = "metadata";
            video.playsInline = true;
            video.setAttribute(
                "aria-label",
                `Video attachment${media.name ? `: ${media.name}` : ""}`
            );
            figure.append(video);
        } else {
            const image = document.createElement("img");
            image.src = media.src;
            image.alt = media.alt || "Photo attachment";
            image.loading = "lazy";
            figure.append(image);
        }

        if (media.name) {
            const caption = document.createElement("figcaption");
            caption.textContent =
                `${media.name} · ${formatFileSize(media.sizeBytes)}`;
            figure.append(caption);
        }

        return figure;
    }

    function createSharedPostPreview(sharedPostId) {
        const preview = document.createElement("article");
        preview.className = "shared-post";
        const originalPost = postStore.getOriginalPost(sharedPostId);

        if (!originalPost) {
            const unavailable = document.createElement("p");
            unavailable.className = "shared-post__unavailable";
            unavailable.textContent =
                "This original post is no longer available.";
            preview.append(unavailable);
            return preview;
        }

        const header = document.createElement("header");
        header.className = "shared-post__header";
        header.append(createAvatar(getPostAuthor(originalPost)));

        const authorName = document.createElement("h3");
        authorName.textContent = getPostAuthorName(originalPost);
        header.append(authorName);

        const copy = document.createElement("p");
        copy.className = "shared-post__copy";
        copy.textContent = originalPost.text;
        preview.append(header);
        if (originalPost.text) {
            preview.append(copy);
        }

        originalPost.media.forEach((media) => {
            preview.append(createPostMediaFigure(media));
        });

        return preview;
    }

    function createBookmarkIcon(saved) {
        const namespace = "http://www.w3.org/2000/svg";
        const icon = document.createElementNS(namespace, "svg");
        icon.setAttribute("viewBox", "0 0 24 24");
        icon.setAttribute("aria-hidden", "true");
        icon.setAttribute("focusable", "false");

        const path = document.createElementNS(namespace, "path");
        path.setAttribute(
            "d",
            "M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-4-6 4V4.75Z"
        );
        path.setAttribute("fill", saved ? "currentColor" : "none");
        path.setAttribute("stroke", "currentColor");
        path.setAttribute("stroke-width", "1.8");
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("stroke-linejoin", "round");
        icon.append(path);

        return icon;
    }

    function createReactionControl(post) {
        const selectedReaction = currentUserId
            ? postStore.getUserReaction(post.id, currentUserId)
            : null;
        const selectedDetails = getReactionDetails(selectedReaction || "like");
        const control = document.createElement("div");
        control.className = "post-reaction-control";

        const button = document.createElement("button");
        button.type = "button";
        button.dataset.postAction = "toggle-reaction";
        button.dataset.reactionType = selectedDetails.type;
        button.setAttribute(
            "aria-label",
            selectedReaction
                ? `${selectedDetails.label} reaction selected. Activate to remove.`
                : `Like post by ${post.author.name}`
        );
        button.setAttribute("aria-pressed", String(Boolean(selectedReaction)));
        button.classList.toggle(
            "is-reacted",
            Boolean(selectedReaction)
        );
        button.classList.toggle("is-liked", selectedReaction === "like");

        const icon = document.createElement("span");
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = selectedDetails.emoji;
        const label = document.createElement("span");
        label.textContent = selectedDetails.label;
        button.append(icon, label);

        const pickerToggle = document.createElement("button");
        pickerToggle.type = "button";
        pickerToggle.className = "post-reaction-control__toggle";
        pickerToggle.dataset.postAction = "reaction-picker";
        pickerToggle.setAttribute("aria-expanded", "false");
        pickerToggle.setAttribute(
            "aria-label",
            `Choose a reaction for post by ${post.author.name}`
        );
        pickerToggle.textContent = "▾";

        const picker = document.createElement("div");
        picker.className = "reaction-picker";
        picker.hidden = true;
        picker.setAttribute("role", "group");
        picker.setAttribute("aria-label", "Choose a reaction");
        POST_REACTIONS.forEach((reaction) => {
            const option = document.createElement("button");
            option.type = "button";
            option.dataset.postAction = "set-reaction";
            option.dataset.reactionType = reaction.type;
            option.setAttribute("aria-label", reaction.label);
            option.setAttribute(
                "aria-pressed",
                String(selectedReaction === reaction.type)
            );
            option.title = reaction.label;

            const reactionIcon = document.createElement("span");
            reactionIcon.setAttribute("aria-hidden", "true");
            reactionIcon.textContent = reaction.emoji;
            option.append(reactionIcon);
            picker.append(option);
        });

        control.append(button, pickerToggle, picker);
        return control;
    }

    function createPostElement(post, options) {
        const savedView = Boolean(options && options.savedView);
        const article = document.createElement("article");
        article.className = "sidebar-card post-card";
        article.dataset.postId = post.id;
        article.id = savedView ? `saved-post-${post.id}` : `post-${post.id}`;

        const header = document.createElement("header");
        header.className = "post-header";

        const author = document.createElement("div");
        author.className = "post-author";

        const authorHeading = document.createElement("h2");
        authorHeading.textContent = getPostAuthorName(post);

        const metadata = document.createElement("p");
        const time = document.createElement("time");
        time.dateTime = post.createdAt;
        time.textContent = formatPostTime(post.createdAt);
        time.title = new Intl.DateTimeFormat(undefined, {
            dateStyle: "medium",
            timeStyle: "short"
        }).format(new Date(post.createdAt));

        if (post.editedAt) {
            const edited = document.createElement("span");
            edited.className = "post-edited-label";
            edited.textContent = " · edited";
            edited.title = `Edited ${new Intl.DateTimeFormat(undefined, {
                dateStyle: "medium",
                timeStyle: "short"
            }).format(new Date(post.editedAt))}`;
            metadata.append(edited);
        }

        const audienceDetails = POST_AUDIENCES.find(
            (option) => option.value === post.audience
        ) || POST_AUDIENCES[0];
        const audience = document.createElement("span");
        audience.className = "post-audience";
        audience.setAttribute(
            "aria-label",
            `Audience: ${audienceDetails.label}`
        );
        audience.title = `Audience: ${audienceDetails.label}`;
        audience.textContent = audienceDetails.label;

        metadata.insertBefore(time, metadata.firstChild);
        if (post.sharedPostId) {
            const shareActivity = document.createElement("span");
            shareActivity.className = "post-share-activity";
            shareActivity.textContent = "shared a post";
            metadata.append(document.createTextNode(" · "), shareActivity);
        }
        metadata.append(document.createTextNode(" · "), audience);
        author.append(authorHeading, metadata);

        header.append(createAvatar(getPostAuthor(post)), author);

        if (
            !savedView
            && currentUserId
            && post.ownerId === currentUserId
        ) {
            const options = document.createElement("details");
            options.className = "post-options";

            const summaryButton = document.createElement("summary");
            summaryButton.className = "more-button";
            summaryButton.setAttribute("aria-label", "More post options");
            summaryButton.textContent = "···";

            const menu = document.createElement("div");
            menu.className = "post-options__menu";
            const menuActions = post.sharedPostId
                ? [{ label: "Delete", action: "delete" }]
                : [
                    { label: "Edit", action: "edit" },
                    { label: "Delete", action: "delete" }
                ];
            menuActions.forEach((item) => {
                const button = document.createElement("button");
                button.type = "button";
                button.dataset.postAction = item.action;
                button.textContent = item.label;
                menu.append(button);
            });

            options.append(summaryButton, menu);
            header.append(options);
        } else if (!savedView) {
            const moreButton = document.createElement("button");
            moreButton.className = "more-button";
            moreButton.type = "button";
            moreButton.setAttribute("aria-label", "More post options");
            moreButton.textContent = "···";
            header.append(moreButton);
        }

        const copy = document.createElement("p");
        copy.className = "post-copy";
        copy.textContent = post.text;
        article.append(header);

        if (post.sharedPostId) {
            article.append(createSharedPostPreview(post.sharedPostId));
        } else {
            article.append(copy);
            post.media.forEach((media) => {
                article.append(createPostMediaFigure(media));
            });
        }

        const summary = document.createElement("div");
        summary.className = "post-summary";

        const reactionSummary = document.createElement("div");
        reactionSummary.className = "post-reaction-summary";
        reactionSummary.dataset.reactionSummary = "";
        reactionSummary.setAttribute("role", "group");
        reactionSummary.setAttribute("aria-label", "Post reaction counts");
        POST_REACTIONS.forEach((reaction) => {
            const reactionData = reaction.type === "like"
                ? post.engagement.likes
                : post.engagement.reactions[reaction.type];
            if (!reactionData || reactionData.count < 1) {
                return;
            }

            const count = document.createElement("span");
            count.className = "post-reaction-count";
            count.setAttribute(
                "aria-label",
                `${reactionData.count} ${reaction.label} ${
                    reactionData.count === 1 ? "reaction" : "reactions"
                }`
            );
            const icon = document.createElement("span");
            icon.setAttribute("aria-hidden", "true");
            icon.textContent = reaction.emoji;
            count.append(
                icon,
                document.createTextNode(` ${reactionData.count}`)
            );
            reactionSummary.append(count);
        });
        if (!reactionSummary.childElementCount) {
            const emptySummary = document.createElement("span");
            emptySummary.className = "post-reaction-count post-reaction-count--empty";
            emptySummary.textContent = "Be the first to react";
            reactionSummary.append(emptySummary);
        }

        const commentSummary = document.createElement("span");
        commentSummary.dataset.commentCount = "";
        const commentCount = post.engagement.comments.count;
        commentSummary.textContent =
            `${commentCount} ${commentCount === 1 ? "comment" : "comments"}`;

        const shareSummary = document.createElement("span");
        shareSummary.dataset.shareCount = "";
        const shareCount = post.engagement.shares.count;
        shareSummary.textContent =
            `${shareCount} ${shareCount === 1 ? "share" : "shares"}`;

        summary.append(reactionSummary, commentSummary, shareSummary);
        article.append(summary);

        const commentsPanel = savedView ? null : createPostComments(post);
        const actions = document.createElement("div");
        actions.className = "post-actions";
        actions.classList.toggle("post-actions--saved", savedView);
        actions.setAttribute("aria-label", "Post actions");

        const currentUserSavedPost = Boolean(
            currentUserId
            && post.engagement.bookmarks.userIds.includes(currentUserId)
        );
        actions.append(createReactionControl(post));
        const postActions = savedView
            ? [{
                label: currentUserSavedPost ? "Unsave" : "Save",
                action: "bookmark",
                pressed: currentUserSavedPost
            }]
            : [
                {
                    symbol: "◯",
                    label: "Comment",
                    action: "comments",
                    expanded: !commentsPanel.hidden,
                    controls: commentsPanel.id
                },
                {
                    symbol: "↗",
                    label: "Share",
                    action: "share"
                },
                {
                    label: currentUserSavedPost ? "Unsave" : "Save",
                    action: "bookmark",
                    pressed: currentUserSavedPost
                }
            ];
        postActions.forEach((action) => {
            const button = document.createElement("button");
            button.type = "button";

            if (action.action === "comments") {
                button.dataset.postAction = action.action;
                button.setAttribute(
                    "aria-label",
                    `Toggle comments for post by ${post.author.name}`
                );
                button.setAttribute("aria-expanded", String(action.expanded));
                button.setAttribute("aria-controls", action.controls);
            } else if (action.action === "share") {
                button.dataset.postAction = action.action;
                const shareTarget = postStore.getOriginalPost(post.id);
                button.setAttribute(
                    "aria-label",
                    `Share post by ${
                        shareTarget
                            ? shareTarget.author.name
                            : post.author.name
                    }`
                );
            } else if (action.action === "bookmark") {
                button.dataset.postAction = action.action;
                button.setAttribute(
                    "aria-label",
                    `${action.pressed ? "Unsave" : "Save"} post by ${post.author.name}`
                );
                button.setAttribute("aria-pressed", String(action.pressed));
                button.classList.toggle("is-bookmarked", action.pressed);
            }

            if (action.action === "bookmark") {
                button.append(createBookmarkIcon(action.pressed));
            } else {
                const icon = document.createElement("span");
                icon.setAttribute("aria-hidden", "true");
                icon.textContent = action.symbol;
                button.append(icon);
            }
            button.append(document.createTextNode(action.label));
            actions.append(button);
        });

        article.append(actions);
        if (commentsPanel) {
            article.append(commentsPanel);
        }
        return article;
    }

    function renderFeed(posts, totalPostCount) {
        feed.setAttribute("aria-busy", "true");
        feed.replaceChildren();

        if (!posts.length) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "sidebar-card post-feed-state";
            emptyMessage.setAttribute("role", "status");
            emptyMessage.textContent = totalPostCount
                ? "No posts match your search and filters. Try adjusting them or select Clear filters."
                : "No posts yet. Be the first to share something.";
            feed.append(emptyMessage);
            feed.setAttribute("aria-busy", "false");
            return;
        }

        const postElements = document.createDocumentFragment();
        posts.forEach((post) => postElements.append(createPostElement(post)));
        feed.append(postElements);
        feed.setAttribute("aria-busy", "false");
    }

    function renderFilteredFeed() {
        const allPosts = postStore.getPosts();
        renderFeed(getVisiblePosts(allPosts), allPosts.length);
    }

    function renderSavedPosts() {
        const savedPosts = postStore.getSavedPosts(currentUserId)
            .filter(canViewerSeePost);
        savedFeed.setAttribute("aria-busy", "true");
        savedFeed.replaceChildren();

        if (!savedPosts.length) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "sidebar-card post-feed-state";
            emptyMessage.setAttribute("role", "status");
            emptyMessage.textContent =
                "No saved posts yet. Save a post and it will appear here.";
            savedFeed.append(emptyMessage);
            savedFeed.setAttribute("aria-busy", "false");
            return;
        }

        const postElements = document.createDocumentFragment();
        savedPosts.forEach((post) => {
            postElements.append(createPostElement(post, { savedView: true }));
        });
        savedFeed.append(postElements);
        savedFeed.setAttribute("aria-busy", "false");
    }

    function getVisibleNotifications() {
        return postStore.getNotifications(currentUserId).filter(
            (notification) => {
                const post = postStore.getPostById(notification.postId);
                return canViewerSeePost(post);
            }
        );
    }

    function getNotificationActivity(notification) {
        if (notification.type === "like") {
            return "liked your post.";
        }
        if (notification.type === "reaction") {
            const reaction = getReactionDetails(notification.reactionType);
            return `reacted ${reaction.emoji} ${reaction.label} to your post.`;
        }
        if (notification.type === "comment") {
            return "commented on your post.";
        }
        return "shared your post.";
    }

    function renderNotifications() {
        const currentNotifications = getVisibleNotifications();
        const unreadCount = currentNotifications.filter(
            (notification) => !notification.readAt
        ).length;

        notificationCount.textContent = unreadCount > 99
            ? "99+"
            : String(unreadCount);
        notificationCount.hidden = unreadCount === 0;
        notificationsToggle.setAttribute(
            "aria-label",
            unreadCount
                ? `Notifications, ${unreadCount} unread`
                : "Notifications"
        );
        markAllNotificationsButton.disabled = unreadCount === 0;
        notificationsList.replaceChildren();
        notificationsEmpty.hidden = currentNotifications.length > 0;

        currentNotifications.forEach((notification) => {
            const item = document.createElement("li");
            item.className = "notification-item";
            item.classList.toggle("is-unread", !notification.readAt);

            const openButton = document.createElement("button");
            openButton.className = "notification-open";
            openButton.type = "button";
            openButton.dataset.notificationAction = "open";
            openButton.dataset.notificationId = notification.id;

            const sender = document.createElement("span");
            sender.className = "notification-actor";
            sender.textContent = notification.senderName;

            const activity = document.createElement("span");
            activity.className = "notification-activity";
            activity.textContent = getNotificationActivity(notification);

            const time = document.createElement("time");
            time.className = "notification-time";
            time.dateTime = notification.createdAt;
            time.textContent = formatPostTime(notification.createdAt);
            time.title = new Intl.DateTimeFormat(undefined, {
                dateStyle: "medium",
                timeStyle: "short"
            }).format(new Date(notification.createdAt));
            openButton.append(sender, activity, time);
            item.append(openButton);

            if (notification.readAt) {
                const readLabel = document.createElement("span");
                readLabel.className = "notification-read-label";
                readLabel.textContent = "Read";
                item.append(readLabel);
            } else {
                const markReadButton = document.createElement("button");
                markReadButton.className = "notification-mark-read";
                markReadButton.type = "button";
                markReadButton.dataset.notificationAction = "read";
                markReadButton.dataset.notificationId = notification.id;
                markReadButton.textContent = "Mark read";
                markReadButton.setAttribute(
                    "aria-label",
                    `Mark notification from ${notification.senderName} as read`
                );
                item.append(markReadButton);
            }

            notificationsList.append(item);
        });
    }

    function closeNotifications() {
        notificationsPanel.hidden = true;
        notificationsToggle.setAttribute("aria-expanded", "false");
    }

    function markNotificationRead(notificationId) {
        const result = postStore.markNotificationRead(
            notificationId,
            currentUserId
        );
        if (!result.success) {
            showPostStatus("This notification is no longer available.", true);
            renderNotifications();
            return;
        }

        renderNotifications();
        if (!result.persisted) {
            showPostStatus(
                postStore.getPersistenceWarning()
                    || "The notification was marked read but could not be saved.",
                true
            );
        }
    }

    function getFeedPostElement(postId) {
        return Array.from(feed.querySelectorAll(".post-card"))
            .find((card) => card.dataset.postId === postId) || null;
    }

    function openNotification(notificationId) {
        const notification = postStore.getNotifications(currentUserId)
            .find((item) => item.id === notificationId);
        const post = notification
            ? postStore.getPostById(notification.postId)
            : null;
        if (!notification || !canViewerSeePost(post)) {
            closeNotifications();
            renderNotifications();
            showPostStatus(
                "This post is no longer available to you.",
                true
            );
            return;
        }

        const result = postStore.markNotificationRead(
            notification.id,
            currentUserId
        );
        renderNotifications();
        closeNotifications();
        if (!result.success) {
            showPostStatus("This notification is no longer available.", true);
            return;
        }

        let card = getFeedPostElement(post.id);
        if (!card) {
            feedSearchInput.value = "";
            feedFilterSelect.value = "all";
            renderFilteredFeed();
            const preferencesSaved = persistFeedPreferences();
            if (!preferencesSaved) {
                showFeedPreferencesStatus(
                    "Feed filters were cleared for this page but could not be saved.",
                    true
                );
            }
            card = getFeedPostElement(post.id);
        }

        if (!card) {
            showPostStatus("The related post could not be opened.", true);
            return;
        }

        card.tabIndex = -1;
        card.focus({ preventScroll: true });
        card.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "auto"
                : "smooth",
            block: "center"
        });
        card.classList.add("is-notification-target");
        window.setTimeout(() => {
            card.classList.remove("is-notification-target");
        }, 1800);
    }

    function renderAllFeeds() {
        renderFilteredFeed();
        renderSavedPosts();
        renderNotifications();
    }

    function openPostFromLocationHash() {
        if (!window.location.hash.startsWith("#post-")) {
            return;
        }

        let postId;
        try {
            postId = decodeURIComponent(window.location.hash.slice(6));
        } catch (error) {
            showPostStatus("The post link is invalid.", true);
            return;
        }

        const post = postStore.getPostById(postId);
        if (!post) {
            showPostStatus("This post is no longer available.", true);
            return;
        }

        let card = getFeedPostElement(postId);
        if (!card) {
            feedSearchInput.value = "";
            feedFilterSelect.value = "all";
            renderFilteredFeed();
            if (!persistFeedPreferences()) {
                showFeedPreferencesStatus(
                    "Feed filters were cleared for this page but could not be saved.",
                    true
                );
            }
            card = getFeedPostElement(postId);
        }

        if (!card) {
            showPostStatus("The related post could not be opened.", true);
            return;
        }

        card.tabIndex = -1;
        card.focus({ preventScroll: true });
        card.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "auto"
                : "smooth",
            block: "center"
        });
    }

    window.RajabSphereFeed = Object.freeze({
        renderPost: createPostElement,
        renderFeed,
        renderSavedPosts
    });

    notificationsToggle.addEventListener("click", () => {
        const opening = notificationsPanel.hidden;
        notificationsPanel.hidden = !opening;
        notificationsToggle.setAttribute("aria-expanded", String(opening));
    });

    notificationsList.addEventListener("click", (event) => {
        if (!(event.target instanceof Element)) {
            return;
        }

        const actionButton = event.target.closest("[data-notification-action]");
        if (!actionButton || !notificationsList.contains(actionButton)) {
            return;
        }

        const notificationId = actionButton.dataset.notificationId;
        if (actionButton.dataset.notificationAction === "read") {
            markNotificationRead(notificationId);
        } else if (actionButton.dataset.notificationAction === "open") {
            openNotification(notificationId);
        }
    });

    markAllNotificationsButton.addEventListener("click", () => {
        const result = postStore.markAllNotificationsRead(currentUserId);
        renderNotifications();
        if (!result.success || !result.persisted) {
            showPostStatus(
                postStore.getPersistenceWarning()
                    || "Notifications could not be marked as read.",
                true
            );
        }
    });

    document.addEventListener("click", (event) => {
        if (!notificationsMenu.contains(event.target)) {
            closeNotifications();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !notificationsPanel.hidden) {
            closeNotifications();
            notificationsToggle.focus();
        }
    });

    feedSearchInput.addEventListener("input", updateFeedFromControls);
    feedSortSelect.addEventListener("change", updateFeedFromControls);
    feedFilterSelect.addEventListener("change", updateFeedFromControls);
    clearFeedControlsButton.addEventListener("click", () => {
        feedSearchInput.value = "";
        feedSortSelect.value = "latest";
        feedFilterSelect.value = "all";
        renderFilteredFeed();
        const cleared = clearStoredFeedPreferences();
        showFeedPreferencesStatus(
            cleared
                ? "Feed preferences cleared."
                : "Feed settings were reset for this page but could not be cleared from storage.",
            !cleared
        );
        feedSearchInput.focus();
    });

    postInput.addEventListener("input", () => {
        showPostStatus("", false);
    });

    mediaButton.addEventListener("click", () => {
        activeMediaTarget = "composer";
        mediaInput.click();
    });

    mediaInput.addEventListener("change", () => {
        addMediaFiles(mediaInput.files);
        mediaInput.value = "";
        activeMediaTarget = "composer";
    });

    mediaPreviews.addEventListener("click", (event) => {
        if (!(event.target instanceof Element)) {
            return;
        }

        const removeButton = event.target.closest("[data-remove-media]");
        if (!removeButton || !mediaPreviews.contains(removeButton)) {
            return;
        }

        const itemIndex = selectedMedia.findIndex(
            (item) => item.id === removeButton.dataset.removeMedia
        );
        if (itemIndex === -1) {
            return;
        }

        const [removedItem] = selectedMedia.splice(itemIndex, 1);
        revokeObjectUrl(removedItem.objectUrl);
        renderMediaPreviews();
        showPostStatus(`${removedItem.file.name} removed.`, false);
    });

    feedColumn.addEventListener("click", (event) => {
        if (!(event.target instanceof Element)) {
            return;
        }

        if (!event.target.closest(".post-reaction-control")) {
            closeReactionPickers();
        }

        const removeEditButton = event.target.closest("[data-remove-edit-media]");
        if (removeEditButton && feed.contains(removeEditButton) && editDraft) {
            const itemIndex = editDraft.media.findIndex(
                (item) => item.id === removeEditButton.dataset.removeEditMedia
            );
            if (itemIndex !== -1) {
                const [removedItem] = editDraft.media.splice(itemIndex, 1);
                if (editDraft.newUrls.delete(removedItem.src)) {
                    revokeObjectUrl(removedItem.src);
                }
                renderEditMediaPreviews();
            }
            return;
        }

        const commentActionButton = event.target.closest("[data-comment-action]");
        if (
            commentActionButton
            && feed.contains(commentActionButton)
        ) {
            const postCard = commentActionButton.closest(".post-card");
            const commentItem = commentActionButton.closest(".post-comment");
            const action = commentActionButton.dataset.commentAction;

            if (action === "edit" && postCard && commentItem) {
                openCommentEditor(postCard, commentItem);
            } else if (action === "delete" && postCard && commentItem) {
                deleteComment(postCard, commentItem);
            } else if (action === "cancel-edit") {
                cancelCommentEdit(commentActionButton.closest("form"));
            }
            return;
        }

        const actionButton = event.target.closest("[data-post-action]");
        if (!actionButton || !feedColumn.contains(actionButton)) {
            return;
        }

        const postCard = actionButton.closest(".post-card");
        const postId = postCard ? postCard.dataset.postId : "";
        const action = actionButton.dataset.postAction;

        if (action === "edit") {
            openPostEditor(postId);
        } else if (action === "delete") {
            const options = actionButton.closest(".post-options");
            if (options) {
                options.open = false;
            }
            deletePost(postId);
        } else if (action === "toggle-reaction" || action === "set-reaction") {
            setPostReaction(
                postId,
                actionButton.dataset.reactionType,
                actionButton
            );
        } else if (action === "reaction-picker") {
            toggleReactionPicker(postCard, actionButton);
        } else if (action === "comments") {
            toggleCommentPanel(postCard, actionButton);
        } else if (action === "share") {
            sharePost(postId);
        } else if (action === "bookmark") {
            togglePostBookmark(postId, actionButton);
        } else if (action === "cancel-edit") {
            cancelPostEdit();
        } else if (action === "add-edit-media" && editDraft) {
            activeMediaTarget = "edit";
            mediaInput.click();
        }
    });

    feedColumn.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || !(event.target instanceof Element)) {
            return;
        }

        const control = event.target.closest(".post-reaction-control");
        const picker = control
            ? control.querySelector(".reaction-picker")
            : null;
        if (!picker || picker.hidden) {
            return;
        }

        const toggle = control.querySelector(
            '[data-post-action="reaction-picker"]'
        );
        picker.hidden = true;
        if (toggle) {
            toggle.setAttribute("aria-expanded", "false");
            toggle.focus();
        }
        event.preventDefault();
    });

    feed.addEventListener("input", (event) => {
        if (!(event.target instanceof HTMLTextAreaElement)) {
            return;
        }

        const form = event.target.closest(
            "[data-comment-form], [data-comment-edit-form]"
        );
        if (form && event.target.hasAttribute("aria-invalid")) {
            setCommentFeedback(form, "", false);
        }
    });

    feed.addEventListener("submit", (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) {
            return;
        }

        if (form.matches("[data-comment-form]")) {
            event.preventDefault();
            submitComment(form);
            return;
        }
        if (form.matches("[data-comment-edit-form]")) {
            event.preventDefault();
            submitCommentEdit(form);
            return;
        }
        if (!form.matches("[data-edit-form]")) {
            return;
        }

        event.preventDefault();
        savePostEdit(form);
    });

    dropzone.addEventListener("dragenter", (event) => {
        if (isFileDrag(event)) {
            event.preventDefault();
            dropzone.classList.add("is-drag-over");
        }
    });

    dropzone.addEventListener("dragover", (event) => {
        if (isFileDrag(event)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            dropzone.classList.add("is-drag-over");
        }
    });

    dropzone.addEventListener("dragleave", (event) => {
        if (
            !(event.relatedTarget instanceof Node)
            || !dropzone.contains(event.relatedTarget)
        ) {
            dropzone.classList.remove("is-drag-over");
        }
    });

    dropzone.addEventListener("drop", (event) => {
        event.preventDefault();
        dropzone.classList.remove("is-drag-over");
        if (event.dataTransfer && event.dataTransfer.files.length) {
            addMediaFiles(event.dataTransfer.files);
        }
    });

    window.addEventListener("pagehide", (event) => {
        if (event.persisted) {
            return;
        }

        activeObjectUrls.forEach((url) => URL.revokeObjectURL(url));
        activeObjectUrls.clear();
    });

    postComposer.addEventListener("submit", (event) => {
        event.preventDefault();

        const text = postInput.value.trim();
        if (!text && !selectedMedia.length) {
            showPostStatus("Write text or attach media before posting.", true);
            postInput.focus();
            return;
        }

        const post = postStore.createPost({
            ownerId: currentUserId,
            author: { name: authorName },
            text,
            audience: postAudienceInput.value,
            media: selectedMedia.map((item) => ({
                id: item.id,
                type: item.kind,
                src: item.objectUrl,
                alt: item.kind === "image"
                    ? `Photo attachment: ${item.file.name}`
                    : "",
                name: item.file.name,
                sizeBytes: item.file.size,
                mimeType: item.mimeType
            }))
        });
        postStore.addPost(post);
        renderAllFeeds();

        postInput.value = "";
        selectedMedia.length = 0;
        mediaPreviews.replaceChildren();
        const persistenceWarning = postStore.getPersistenceWarning();
        showPostStatus(
            persistenceWarning || "Your post was published.",
            Boolean(persistenceWarning)
        );
        postInput.focus();
    });

    restoreFeedPreferences();
    renderAllFeeds();
    openPostFromLocationHash();
    const persistenceWarning = postStore.getPersistenceWarning();
    if (persistenceWarning) {
        showPostStatus(persistenceWarning, true);
    }
})();
