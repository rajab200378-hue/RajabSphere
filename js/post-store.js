"use strict";

(function () {
    const POSTS_STORAGE_KEY = "rajabsphere.posts.v1";
    const POSTS_STORAGE_VERSION = 1;
    const REACTION_TYPES = ["love", "care", "haha", "wow", "sad", "angry"];
    const POST_AUDIENCES = ["public", "friends", "only-me"];
    const NOTIFICATION_TYPES = ["like", "reaction", "comment", "share"];
    let postSequence = 0;
    let mediaSequence = 0;
    let commentSequence = 0;
    let notificationSequence = 0;
    let persistenceWarning = "";
    const posts = [];
    const notifications = [];

    function createPostId() {
        let id;
        do {
            postSequence += 1;
            id = `post-${Date.now()}-${postSequence}`;
        } while (posts.some((post) => post.id === id));

        return id;
    }

    function createNotificationId() {
        let id;
        do {
            notificationSequence += 1;
            id = `notification-${Date.now()}-${notificationSequence}`;
        } while (notifications.some((notification) => notification.id === id));

        return id;
    }

    function addNotification(post, senderId, senderName, type, details) {
        if (
            !post
            || !post.ownerId
            || !senderId
            || post.ownerId === senderId
            || !NOTIFICATION_TYPES.includes(type)
        ) {
            return;
        }

        const activityId = details && typeof details.activityId === "string"
            ? details.activityId
            : null;
        if (notifications.some((notification) => (
            notification.recipientId === post.ownerId
            && notification.senderId === senderId
            && notification.postId === post.id
            && notification.type === type
            && notification.activityId === activityId
        ))) {
            return;
        }

        notifications.push({
            id: createNotificationId(),
            recipientId: post.ownerId,
            senderId,
            senderName: typeof senderName === "string" && senderName.trim()
                ? senderName.trim()
                : "A RajabSphere member",
            postId: post.id,
            type,
            activityId,
            reactionType: details && details.reactionType
                ? details.reactionType
                : null,
            createdAt: new Date().toISOString(),
            readAt: null
        });
    }

    function removeNotifications(predicate) {
        for (let index = notifications.length - 1; index >= 0; index -= 1) {
            if (predicate(notifications[index])) {
                notifications.splice(index, 1);
            }
        }
    }

    function getInitials(name) {
        return name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part.charAt(0))
            .join("")
            .toUpperCase();
    }

    function normalizeMedia(sourceMedia) {
        const item = sourceMedia || {};
        const mimeType = item.mimeType || "";
        mediaSequence += 1;

        return {
            id: item.id || `attachment-${Date.now()}-${mediaSequence}`,
            type: item.type
                || (mimeType.startsWith("video/") ? "video" : "image"),
            src: item.src || "",
            alt: item.alt || item.name || "",
            name: item.name || "",
            sizeBytes: Number.isFinite(item.sizeBytes) ? item.sizeBytes : 0,
            mimeType,
            available: item.available !== false && Boolean(item.src)
        };
    }

    function createPost(postData) {
        const data = postData || {};
        const authorData = data.author || {};
        const authorName = typeof authorData.name === "string"
            && authorData.name.trim()
            ? authorData.name.trim()
            : "Rajab Ahmed";
        const engagementData = data.engagement || {};
        const likes = engagementData.likes || {};
        const comments = engagementData.comments || {};
        const shares = engagementData.shares || {};
        const reactionData = engagementData.reactions || {};
        const likeBaseCount = Number.isSafeInteger(likes.baseCount)
            && likes.baseCount >= 0
            ? likes.baseCount
            : Number.isSafeInteger(likes.count) && likes.count >= 0
                ? likes.count
                : 0;
        const commentBaseCount = Number.isSafeInteger(comments.baseCount)
            && comments.baseCount >= 0
            ? comments.baseCount
            : Number.isSafeInteger(comments.count) && comments.count >= 0
                ? comments.count
                : 0;
        const shareBaseCount = Number.isSafeInteger(shares.baseCount)
            && shares.baseCount >= 0
            ? shares.baseCount
            : Number.isSafeInteger(shares.count) && shares.count >= 0
                ? shares.count
                : 0;
        const mediaData = Array.isArray(data.media)
            ? data.media
            : data.media
                ? [data.media]
                : [];
        const reactions = REACTION_TYPES.reduce((items, type) => {
            const reaction = reactionData[type] || {};
            const baseCount = Number.isSafeInteger(reaction.baseCount)
                && reaction.baseCount >= 0
                ? reaction.baseCount
                : Number.isSafeInteger(reaction.count) && reaction.count >= 0
                    ? reaction.count
                    : 0;
            items[type] = {
                count: baseCount,
                baseCount,
                userIds: []
            };
            return items;
        }, {});

        return {
            id: data.id || createPostId(),
            ownerId: typeof data.ownerId === "string" ? data.ownerId : null,
            author: {
                name: authorName,
                avatarUrl: authorData.avatarUrl || "",
                initials: authorData.initials || getInitials(authorName)
            },
            audience: POST_AUDIENCES.includes(data.audience)
                ? data.audience
                : "public",
            text: typeof data.text === "string" ? data.text : "",
            sharedPostId: typeof data.sharedPostId === "string"
                ? data.sharedPostId
                : null,
            createdAt: data.createdAt || new Date().toISOString(),
            editedAt: typeof data.editedAt === "string" ? data.editedAt : null,
            media: mediaData.map(normalizeMedia),
            engagement: {
                likes: {
                    count: likeBaseCount,
                    baseCount: likeBaseCount,
                    userIds: []
                },
                comments: {
                    count: commentBaseCount,
                    baseCount: commentBaseCount,
                    items: []
                },
                shares: {
                    count: shareBaseCount,
                    baseCount: shareBaseCount
                },
                bookmarks: {
                    userIds: []
                },
                reactions
            }
        };
    }

    const sampleTime = Date.now();
    posts.push(
        createPost({
            id: "sample-nadia-lunch",
            author: {
                name: "Nadia Malik",
                avatarUrl: "assets/images/social/avatar-nadia.jpg"
            },
            text: "Found a cozy lunch spot that turns fresh vegetables into something special. Saving this one for the next catch-up with friends.",
            createdAt: new Date(sampleTime - 2 * 60 * 60 * 1000).toISOString(),
            media: {
                src: "assets/images/social/post-lunch.jpg",
                alt: "A colorful bowl of fresh vegetables and grains"
            },
            engagement: {
                likes: { count: 24 },
                comments: { count: 8 }
            }
        }),
        createPost({
            id: "sample-amir-garden",
            author: {
                name: "Amir Khan",
                avatarUrl: "assets/images/social/avatar-amir.jpg"
            },
            text: "The community garden is finally in bloom. Big thanks to everyone who helped plant it this spring. Drop by if you’re in the neighborhood.",
            createdAt: new Date(sampleTime - 24 * 60 * 60 * 1000).toISOString(),
            media: {
                src: "assets/images/social/post-garden.jpg",
                alt: "Colorful tulips blooming in a community garden"
            },
            engagement: {
                likes: { count: 41 },
                comments: { count: 12 }
            }
        })
    );

    function persistPosts() {
        const savedPosts = posts
            .filter((post) => post.ownerId)
            .map((post) => ({
                id: post.id,
                ownerId: post.ownerId,
                author: {
                    name: post.author.name,
                    avatarUrl: post.author.avatarUrl,
                    initials: post.author.initials
                },
                audience: post.audience,
                text: post.text,
                sharedPostId: post.sharedPostId,
                createdAt: post.createdAt,
                editedAt: post.editedAt,
                media: post.media.map((item) => ({
                    id: item.id,
                    type: item.type,
                    alt: item.alt,
                    name: item.name,
                    sizeBytes: item.sizeBytes,
                    mimeType: item.mimeType,
                    available: false
                })),
                engagement: {
                    ...post.engagement,
                    likes: {
                        count: post.engagement.likes.baseCount,
                        baseCount: post.engagement.likes.baseCount
                    },
                    comments: {
                        count: post.engagement.comments.baseCount,
                        baseCount: post.engagement.comments.baseCount
                    },
                    shares: {
                        count: post.engagement.shares.baseCount,
                        baseCount: post.engagement.shares.baseCount
                    },
                    bookmarks: {
                        userIds: []
                    },
                    reactions: REACTION_TYPES.reduce((items, type) => {
                        const reaction = post.engagement.reactions[type];
                        items[type] = {
                            count: reaction.baseCount,
                            baseCount: reaction.baseCount
                        };
                        return items;
                    }, {})
                }
            }));
        const savedLikes = posts
            .filter((post) => post.engagement.likes.userIds.length)
            .map((post) => ({
                postId: post.id,
                userIds: post.engagement.likes.userIds.slice()
            }));
        const savedComments = posts
            .filter((post) => post.engagement.comments.items.length)
            .map((post) => ({
                postId: post.id,
                comments: post.engagement.comments.items.map((comment) => ({
                    id: comment.id,
                    userId: comment.userId,
                    authorName: comment.authorName,
                    text: comment.text,
                    createdAt: comment.createdAt,
                    editedAt: comment.editedAt
                }))
            }));
        const savedBookmarks = posts
            .filter((post) => post.engagement.bookmarks.userIds.length)
            .map((post) => ({
                postId: post.id,
                userIds: post.engagement.bookmarks.userIds.slice()
            }));
        const savedReactions = posts.reduce((entries, post) => {
            const selections = [];
            REACTION_TYPES.forEach((type) => {
                post.engagement.reactions[type].userIds.forEach((userId) => {
                    selections.push({ userId, type });
                });
            });
            if (selections.length) {
                entries.push({ postId: post.id, reactions: selections });
            }
            return entries;
        }, []);

        let persisted = false;
        try {
            window.localStorage.setItem(
                POSTS_STORAGE_KEY,
                JSON.stringify({
                    version: POSTS_STORAGE_VERSION,
                    posts: savedPosts,
                    interactions: {
                        likes: savedLikes,
                        comments: savedComments,
                        bookmarks: savedBookmarks,
                        reactions: savedReactions,
                        notifications: notifications.map((notification) => ({
                            ...notification
                        }))
                    }
                })
            );
            persistenceWarning = "";
            persisted = true;
        } catch (error) {
            persistenceWarning =
                "Changes are shown, but could not be saved in this browser.";
        }

        window.dispatchEvent(new CustomEvent("rajabsphere:posts-updated", {
            detail: { persisted }
        }));
        return persisted;
    }

    function clearCorruptStorage() {
        try {
            window.localStorage.removeItem(POSTS_STORAGE_KEY);
        } catch (error) {
            persistenceWarning =
                "Saved post data is invalid and browser storage could not be cleared.";
        }
    }

    function loadPersistedPosts() {
        let serializedPosts;
        try {
            serializedPosts = window.localStorage.getItem(POSTS_STORAGE_KEY);
        } catch (error) {
            persistenceWarning =
                "Saved posts are unavailable because browser storage could not be accessed.";
            return;
        }

        if (!serializedPosts) {
            return;
        }

        let savedData;
        try {
            savedData = JSON.parse(serializedPosts);
        } catch (error) {
            persistenceWarning =
                "Saved post data was corrupted and has been discarded.";
            clearCorruptStorage();
            return;
        }

        if (
            !savedData
            || savedData.version !== POSTS_STORAGE_VERSION
            || !Array.isArray(savedData.posts)
        ) {
            persistenceWarning =
                "Saved post data was invalid and has been discarded.";
            clearCorruptStorage();
            return;
        }

        const knownIds = new Set(posts.map((post) => post.id));
        const knownShares = new Set(posts
            .filter((post) => post.sharedPostId)
            .map((post) => JSON.stringify([post.ownerId, post.sharedPostId])));
        let skippedPosts = 0;
        let skippedAttachments = 0;
        let skippedLikes = false;
        let skippedComments = false;
        let skippedBookmarks = false;
        let skippedReactions = false;
        let skippedNotifications = false;

        savedData.posts.forEach((savedPost) => {
            if (
                !savedPost
                || typeof savedPost.id !== "string"
                || !savedPost.id.trim()
                || knownIds.has(savedPost.id)
                || typeof savedPost.ownerId !== "string"
                || !savedPost.ownerId
                || (savedPost.sharedPostId !== undefined
                    && savedPost.sharedPostId !== null
                    && (typeof savedPost.sharedPostId !== "string"
                        || !savedPost.sharedPostId.trim()
                        || savedPost.sharedPostId === savedPost.id))
                || (typeof savedPost.sharedPostId === "string"
                    && knownShares.has(JSON.stringify([
                        savedPost.ownerId,
                        savedPost.sharedPostId
                    ])))
                || !savedPost.author
                || typeof savedPost.author.name !== "string"
                || typeof savedPost.text !== "string"
                || typeof savedPost.createdAt !== "string"
                || !Number.isFinite(Date.parse(savedPost.createdAt))
                || (savedPost.editedAt !== null
                    && savedPost.editedAt !== undefined
                    && !Number.isFinite(Date.parse(savedPost.editedAt)))
                || (savedPost.media !== undefined
                    && !Array.isArray(savedPost.media))
            ) {
                skippedPosts += 1;
                return;
            }

            const media = (savedPost.media || []).reduce((validMedia, item) => {
                if (
                    !item
                    || (item.type !== "image" && item.type !== "video")
                    || !Number.isFinite(item.sizeBytes)
                    || item.sizeBytes < 0
                ) {
                    skippedAttachments += 1;
                    return validMedia;
                }

                validMedia.push({
                    id: typeof item.id === "string" ? item.id : "",
                    type: item.type,
                    src: "",
                    alt: typeof item.alt === "string" ? item.alt : "",
                    name: typeof item.name === "string" ? item.name : "",
                    sizeBytes: item.sizeBytes,
                    mimeType: typeof item.mimeType === "string"
                        ? item.mimeType
                        : "",
                    available: false
                });
                return validMedia;
            }, []);

            const restoredPost = createPost({
                ...savedPost,
                media
            });
            posts.push(restoredPost);
            knownIds.add(restoredPost.id);
            if (restoredPost.sharedPostId) {
                knownShares.add(JSON.stringify([
                    restoredPost.ownerId,
                    restoredPost.sharedPostId
                ]));
            }
        });

        if (savedData.interactions !== undefined) {
            const interactions = savedData.interactions;
            if (
                !interactions
                || typeof interactions !== "object"
                || Array.isArray(interactions)
            ) {
                skippedLikes = true;
                skippedComments = true;
                skippedBookmarks = true;
                skippedReactions = true;
                skippedNotifications = true;
            } else {
                if (interactions.likes !== undefined) {
                    if (!Array.isArray(interactions.likes)) {
                        skippedLikes = true;
                    } else {
                        const seenPostIds = new Set();
                        interactions.likes.forEach((entry) => {
                            if (
                                !entry
                                || typeof entry.postId !== "string"
                                || !entry.postId
                                || !Array.isArray(entry.userIds)
                                || seenPostIds.has(entry.postId)
                            ) {
                                skippedLikes = true;
                                return;
                            }

                            seenPostIds.add(entry.postId);
                            const post = getPostById(entry.postId);
                            if (!post) {
                                skippedLikes = true;
                                return;
                            }

                            const userIds = new Set();
                            entry.userIds.forEach((userId) => {
                                if (
                                    typeof userId !== "string"
                                    || !userId.trim()
                                    || userIds.has(userId)
                                ) {
                                    skippedLikes = true;
                                    return;
                                }
                                userIds.add(userId);
                            });

                            post.engagement.likes.userIds =
                                Array.from(userIds);
                            post.engagement.likes.count =
                                post.engagement.likes.baseCount
                                + userIds.size;
                        });
                    }
                }

                if (interactions.comments !== undefined) {
                    if (!Array.isArray(interactions.comments)) {
                        skippedComments = true;
                    } else {
                        const seenPostIds = new Set();
                        const seenCommentIds = new Set();
                        const seenCommentContent = new Set();

                        interactions.comments.forEach((entry) => {
                            if (
                                !entry
                                || typeof entry.postId !== "string"
                                || !entry.postId
                                || !Array.isArray(entry.comments)
                                || seenPostIds.has(entry.postId)
                            ) {
                                skippedComments = true;
                                return;
                            }

                            seenPostIds.add(entry.postId);
                            const post = getPostById(entry.postId);
                            if (!post) {
                                skippedComments = true;
                                return;
                            }

                            const restoredComments = [];
                            entry.comments.forEach((comment) => {
                                if (
                                    !comment
                                    || typeof comment.id !== "string"
                                    || !comment.id.trim()
                                    || typeof comment.userId !== "string"
                                    || !comment.userId.trim()
                                    || typeof comment.authorName !== "string"
                                    || !comment.authorName.trim()
                                    || typeof comment.text !== "string"
                                    || !comment.text.trim()
                                    || typeof comment.createdAt !== "string"
                                    || !Number.isFinite(
                                        Date.parse(comment.createdAt)
                                    )
                                    || (comment.editedAt !== null
                                        && comment.editedAt !== undefined
                                        && !Number.isFinite(
                                            Date.parse(comment.editedAt)
                                        ))
                                    || seenCommentIds.has(comment.id)
                                ) {
                                    skippedComments = true;
                                    return;
                                }

                                const text = comment.text.trim();
                                const contentKey = JSON.stringify([
                                    entry.postId,
                                    comment.userId,
                                    text
                                ]);
                                if (seenCommentContent.has(contentKey)) {
                                    skippedComments = true;
                                    return;
                                }

                                seenCommentIds.add(comment.id);
                                seenCommentContent.add(contentKey);
                                restoredComments.push({
                                    id: comment.id,
                                    userId: comment.userId,
                                    authorName: comment.authorName.trim(),
                                    text,
                                    createdAt: comment.createdAt,
                                    editedAt: comment.editedAt || null
                                });
                            });

                            post.engagement.comments.items =
                                restoredComments;
                            post.engagement.comments.count =
                                post.engagement.comments.baseCount
                                + restoredComments.length;
                        });
                    }
                }

                if (interactions.bookmarks !== undefined) {
                    if (!Array.isArray(interactions.bookmarks)) {
                        skippedBookmarks = true;
                    } else {
                        const seenPostIds = new Set();
                        interactions.bookmarks.forEach((entry) => {
                            if (
                                !entry
                                || typeof entry.postId !== "string"
                                || !entry.postId
                                || !Array.isArray(entry.userIds)
                                || seenPostIds.has(entry.postId)
                            ) {
                                skippedBookmarks = true;
                                return;
                            }

                            seenPostIds.add(entry.postId);
                            const post = getPostById(entry.postId);
                            if (!post) {
                                skippedBookmarks = true;
                                return;
                            }

                            const userIds = new Set();
                            entry.userIds.forEach((userId) => {
                                if (
                                    typeof userId !== "string"
                                    || !userId.trim()
                                    || userIds.has(userId)
                                ) {
                                    skippedBookmarks = true;
                                    return;
                                }
                                userIds.add(userId);
                            });

                            post.engagement.bookmarks.userIds =
                                Array.from(userIds);
                        });
                    }
                }

                if (interactions.reactions !== undefined) {
                    if (!Array.isArray(interactions.reactions)) {
                        skippedReactions = true;
                    } else {
                        const seenPostIds = new Set();
                        interactions.reactions.forEach((entry) => {
                            if (
                                !entry
                                || typeof entry.postId !== "string"
                                || !entry.postId
                                || !Array.isArray(entry.reactions)
                                || seenPostIds.has(entry.postId)
                            ) {
                                skippedReactions = true;
                                return;
                            }

                            seenPostIds.add(entry.postId);
                            const post = getPostById(entry.postId);
                            if (!post) {
                                skippedReactions = true;
                                return;
                            }

                            const seenUserIds = new Set();
                            entry.reactions.forEach((selection) => {
                                if (
                                    !selection
                                    || typeof selection.userId !== "string"
                                    || !selection.userId.trim()
                                    || !REACTION_TYPES.includes(selection.type)
                                    || seenUserIds.has(selection.userId)
                                ) {
                                    skippedReactions = true;
                                    return;
                                }

                                seenUserIds.add(selection.userId);
                                const likeIndex =
                                    post.engagement.likes.userIds.indexOf(
                                        selection.userId
                                    );
                                if (likeIndex !== -1) {
                                    post.engagement.likes.userIds.splice(
                                        likeIndex,
                                        1
                                    );
                                    post.engagement.likes.count =
                                        post.engagement.likes.baseCount
                                        + post.engagement.likes.userIds.length;
                                    skippedReactions = true;
                                }

                                const reaction =
                                    post.engagement.reactions[selection.type];
                                reaction.userIds.push(selection.userId);
                                reaction.count =
                                    reaction.baseCount + reaction.userIds.length;
                            });
                        });
                    }
                }

                if (interactions.notifications !== undefined) {
                    if (!Array.isArray(interactions.notifications)) {
                        skippedNotifications = true;
                    } else {
                        const seenNotificationIds = new Set();
                        const seenNotificationKeys = new Set();
                        interactions.notifications.forEach((savedNotification) => {
                            if (
                                !savedNotification
                                || typeof savedNotification.id !== "string"
                                || !savedNotification.id.trim()
                                || seenNotificationIds.has(savedNotification.id)
                                || typeof savedNotification.recipientId !== "string"
                                || !savedNotification.recipientId.trim()
                                || typeof savedNotification.senderId !== "string"
                                || !savedNotification.senderId.trim()
                                || savedNotification.recipientId === savedNotification.senderId
                                || typeof savedNotification.senderName !== "string"
                                || !savedNotification.senderName.trim()
                                || typeof savedNotification.postId !== "string"
                                || !savedNotification.postId.trim()
                                || !NOTIFICATION_TYPES.includes(savedNotification.type)
                                || typeof savedNotification.createdAt !== "string"
                                || !Number.isFinite(Date.parse(savedNotification.createdAt))
                                || (savedNotification.readAt !== null
                                    && savedNotification.readAt !== undefined
                                    && (typeof savedNotification.readAt !== "string"
                                        || !Number.isFinite(Date.parse(savedNotification.readAt))))
                            ) {
                                skippedNotifications = true;
                                return;
                            }

                            const post = getPostById(savedNotification.postId);
                            const isLike = savedNotification.type === "like"
                                && savedNotification.reactionType === "like";
                            const isReaction = savedNotification.type === "reaction"
                                && REACTION_TYPES.includes(savedNotification.reactionType);
                            const isComment = savedNotification.type === "comment"
                                && typeof savedNotification.activityId === "string"
                                && post
                                && post.engagement.comments.items.some((comment) => (
                                    comment.id === savedNotification.activityId
                                    && comment.userId === savedNotification.senderId
                                ));
                            const sharedPost = savedNotification.type === "share"
                                ? getPostById(savedNotification.activityId)
                                : null;
                            const isShare = savedNotification.type === "share"
                                && typeof savedNotification.activityId === "string"
                                && sharedPost
                                && sharedPost.ownerId === savedNotification.senderId
                                && sharedPost.sharedPostId === savedNotification.postId;

                            if (
                                !post
                                || post.ownerId !== savedNotification.recipientId
                                || !(isLike || isReaction || isComment || isShare)
                            ) {
                                skippedNotifications = true;
                                return;
                            }

                            const notificationKey = isLike || isReaction
                                ? JSON.stringify([
                                    savedNotification.recipientId,
                                    savedNotification.postId,
                                    savedNotification.senderId,
                                    "reaction"
                                ])
                                : JSON.stringify([
                                    savedNotification.recipientId,
                                    savedNotification.postId,
                                    savedNotification.senderId,
                                    savedNotification.type,
                                    savedNotification.activityId
                                ]);
                            if (seenNotificationKeys.has(notificationKey)) {
                                skippedNotifications = true;
                                return;
                            }

                            seenNotificationIds.add(savedNotification.id);
                            seenNotificationKeys.add(notificationKey);
                            notificationSequence += 1;
                            notifications.push({
                                id: savedNotification.id,
                                recipientId: savedNotification.recipientId,
                                senderId: savedNotification.senderId,
                                senderName: savedNotification.senderName.trim(),
                                postId: savedNotification.postId,
                                type: savedNotification.type,
                                activityId: savedNotification.activityId || null,
                                reactionType: savedNotification.reactionType || null,
                                createdAt: savedNotification.createdAt,
                                readAt: savedNotification.readAt || null
                            });
                        });
                    }
                }
            }
        }

        if (
            skippedPosts
            || skippedAttachments
            || skippedLikes
            || skippedComments
            || skippedBookmarks
            || skippedReactions
            || skippedNotifications
        ) {
            persistenceWarning =
                "Some saved post, attachment, interaction, or notification data was skipped because it was invalid.";
            const warning = persistenceWarning;
            if (persistPosts()) {
                persistenceWarning = warning;
            }
        }
    }

    loadPersistedPosts();
    recalculateShareCounts();

    function addPost(post) {
        if (!post || posts.some((existingPost) => existingPost.id === post.id)) {
            throw new Error("A post with this ID already exists or is invalid.");
        }

        posts.push(post);
        recalculateShareCounts();
        persistPosts();
    }

    function getPostById(postId) {
        return posts.find((post) => post.id === postId) || null;
    }

    function getOriginalPost(postId) {
        let post = getPostById(postId);
        const visitedIds = new Set();

        while (post && post.sharedPostId) {
            if (visitedIds.has(post.id)) {
                return null;
            }
            visitedIds.add(post.id);
            post = getPostById(post.sharedPostId);
        }

        return post;
    }

    function recalculateShareCounts() {
        const shareCounts = new Map(
            posts.map((post) => [
                post.id,
                post.engagement.shares.baseCount
            ])
        );

        posts.forEach((post) => {
            if (post.sharedPostId && shareCounts.has(post.sharedPostId)) {
                shareCounts.set(
                    post.sharedPostId,
                    shareCounts.get(post.sharedPostId) + 1
                );
            }
        });

        posts.forEach((post) => {
            post.engagement.shares.count = shareCounts.get(post.id);
        });
    }

    function sharePost(postId, userId, authorName) {
        if (typeof userId !== "string" || !userId.trim()) {
            return { success: false, reason: "unauthenticated" };
        }

        const originalPost = getOriginalPost(postId);
        if (!originalPost) {
            return { success: false, reason: "original-not-found" };
        }

        const alreadyShared = posts.some((post) => {
            if (
                post.ownerId !== userId
                || !post.sharedPostId
            ) {
                return false;
            }

            const existingOriginal = getOriginalPost(post.id);
            return existingOriginal
                && existingOriginal.id === originalPost.id;
        });
        if (alreadyShared) {
            return { success: false, reason: "duplicate" };
        }

        const sharedPost = createPost({
            ownerId: userId,
            author: {
                name: typeof authorName === "string" && authorName.trim()
                    ? authorName.trim()
                    : "Rajab Ahmed"
            },
            text: "",
            sharedPostId: originalPost.id
        });
        posts.push(sharedPost);
        recalculateShareCounts();
        addNotification(originalPost, userId, sharedPost.author.name, "share", {
            activityId: sharedPost.id
        });

        const persisted = persistPosts();
        return { success: true, post: sharedPost, originalPost, persisted };
    }

    function getUserReaction(postId, userId) {
        const post = getPostById(postId);
        if (!post || typeof userId !== "string" || !userId.trim()) {
            return null;
        }

        if (post.engagement.likes.userIds.includes(userId)) {
            return "like";
        }

        const selectedReaction = REACTION_TYPES.find((type) => (
            post.engagement.reactions[type].userIds.includes(userId)
        ));
        return selectedReaction || null;
    }

    function toggleReaction(postId, userId, reactionType, senderName) {
        const post = getPostById(postId);
        if (!post) {
            return { success: false, reason: "not-found" };
        }

        if (typeof userId !== "string" || !userId.trim()) {
            return { success: false, reason: "unauthenticated" };
        }

        if (reactionType !== "like" && !REACTION_TYPES.includes(reactionType)) {
            return { success: false, reason: "invalid" };
        }

        const previousReaction = getUserReaction(postId, userId);
        const reaction = previousReaction === reactionType
            ? null
            : reactionType;
        if (previousReaction === "like") {
            const userIndex = post.engagement.likes.userIds.indexOf(userId);
            post.engagement.likes.userIds.splice(userIndex, 1);
            post.engagement.likes.count =
                post.engagement.likes.baseCount
                + post.engagement.likes.userIds.length;
        } else if (previousReaction) {
            const previous = post.engagement.reactions[previousReaction];
            const userIndex = previous.userIds.indexOf(userId);
            previous.userIds.splice(userIndex, 1);
            previous.count = previous.baseCount + previous.userIds.length;
        }

        if (reaction === "like") {
            post.engagement.likes.userIds.push(userId);
            post.engagement.likes.count =
                post.engagement.likes.baseCount
                + post.engagement.likes.userIds.length;
        } else if (reaction) {
            const selected = post.engagement.reactions[reaction];
            selected.userIds.push(userId);
            selected.count = selected.baseCount + selected.userIds.length;
        }

        if (
            previousReaction !== reaction
            && post.ownerId
            && post.ownerId !== userId
        ) {
            removeNotifications((notification) => (
                notification.recipientId === post.ownerId
                && notification.senderId === userId
                && notification.postId === post.id
                && (notification.type === "like"
                    || notification.type === "reaction")
            ));
            if (reaction) {
                addNotification(
                    post,
                    userId,
                    senderName,
                    reaction === "like" ? "like" : "reaction",
                    { reactionType: reaction }
                );
            }
        }

        const persisted = persistPosts();
        return {
            success: true,
            post,
            reaction,
            previousReaction,
            persisted
        };
    }

    function toggleLike(postId, userId, senderName) {
        const result = toggleReaction(postId, userId, "like", senderName);
        if (!result.success) {
            return result;
        }

        return {
            ...result,
            liked: result.reaction === "like"
        };
    }

    function toggleBookmark(postId, userId) {
        const post = getPostById(postId);
        if (!post) {
            return { success: false, reason: "not-found" };
        }

        if (typeof userId !== "string" || !userId.trim()) {
            return { success: false, reason: "unauthenticated" };
        }

        const userIndex = post.engagement.bookmarks.userIds.indexOf(userId);
        const saved = userIndex === -1;
        if (saved) {
            post.engagement.bookmarks.userIds.push(userId);
        } else {
            post.engagement.bookmarks.userIds.splice(userIndex, 1);
        }

        const persisted = persistPosts();
        return { success: true, post, saved, persisted };
    }

    function getSavedPosts(userId) {
        if (typeof userId !== "string" || !userId.trim()) {
            return [];
        }

        return getPosts().filter((post) => (
            post.engagement.bookmarks.userIds.includes(userId)
        ));
    }

    function createCommentId() {
        let id;
        do {
            commentSequence += 1;
            id = `comment-${Date.now()}-${commentSequence}`;
        } while (posts.some((post) => (
            post.engagement.comments.items.some((comment) => comment.id === id)
        )));

        return id;
    }

    function addComment(postId, userId, authorName, text) {
        const post = getPostById(postId);
        if (!post) {
            return { success: false, reason: "not-found" };
        }

        if (typeof userId !== "string" || !userId.trim()) {
            return { success: false, reason: "unauthenticated" };
        }

        const normalizedText = typeof text === "string" ? text.trim() : "";
        if (!normalizedText) {
            return { success: false, reason: "invalid" };
        }

        if (post.engagement.comments.items.some((comment) => (
            comment.userId === userId && comment.text === normalizedText
        ))) {
            return { success: false, reason: "duplicate" };
        }

        const comment = {
            id: createCommentId(),
            userId,
            authorName: typeof authorName === "string" && authorName.trim()
                ? authorName.trim()
                : "Rajab Ahmed",
            text: normalizedText,
            createdAt: new Date().toISOString(),
            editedAt: null
        };
        post.engagement.comments.items.push(comment);
        post.engagement.comments.count =
            post.engagement.comments.baseCount
            + post.engagement.comments.items.length;

        addNotification(post, userId, comment.authorName, "comment", {
            activityId: comment.id
        });
        const persisted = persistPosts();
        return { success: true, post, comment, persisted };
    }

    function updateComment(postId, commentId, userId, text) {
        const post = getPostById(postId);
        if (!post) {
            return { success: false, reason: "not-found" };
        }

        if (typeof userId !== "string" || !userId.trim()) {
            return { success: false, reason: "unauthenticated" };
        }

        const comment = post.engagement.comments.items.find(
            (item) => item.id === commentId
        );
        if (!comment) {
            return { success: false, reason: "not-found" };
        }

        if (comment.userId !== userId) {
            return { success: false, reason: "forbidden" };
        }

        const normalizedText = typeof text === "string" ? text.trim() : "";
        if (!normalizedText) {
            return { success: false, reason: "invalid" };
        }

        const duplicate = post.engagement.comments.items.some((item) => (
            item.id !== commentId
            && item.userId === userId
            && item.text === normalizedText
        ));
        if (duplicate) {
            return { success: false, reason: "duplicate" };
        }

        if (comment.text === normalizedText) {
            return { success: true, post, comment, persisted: true };
        }

        comment.text = normalizedText;
        comment.editedAt = new Date().toISOString();
        const persisted = persistPosts();
        return { success: true, post, comment, persisted };
    }

    function deleteComment(postId, commentId, userId) {
        const post = getPostById(postId);
        if (!post) {
            return { success: false, reason: "not-found" };
        }

        if (typeof userId !== "string" || !userId.trim()) {
            return { success: false, reason: "unauthenticated" };
        }

        const commentIndex = post.engagement.comments.items.findIndex(
            (item) => item.id === commentId
        );
        if (commentIndex === -1) {
            return { success: false, reason: "not-found" };
        }

        if (post.engagement.comments.items[commentIndex].userId !== userId) {
            return { success: false, reason: "forbidden" };
        }

        const [comment] = post.engagement.comments.items.splice(commentIndex, 1);
        removeNotifications((notification) => (
            notification.type === "comment"
            && notification.postId === post.id
            && notification.activityId === comment.id
        ));
        post.engagement.comments.count =
            post.engagement.comments.baseCount
            + post.engagement.comments.items.length;

        const persisted = persistPosts();
        return { success: true, post, comment, persisted };
    }

    function updatePost(postId, ownerId, changes) {
        const post = getPostById(postId);
        if (!post) {
            return { success: false, reason: "not-found" };
        }

        if (!ownerId || post.ownerId !== ownerId) {
            return { success: false, reason: "forbidden" };
        }

        if (post.sharedPostId) {
            return { success: false, reason: "shared-post" };
        }

        if (!changes || typeof changes.text !== "string") {
            return { success: false, reason: "invalid" };
        }
        if (
            changes.audience !== undefined
            && !POST_AUDIENCES.includes(changes.audience)
        ) {
            return { success: false, reason: "invalid" };
        }

        post.text = changes.text;
        if (changes.audience !== undefined) {
            post.audience = changes.audience;
        }
        if (Array.isArray(changes.media)) {
            post.media = changes.media.map(normalizeMedia);
        }
        post.editedAt = new Date().toISOString();
        persistPosts();

        return { success: true, post };
    }

    function deletePost(postId, ownerId) {
        const postIndex = posts.findIndex((post) => post.id === postId);
        if (postIndex === -1) {
            return { success: false, reason: "not-found" };
        }

        if (!ownerId || posts[postIndex].ownerId !== ownerId) {
            return { success: false, reason: "forbidden" };
        }

        const deletedPost = posts.splice(postIndex, 1)[0];
        removeNotifications((notification) => (
            notification.postId === deletedPost.id
            || notification.activityId === deletedPost.id
        ));
        recalculateShareCounts();
        persistPosts();

        return {
            success: true,
            post: deletedPost
        };
    }

    function getPosts() {
        return posts
            .map((post, index) => ({ post, index }))
            .sort((first, second) => {
                const byCreationTime =
                    Date.parse(second.post.createdAt)
                    - Date.parse(first.post.createdAt);
                return byCreationTime || second.index - first.index;
            })
            .map((entry) => entry.post);
    }

    function getNotifications(userId) {
        if (typeof userId !== "string" || !userId.trim()) {
            return [];
        }

        return notifications
            .filter((notification) => notification.recipientId === userId)
            .map((notification, index) => ({ notification, index }))
            .sort((first, second) => {
                const timestampDifference =
                    Date.parse(second.notification.createdAt)
                    - Date.parse(first.notification.createdAt);
                return timestampDifference || second.index - first.index;
            })
            .map(({ notification }) => ({ ...notification }));
    }

    function markNotificationRead(notificationId, userId) {
        const notification = notifications.find((item) => (
            item.id === notificationId
            && item.recipientId === userId
        ));
        if (!notification) {
            return { success: false, reason: "not-found" };
        }

        if (notification.readAt) {
            return { success: true, notification: { ...notification }, persisted: true };
        }

        notification.readAt = new Date().toISOString();
        const persisted = persistPosts();
        return {
            success: true,
            notification: { ...notification },
            persisted
        };
    }

    function markAllNotificationsRead(userId) {
        if (typeof userId !== "string" || !userId.trim()) {
            return { success: false, reason: "unauthenticated" };
        }

        const readAt = new Date().toISOString();
        let changed = false;
        notifications.forEach((notification) => {
            if (
                notification.recipientId === userId
                && !notification.readAt
            ) {
                notification.readAt = readAt;
                changed = true;
            }
        });

        const persisted = changed ? persistPosts() : true;
        return { success: true, persisted };
    }

    window.RajabSpherePostStore = Object.freeze({
        createPost,
        addPost,
        getPosts,
        getPostById,
        getOriginalPost,
        toggleLike,
        toggleReaction,
        getUserReaction,
        toggleBookmark,
        getSavedPosts,
        sharePost,
        addComment,
        updateComment,
        deleteComment,
        getNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        updatePost,
        deletePost,
        getPersistenceWarning() {
            return persistenceWarning;
        }
    });
})();
