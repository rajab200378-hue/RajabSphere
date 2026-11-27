"use strict";

(function () {
    const postStore = window.RajabSpherePostStore;
    const profileStore = window.RajabSphereProfileStore;
    const profileStatus = document.querySelector(".profile-status");
    const profileName = document.querySelector("#profile-name");
    const profileBio = document.querySelector("#profile-bio");
    const profileAboutCopy = document.querySelector("#profile-about-copy");
    const profileEmail = document.querySelector("#profile-email");
    const profilePostCount = document.querySelector("#profile-post-count");
    const profilePostList = document.querySelector("#profile-post-list");
    const profilePhotoGrid = document.querySelector("#profile-photo-grid");
    const profilePhotosEmpty = document.querySelector("#profile-photos-empty");
    const profileCoverImage = document.querySelector("#profile-cover-image");
    const profileAvatar = document.querySelector(".profile-avatar");
    const profileLocation = document.querySelector("#profile-location");
    const profileEducation = document.querySelector("#profile-education");
    const profileWork = document.querySelector("#profile-work");
    const editProfileButton = document.querySelector("#edit-profile-button");
    const profileEditStatus = document.querySelector("#profile-edit-status");
    const profileTabs = Array.from(
        document.querySelectorAll(".profile-tabs a")
    );

    if (
        !postStore
        || !profileStore
        || !profileStatus
        || !profileName
        || !profileBio
        || !profileAboutCopy
        || !profileEmail
        || !profilePostCount
        || !profilePostList
        || !profilePhotoGrid
        || !profilePhotosEmpty
        || !profileCoverImage
        || !profileAvatar
        || !profileLocation
        || !profileEducation
        || !profileWork
        || !editProfileButton
        || !profileEditStatus
        || !profileTabs.length
    ) {
        throw new Error("The RajabSphere profile requires its page and post store.");
    }

    let demoSession;
    try {
        demoSession = JSON.parse(
            sessionStorage.getItem("rajabsphere.demo.session") || "null"
        );
    } catch (error) {
        profileStatus.textContent =
            "Your profile session could not be read. Please sign in again.";
        profileStatus.hidden = false;
        return;
    }

    if (!demoSession || typeof demoSession.email !== "string") {
        return;
    }

    let currentProfile;
    try {
        currentProfile = profileStore.getProfile(demoSession.email);
    } catch (error) {
        currentProfile = {
            name: "",
            bio: "",
            location: "",
            education: "",
            work: "",
            profilePhoto: "",
            coverPhoto: ""
        };
        profileStatus.textContent =
            "Saved profile details could not be loaded. Existing session details are shown.";
        profileStatus.hidden = false;
    }

    let displayName = currentProfile.name
        || (typeof demoSession.name === "string" && demoSession.name.trim()
            ? demoSession.name.trim()
            : "Rajab Ahmed");
    let isSubmittingProfileForm = false;
    profileEmail.textContent = demoSession.email;

    function formatDate(timestamp) {
        const date = new Date(timestamp);
        if (!Number.isFinite(date.getTime())) {
            return "Date unavailable";
        }

        return new Intl.DateTimeFormat(undefined, {
            dateStyle: "medium",
            timeStyle: "short"
        }).format(date);
    }

    function createPostMedia(media) {
        if (!media.available || !media.src) {
            return null;
        }

        const figure = document.createElement("figure");
        figure.className = "profile-post-media";
        if (media.type === "video") {
            const video = document.createElement("video");
            video.controls = true;
            video.preload = "metadata";
            video.setAttribute("aria-label", media.name || "Post video");
            const source = document.createElement("source");
            source.src = media.src;
            if (media.mimeType) {
                source.type = media.mimeType;
            }
            video.append(source);
            figure.append(video);
        } else {
            const image = document.createElement("img");
            image.src = media.src;
            image.alt = media.alt || media.name || "Post photo";
            image.loading = "lazy";
            figure.append(image);
        }

        return figure;
    }

    function createEngagementSummary(post) {
        const summary = document.createElement("div");
        summary.className = "profile-post__engagement";
        const reactionCounts = [
            ["like", "Like"],
            ["love", "Love"],
            ["care", "Care"],
            ["haha", "Haha"],
            ["wow", "Wow"],
            ["sad", "Sad"],
            ["angry", "Angry"]
        ];
        const reactions = document.createElement("div");
        reactions.className = "profile-post__reaction-counts";
        reactions.setAttribute("aria-label", "Post reaction counts");

        reactionCounts.forEach(([type, label]) => {
            const data = type === "like"
                ? post.engagement.likes
                : post.engagement.reactions[type];
            if (!data || !data.count) {
                return;
            }

            const count = document.createElement("span");
            count.textContent = `${label} ${data.count}`;
            reactions.append(count);
        });
        if (!reactions.childElementCount) {
            reactions.textContent = "No reactions yet";
        }

        const comments = document.createElement("span");
        comments.textContent = `${post.engagement.comments.count} ${
            post.engagement.comments.count === 1 ? "comment" : "comments"
        }`;
        const shares = document.createElement("span");
        shares.textContent = `${post.engagement.shares.count} ${
            post.engagement.shares.count === 1 ? "share" : "shares"
        }`;
        summary.append(reactions, comments, shares);
        return summary;
    }

    function createProfileComment(comment, post) {
        const item = document.createElement("li");
        item.className = "profile-post__comment";
        const details = document.createElement("div");
        details.className = "profile-post__comment-details";
        const author = document.createElement("strong");
        author.textContent = comment.authorName;
        const time = document.createElement("time");
        time.dateTime = comment.createdAt;
        time.textContent = formatDate(comment.editedAt || comment.createdAt);
        details.append(author, time);
        const text = document.createElement("p");
        text.textContent = comment.text;
        item.append(details, text);

        if (comment.userId === demoSession.email) {
            const actions = document.createElement("div");
            actions.className = "profile-post__comment-actions";
            ["Edit", "Delete"].forEach((label) => {
                const button = document.createElement("button");
                button.type = "button";
                button.dataset.profileAction = label === "Edit"
                    ? "edit-comment"
                    : "delete-comment";
                button.dataset.postId = post.id;
                button.dataset.commentId = comment.id;
                button.textContent = label;
                actions.append(button);
            });
            item.append(actions);
        }

        return item;
    }

    function createPostComments(post) {
        const section = document.createElement("section");
        section.className = "profile-post__comments";
        section.setAttribute("aria-label", `Comments on ${displayName}'s post`);
        const list = document.createElement("ul");
        list.className = "profile-post__comment-list";
        post.engagement.comments.items.forEach((comment) => {
            list.append(createProfileComment(comment, post));
        });
        if (!list.childElementCount) {
            const empty = document.createElement("li");
            empty.className = "profile-post__comments-empty";
            empty.textContent = "No comments yet.";
            list.append(empty);
        }

        const form = document.createElement("form");
        form.className = "profile-post__comment-form";
        form.dataset.profileForm = "add-comment";
        form.dataset.postId = post.id;
        const input = document.createElement("label");
        input.className = "visually-hidden";
        input.htmlFor = `profile-comment-${post.id}`;
        input.textContent = "Write a comment";
        const textarea = document.createElement("textarea");
        textarea.id = input.htmlFor;
        textarea.name = "comment";
        textarea.rows = 2;
        textarea.maxLength = 1000;
        textarea.placeholder = "Write a comment...";
        textarea.required = true;
        const submit = document.createElement("button");
        submit.type = "submit";
        submit.textContent = "Comment";
        form.append(input, textarea, submit);
        section.append(list, form);
        return section;
    }

    function createProfilePost(post) {
        const article = document.createElement("article");
        article.className = "sidebar-card profile-post";
        article.id = `profile-post-${post.id}`;
        article.dataset.postId = post.id;

        const header = document.createElement("header");
        header.className = "profile-post__header";
        const avatar = document.createElement("span");
        avatar.className = "avatar";
        avatar.setAttribute("aria-hidden", "true");
        if (currentProfile.profilePhoto) {
            avatar.classList.add("avatar--photo");
            const avatarImage = document.createElement("img");
            avatarImage.src = currentProfile.profilePhoto;
            avatarImage.alt = "";
            avatarImage.loading = "lazy";
            avatar.append(avatarImage);
        } else {
            avatar.textContent = displayName
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part.charAt(0))
            .join("")
            .toUpperCase();
        }

        const authorDetails = document.createElement("div");
        const author = document.createElement("h3");
        author.textContent = displayName;
        const time = document.createElement("time");
        time.dateTime = post.createdAt;
        time.textContent = formatDate(post.createdAt);
        authorDetails.append(author, time);
        if (post.editedAt) {
            const edited = document.createElement("span");
            edited.className = "profile-post__edited";
            edited.textContent = "Edited";
            edited.title = `Edited ${formatDate(post.editedAt)}`;
            authorDetails.append(edited);
        }
        header.append(avatar, authorDetails);
        article.append(header);

        if (post.sharedPostId) {
            const sharedLabel = document.createElement("p");
            sharedLabel.className = "profile-post__shared-label";
            sharedLabel.textContent = "Shared a post";
            article.append(sharedLabel);

            const originalPost = postStore.getOriginalPost(post.id);
            if (originalPost) {
                const sharedContent = document.createElement("blockquote");
                sharedContent.className = "profile-post__shared-content";
                const originalAuthor = document.createElement("strong");
                originalAuthor.textContent = originalPost.author.name;
                const originalText = document.createElement("p");
                originalText.textContent = originalPost.text
                    || "This post has no text.";
                sharedContent.append(originalAuthor, originalText);
                originalPost.media.forEach((media) => {
                    const figure = createPostMedia(media);
                    if (figure) {
                        sharedContent.append(figure);
                    }
                });
                if (
                    originalPost.media.length
                    && !originalPost.media.some((media) => media.available && media.src)
                ) {
                    const mediaNote = document.createElement("p");
                    mediaNote.className = "profile-post__media-note";
                    mediaNote.textContent =
                        "The original post's attachment preview is temporary and unavailable after reload.";
                    sharedContent.append(mediaNote);
                }
                article.append(sharedContent);
            } else {
                const unavailable = document.createElement("p");
                unavailable.className = "profile-post__media-note";
                unavailable.textContent =
                    "The original post is no longer available.";
                article.append(unavailable);
            }
        } else if (post.text) {
            const text = document.createElement("p");
            text.className = "profile-post__text";
            text.textContent = post.text;
            article.append(text);
        }

        (post.media || []).forEach((media) => {
            const figure = createPostMedia(media);
            if (figure) {
                article.append(figure);
            }
        });

        if (
            post.media.length
            && !post.media.some((media) => media.available && media.src)
        ) {
            const mediaNote = document.createElement("p");
            mediaNote.className = "profile-post__media-note";
            mediaNote.textContent =
                "Attachment previews are temporary and unavailable after reload.";
            article.append(mediaNote);
        }

        const audience = document.createElement("span");
        audience.className = "profile-post__audience";
        audience.textContent = post.audience === "only-me"
            ? "Only Me"
            : post.audience === "friends"
                ? "Friends"
                : "Public";
        article.append(audience);

        article.append(createEngagementSummary(post));

        const actionBar = document.createElement("div");
        actionBar.className = "profile-post__actions";
        actionBar.setAttribute("aria-label", "Post actions");
        const selectedReaction = postStore.getUserReaction(
            post.id,
            demoSession.email
        );
        const likeButton = document.createElement("button");
        likeButton.type = "button";
        likeButton.dataset.profileAction = "like";
        likeButton.dataset.postId = post.id;
        likeButton.setAttribute("aria-pressed", String(selectedReaction === "like"));
        likeButton.textContent = selectedReaction === "like" ? "Unlike" : "Like";
        actionBar.append(likeButton);

        const reactionControl = document.createElement("label");
        reactionControl.className = "profile-post__reaction-control";
        reactionControl.textContent = "React";
        const reactionSelect = document.createElement("select");
        reactionSelect.dataset.profileReaction = "";
        reactionSelect.dataset.postId = post.id;
        [
            ["love", "Love"],
            ["care", "Care"],
            ["haha", "Haha"],
            ["wow", "Wow"],
            ["sad", "Sad"],
            ["angry", "Angry"]
        ].forEach(([value, label]) => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = label;
            reactionSelect.append(option);
        });
        reactionControl.append(reactionSelect);
        const reactButton = document.createElement("button");
        reactButton.type = "button";
        reactButton.dataset.profileAction = "react";
        reactButton.dataset.postId = post.id;
        reactButton.textContent = selectedReaction
            ? `Change reaction (${selectedReaction})`
            : "Add reaction";
        actionBar.append(reactionControl, reactButton);

        const bookmarkButton = document.createElement("button");
        bookmarkButton.type = "button";
        bookmarkButton.dataset.profileAction = "bookmark";
        bookmarkButton.dataset.postId = post.id;
        const isBookmarked = post.engagement.bookmarks.userIds.includes(
            demoSession.email
        );
        bookmarkButton.setAttribute("aria-pressed", String(isBookmarked));
        bookmarkButton.textContent = isBookmarked ? "Unsave" : "Save";
        actionBar.append(bookmarkButton);

        const shareButton = document.createElement("button");
        shareButton.type = "button";
        shareButton.dataset.profileAction = "share";
        shareButton.dataset.postId = post.id;
        shareButton.textContent = "Share";
        actionBar.append(shareButton);

        const feedLink = document.createElement("a");
        feedLink.className = "profile-post__feed-link";
        feedLink.href = `home.html#post-${encodeURIComponent(post.id)}`;
        feedLink.textContent = "Open in feed";
        actionBar.append(feedLink);

        if (post.ownerId === demoSession.email) {
            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.dataset.profileAction = "edit-post";
            editButton.dataset.postId = post.id;
            editButton.textContent = "Edit";
            actionBar.append(editButton);

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.dataset.profileAction = "delete-post";
            deleteButton.dataset.postId = post.id;
            deleteButton.textContent = "Delete";
            actionBar.append(deleteButton);
        }

        article.append(actionBar);
        article.append(createPostComments(post));
        return article;
    }

    function createPhotoTile(media) {
        const image = document.createElement("img");
        image.src = media.src;
        image.alt = media.alt || media.name || "Photo from a post";
        image.loading = "lazy";
        const tile = document.createElement("figure");
        tile.className = "profile-photo-tile";
        tile.append(image);
        return tile;
    }

    function updateActiveTab() {
        const activeHash = window.location.hash || "#profile-posts";
        profileTabs.forEach((tab) => {
            if (tab.getAttribute("href") === activeHash) {
                tab.setAttribute("aria-current", "page");
            } else {
                tab.removeAttribute("aria-current");
            }
        });
    }

    function renderProfilePosts() {
        const ownedPosts = postStore.getPosts().filter(
            (post) => post.ownerId === demoSession.email
        );
        profilePostCount.textContent = String(ownedPosts.length);
        profilePostList.replaceChildren();
        profilePhotoGrid.replaceChildren();

        if (!ownedPosts.length) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "sidebar-card profile-empty-copy";
            emptyMessage.setAttribute("role", "status");
            emptyMessage.textContent =
                "You have not shared any posts yet. Create a post to get started.";
            profilePostList.append(emptyMessage);
        } else {
            const postsFragment = document.createDocumentFragment();
            ownedPosts.forEach((post) => {
                postsFragment.append(createProfilePost(post));
            });
            profilePostList.append(postsFragment);
        }

        const photos = ownedPosts.flatMap((post) => post.media)
            .filter((media) => (
                media.type === "image" && media.available && media.src
            ));
        photos.forEach((media) => {
            profilePhotoGrid.append(createPhotoTile(media));
        });
        profilePhotosEmpty.hidden = photos.length > 0;
        updateActiveTab();
    }

    function renderProfile() {
        displayName = currentProfile.name
            || (typeof demoSession.name === "string" && demoSession.name.trim()
                ? demoSession.name.trim()
                : "Rajab Ahmed");
        profileName.textContent = displayName;
        const bio = currentProfile.bio
            || "Sharing stories, ideas, and little moments with my community.";
        profileBio.textContent = bio;
        profileAboutCopy.textContent = currentProfile.bio
            || "A little more connected, every day.";
        profileLocation.textContent = currentProfile.location || "Not provided";
        profileEducation.textContent =
            currentProfile.education || "Not provided";
        profileWork.textContent = currentProfile.work || "Not provided";
        profileCoverImage.src = currentProfile.coverPhoto
            || "assets/images/social/story-waterfront.jpg";
        profileAvatar.setAttribute(
            "aria-label",
            currentProfile.profilePhoto
                ? `Profile picture of ${displayName}`
                : "Profile picture initials"
        );
        if (window.RajabSphereAuth) {
            window.RajabSphereAuth.renderIdentity(
                displayName,
                currentProfile.profilePhoto
            );
        }

        renderProfilePosts();
    }

    function showPostActionStatus(message, isError) {
        profileStatus.textContent = message;
        profileStatus.classList.toggle("is-error", Boolean(isError));
        profileStatus.hidden = !message;
    }

    function getPostFromAction(actionElement) {
        const post = postStore.getPostById(actionElement.dataset.postId);
        if (!post || post.ownerId !== demoSession.email) {
            showPostActionStatus(
                "This post is no longer available on your profile.",
                true
            );
            return null;
        }

        return post;
    }

    function createPostEditForm(post) {
        const form = document.createElement("form");
        form.className = "profile-post__edit-form";
        form.dataset.profileForm = "edit-post";
        form.dataset.postId = post.id;

        const label = document.createElement("label");
        label.htmlFor = `profile-edit-post-${post.id}`;
        label.textContent = "Edit post text";
        const text = document.createElement("textarea");
        text.id = label.htmlFor;
        text.name = "text";
        text.rows = 4;
        text.maxLength = 5000;
        text.value = post.text;
        text.required = !post.media.length;

        const audienceLabel = document.createElement("label");
        audienceLabel.htmlFor = `profile-edit-audience-${post.id}`;
        audienceLabel.textContent = "Audience";
        const audience = document.createElement("select");
        audience.id = audienceLabel.htmlFor;
        audience.name = "audience";
        [
            ["public", "Public"],
            ["friends", "Friends"],
            ["only-me", "Only Me"]
        ].forEach(([value, name]) => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = name;
            audience.append(option);
        });
        audience.value = post.audience;

        const actions = document.createElement("div");
        actions.className = "profile-post__edit-actions";
        const save = document.createElement("button");
        save.type = "submit";
        save.textContent = "Save changes";
        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.dataset.profileAction = "cancel-edit";
        cancel.dataset.postId = post.id;
        cancel.textContent = "Cancel";
        actions.append(save, cancel);
        form.append(label, text, audienceLabel, audience, actions);
        return form;
    }

    function handleProfileAction(actionElement) {
        const action = actionElement.dataset.profileAction;
        const postId = actionElement.dataset.postId;
        const post = postStore.getPostById(postId);
        if (!post) {
            showPostActionStatus("This post is no longer available.", true);
            renderProfilePosts();
            return;
        }

        let result;
        if (action === "like") {
            result = postStore.toggleLike(
                postId,
                demoSession.email,
                displayName
            );
        } else if (action === "react") {
            const card = actionElement.closest(".profile-post");
            const reaction = card.querySelector("[data-profile-reaction]").value;
            result = postStore.toggleReaction(
                postId,
                demoSession.email,
                reaction,
                displayName
            );
        } else if (action === "bookmark") {
            result = postStore.toggleBookmark(postId, demoSession.email);
        } else if (action === "share") {
            result = postStore.sharePost(
                postId,
                demoSession.email,
                displayName
            );
        } else if (action === "edit-post") {
            if (post.sharedPostId) {
                showPostActionStatus("Shared posts can only be deleted.", true);
                return;
            }

            const card = actionElement.closest("[data-post-id]");
            const existingForm = card.querySelector(
                '[data-profile-form="edit-post"]'
            );
            if (existingForm) {
                existingForm.remove();
            } else {
                const form = createPostEditForm(post);
                card.insertBefore(form, card.querySelector(".profile-post__actions"));
                form.querySelector("textarea").focus();
            }
            return;
        } else if (action === "cancel-edit") {
            actionElement.closest('[data-profile-form="edit-post"]').remove();
            return;
        } else if (action === "delete-post") {
            const ownedPost = getPostFromAction(actionElement);
            if (!ownedPost || !window.confirm("Delete this post? This cannot be undone.")) {
                return;
            }
            result = postStore.deletePost(postId, demoSession.email);
        } else if (action === "edit-comment") {
            const comment = post.engagement.comments.items.find(
                (item) => item.id === actionElement.dataset.commentId
            );
            if (!comment || comment.userId !== demoSession.email) {
                showPostActionStatus("You can only edit your own comments.", true);
                return;
            }
            const text = window.prompt("Edit your comment:", comment.text);
            if (text === null) {
                return;
            }
            result = postStore.updateComment(
                postId,
                comment.id,
                demoSession.email,
                text
            );
        } else if (action === "delete-comment") {
            const comment = post.engagement.comments.items.find(
                (item) => item.id === actionElement.dataset.commentId
            );
            if (!comment || comment.userId !== demoSession.email) {
                showPostActionStatus("You can only delete your own comments.", true);
                return;
            }
            if (!window.confirm("Delete this comment?")) {
                return;
            }
            result = postStore.deleteComment(
                postId,
                comment.id,
                demoSession.email
            );
        }

        if (!result) {
            return;
        }
        if (!result.success) {
            const message = result.reason === "duplicate"
                ? "You have already shared this post."
                : result.reason === "forbidden"
                    ? "You can only change your own content."
                    : "This post action could not be completed.";
            showPostActionStatus(message, true);
            return;
        }

        showPostActionStatus(
            postStore.getPersistenceWarning()
                || (action === "share"
                    ? "Post shared to your feed."
                    : action === "delete-post"
                        ? "Post deleted."
                        : "Post updated."),
            Boolean(postStore.getPersistenceWarning())
        );
    }

    profilePostList.addEventListener("click", (event) => {
        if (!(event.target instanceof Element)) {
            return;
        }

        const actionElement = event.target.closest("[data-profile-action]");
        if (actionElement && profilePostList.contains(actionElement)) {
            handleProfileAction(actionElement);
        }
    });

    profilePostList.addEventListener("submit", (event) => {
        if (!(event.target instanceof HTMLFormElement)) {
            return;
        }
        const form = event.target;
        if (
            form.dataset.profileForm === "add-comment"
            || form.dataset.profileForm === "edit-post"
        ) {
            event.preventDefault();
        }
        const post = postStore.getPostById(form.dataset.postId);
        if (!post || post.ownerId !== demoSession.email) {
            showPostActionStatus("This post is no longer available.", true);
            renderProfilePosts();
            return;
        }
        if (form.dataset.profileForm === "add-comment") {
            const text = form.elements.comment.value.trim();
            if (!text) {
                form.elements.comment.setAttribute("aria-invalid", "true");
                form.elements.comment.focus();
                return;
            }
            isSubmittingProfileForm = true;
            let result;
            try {
                result = postStore.addComment(
                    post.id,
                    demoSession.email,
                    displayName,
                    text
                );
            } finally {
                isSubmittingProfileForm = false;
            }
            if (!result.success) {
                showPostActionStatus(
                    result.reason === "duplicate"
                        ? "You already added that comment."
                        : "The comment could not be added.",
                    true
                );
                return;
            }
            showPostActionStatus(
                postStore.getPersistenceWarning() || "Comment added.",
                Boolean(postStore.getPersistenceWarning())
            );
            window.setTimeout(renderProfilePosts, 0);
            return;
        }

        if (form.dataset.profileForm === "edit-post") {
            const text = form.elements.text.value.trim();
            if (!text && !post.media.length) {
                form.elements.text.setAttribute("aria-invalid", "true");
                form.elements.text.focus();
                return;
            }
            isSubmittingProfileForm = true;
            let result;
            try {
                result = postStore.updatePost(
                    post.id,
                    demoSession.email,
                    {
                        text,
                        audience: form.elements.audience.value
                    }
                );
            } finally {
                isSubmittingProfileForm = false;
            }
            if (!result.success) {
                showPostActionStatus("Post could not be edited.", true);
                return;
            }
            showPostActionStatus(
                postStore.getPersistenceWarning() || "Post updated.",
                Boolean(postStore.getPersistenceWarning())
            );
            window.setTimeout(renderProfilePosts, 0);
        }
    });

    window.addEventListener("rajabsphere:posts-updated", () => {
        if (!isSubmittingProfileForm) {
            renderProfilePosts();
        }
    });
    window.addEventListener("storage", (event) => {
        if (event.key === "rajabsphere.posts.v1") {
            window.location.reload();
        }
    });

    window.RajabSphereProfileView = {
        getCurrentProfile() {
            return {
                ...currentProfile,
                name: displayName
            };
        },
        applyProfile(profile) {
            currentProfile = profile;
            demoSession.name = profile.name;
            displayName = profile.name;
            renderProfile();
        }
    };

    window.addEventListener("hashchange", updateActiveTab);
    renderProfile();
})();
