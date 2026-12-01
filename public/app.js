const $ = s => document.querySelector(s);

let currentUser = null;

async function api(url, opts = {}) {
    let r = await fetch(url, {
        credentials: "same-origin",
        headers: {
            "Content-Type": "application/json",
            ...(opts.headers || {})
        },
        ...opts
    });

    let d = await r.json().catch(() => ({}));

    if (!r.ok) throw Error(d.message || "Request failed");

    return d;
}

function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[c]));
}

function setUser(u) {
    currentUser = u;

    if ($("#authPanel")) $("#authPanel").hidden = !!u;
    if ($("#composer")) $("#composer").hidden = !u;
    if ($("#logoutBtn")) $("#logoutBtn").hidden = !u;
    if ($("#profileLink")) $("#profileLink").hidden = !u;
    if ($("#sideProfile")) $("#sideProfile").hidden = !u;

    if ($("#sideName")) $("#sideName").textContent = u ? u.username : "Welcome!";
    if ($("#sideBio")) $("#sideBio").textContent = u?.bio || "A place to connect and share.";
    if ($("#followerCount")) $("#followerCount").textContent = u?.followers?.length || 0;
    if ($("#followingCount")) $("#followingCount").textContent = u?.following?.length || 0;
}

function render(posts, target = $("#feedList")) {
    if (!target) return;

    if (!posts.length) {
        target.innerHTML = '<div class="card">No posts yet. Be the first to post!</div>';
        return;
    }

    target.innerHTML = posts.map(p => `
        <article class="post" data-id="${esc(p._id)}">
            <div class="post-head">
                <div class="avatar">${esc((p.author?.username || "U").slice(0, 2).toUpperCase())}</div>
                <div>
                    <b>${esc(p.author?.username || "User")}</b><br>
                    <small>${new Date(p.createdAt).toLocaleString()}</small>
                </div>
            </div>

            <div class="post-content">${esc(p.content)}</div>

            <div class="post-actions">
                <button class="action-btn like-btn ${(p.likes || []).some(x => String(x) === String(currentUser?._id)) ? "liked" : ""}" data-id="${esc(p._id)}">
                    ♥ ${p.likes?.length || 0} Like
                </button>

                <button class="action-btn">
                    💬 ${(p.comments || []).length} Comments
                </button>
            </div>

            <div class="comments">
                ${(p.comments || []).map(c => `
                    <div class="comment">
                        <b>${esc(c.author?.username || "User")}</b> ${esc(c.content)}
                    </div>
                `).join("")}

                <form class="comment-form" data-id="${esc(p._id)}">
                    <input name="content" placeholder="Write a comment..." maxlength="500" required>
                    <button class="action-btn">Send</button>
                </form>
            </div>
        </article>
    `).join("");
}

async function feed() {
    let d = await api("/api/posts");
    render(d.posts);
}

async function auth(form, url) {
    try {
        let d = await api(url, {
            method: "POST",
            body: JSON.stringify(Object.fromEntries(new FormData(form)))
        });

        setUser(d.user);

        if ($("#authMessage")) {
            $("#authMessage").textContent = "Welcome, " + d.user.username + "!";
        }

        form.reset();
        await feed();

    } catch (e) {
        if ($("#authMessage")) {
            $("#authMessage").textContent = e.message;
        } else {
            alert(e.message);
        }
    }
}

document.addEventListener("DOMContentLoaded", async () => {

    if ($("#loginForm")) {
        $("#loginForm").onsubmit = e => {
            e.preventDefault();
            auth(e.target, "/api/auth/login");
        };
    }

    if ($("#registerForm")) {
        $("#registerForm").onsubmit = e => {
            e.preventDefault();
            auth(e.target, "/api/auth/register");
        };
    }

    if ($("#logoutBtn")) {
        $("#logoutBtn").onclick = async () => {
            await api("/api/auth/logout", { method: "POST" });
            location.href = "/";
        };
    }

    if ($("#postForm")) {
        $("#postForm").onsubmit = async e => {
            e.preventDefault();

            try {
                await api("/api/posts", {
                    method: "POST",
                    body: JSON.stringify({
                        content: new FormData(e.target).get("content")
                    })
                });

                e.target.reset();
                $("#postMessage").textContent = "Post published!";
                await feed();

            } catch (x) {
                $("#postMessage").textContent = x.message;
            }
        };
    }

    if ($("#feedList")) {

        $("#feedList").onclick = async e => {
            let b = e.target.closest(".like-btn");

            if (b) {
                try {
                    await api(`/api/posts/${b.dataset.id}/like`, {
                        method: "POST",
                        body: "{}"
                    });

                    await feed();

                } catch (x) {
                    alert(x.message);
                }
            }
        };

        $("#feedList").onsubmit = async e => {
            if (!e.target.matches(".comment-form")) return;

            e.preventDefault();

            try {
                await api(`/api/posts/${e.target.dataset.id}/comments`, {
                    method: "POST",
                    body: JSON.stringify({
                        content: new FormData(e.target).get("content")
                    })
                });

                await feed();

            } catch (x) {
                alert(x.message);
            }
        };
    }

    try {
        let d = await api("/api/auth/me");
        setUser(d.user);
    } catch {
        setUser(null);
    }

    if ($("#feedList")) {
        try {
            await feed();
        } catch (e) {
            $("#feedList").textContent = e.message;
        }
    }

    if ($("#profileForm")) {

        try {
            let d = await api("/api/auth/me");
            let u = d.user;

            currentUser = u;

            $("#profileName").textContent = u.username;
            $("#profileEmail").textContent = u.email;
            $("#profileForm").elements.bio.value = u.bio || "";
            $("#profileFollowers").textContent = u.followers.length;
            $("#profileFollowing").textContent = u.following.length;

            let posts = await api("/api/posts");

            render(
                posts.posts.filter(p => String(p.author?._id) === String(u._id)),
                $("#myPosts")
            );

        } catch {
            location.href = "/";
        }

        $("#profileForm").onsubmit = async e => {
            e.preventDefault();

            try {
                await api("/api/users/profile", {
                    method: "PUT",
                    body: JSON.stringify({
                        bio: e.target.elements.bio.value
                    })
                });

                $("#profileMessage").textContent = "Profile updated!";

            } catch (x) {
                $("#profileMessage").textContent = x.message;
            }
        };
    }
});