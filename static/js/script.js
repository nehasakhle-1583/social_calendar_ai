const $ = id => document.getElementById(id);

let posts = [];
let saved = [];
let history = [];

let settings = null;
let busy = false;
let connected = false;
let token = "";


// API connection

async function api(url, method = "GET", body = null) {

    const options = {

        method: method,

        headers: {

            "Content-Type": "application/json",

            "Authorization": `Bearer ${token}`

        }

    };

    if (body !== null) {

        options.body = JSON.stringify(body);

    }

    const response = await fetch(url, options);

    const data = await response.json();

    if (!response.ok) {

        throw new Error(
            data.error || "Request failed."
        );

    }

    return data;

}


// Connect guest session

async function connectGuest() {

    try {

        const refreshToken = sessionStorage.getItem(
            "socialGuestRefresh"
        );

        const data = await api(
            "/api/guest",
            "POST",
            {
                refresh_token: refreshToken
            }
        );

        token = data.token;

        sessionStorage.setItem(
            "socialGuestRefresh",
            data.refresh_token
        );

        await refreshCloud();

        connected = true;

        $("connectionStatus").textContent =
            "● Supabase Connected";

        $("generate").disabled = false;

        status("Database connected successfully.");

    } catch (error) {

        connected = false;

        $("connectionStatus").textContent =
            "● Connection Failed";

        $("generate").disabled = true;

        status(error.message, true);

    }

}


// Load database records

async function refreshCloud() {

    const savedData = await api("/api/saved");

    const historyData = await api("/api/history");

    saved = savedData.posts;

    history = historyData.history;

    render();

}


// Status message

function status(message, error = false) {

    $("status").textContent = message;

    $("status").classList.toggle(
        "error",
        error
    );

}


// Create HTML elements

function node(tag, text, cls) {

    const el = document.createElement(tag);

    el.textContent = text;

    if (cls) {

        el.className = cls;

    }

    return el;

}


// Create buttons

function button(text, action, cls = "secondary") {

    const el = node("button", text, cls);

    el.type = "button";

    el.onclick = action;

    return el;

}


// Compare posts

function same(a, b) {

    return a.title === b.title &&
           a.date === b.date &&
           a.platform === b.platform;

}


// Save or remove post

async function toggleSave(post) {

    if (!connected) {

        alert("Database is not connected.");

        return;

    }

    try {

        const exists = saved.some(
            p => same(p, post)
        );

        await api(
            "/api/save",
            "POST",
            {
                post: post,
                status: !exists
            }
        );

        await refreshCloud();

    } catch (error) {

        alert(error.message);

    }

}


// Create post card

function card(post) {

    const el = node("article", "", "post");

    el.append(

        node(
            "div",
            `${post.date} · ${post.platform} · ${post.format} · ${post.time}`,
            "meta"
        ),

        node("h3", post.title),

        node("p", post.caption),

        node(
            "div",
            post.hashtags.join(" "),
            "tags"
        )

    );

    const actions = node("div", "", "actions");

    const copyButton = button(
        "Copy caption",
        async () => {

            try {

                await navigator.clipboard.writeText(

                    post.caption + "\n" +
                    post.hashtags.join(" ")

                );

                alert("Copied!");

            } catch {

                alert("Clipboard unavailable.");

            }

        }
    );

    const saveButton = button(

        saved.some(p => same(p, post))
            ? "♥ Remove saved"
            : "♡ Save post",

        async () => {

            saveButton.disabled = true;

            try {

                await toggleSave(post);

            } finally {

                saveButton.disabled = false;

            }

        }

    );

    actions.append(copyButton, saveButton);

    el.append(actions);

    return el;

}


// Render website content

function render() {

    $("posts").replaceChildren();

    $("calendar").replaceChildren();

    $("savedPosts").replaceChildren();

    $("historyList").replaceChildren();


    // Calendar posts

    posts.forEach((post, i) => {

        const el = card(post);

        el.id = `post-${i}`;

        $("posts").append(el);

        const day = button(

            "",

            () => el.scrollIntoView({
                behavior: "smooth"
            }),

            "day"

        );

        day.append(

            node("span", post.date),

            node("strong", post.format),

            node("span", post.title)

        );

        $("calendar").append(day);

    });


    // Saved posts

    saved.forEach(post => {

        $("savedPosts").append(card(post));

    });

    if (!saved.length) {

        $("savedPosts").append(

            node("p", "No saved posts yet.")

        );

    }


    // Calendar history

    history.forEach(entry => {

        const el = node(
            "div",
            "",
            "history-item"
        );

        el.append(

            node(
                "h3",
                entry.settings.niche
            ),

            node(
                "p",
                `${entry.settings.platform} · ${entry.posts.length} days · ${entry.settings.start}`
            ),

            button("View calendar", () => {

                if (busy) return;

                settings = entry.settings;

                posts = entry.posts;

                Object.keys(settings).forEach(key => {

                    if ($(key)) {

                        $(key).value = settings[key];

                    }

                });

                showPage("planner");

                showResults();

            })

        );

        $("historyList").append(el);

    });

    if (!history.length) {

        $("historyList").append(

            node("p", "No calendar history yet.")

        );

    }

}


// Display generated calendar

function showResults() {

    $("results").hidden = false;

    $("regen").hidden = false;

    render();

}


// Sidebar navigation

function showPage(page) {

    document.querySelectorAll(".page").forEach(el => {

        el.hidden = el.id !== page;

    });

    document.querySelectorAll("nav button").forEach(el => {

        el.classList.toggle(

            "active",

            el.dataset.page === page

        );

    });

}


// Generate content calendar

async function generate(regenerate = false) {

    if (busy || !connected) return;

    const next = regenerate && settings

        ? {...settings}

        : {

            niche: $("niche").value.trim(),

            platform: $("platform").value,

            tone: $("tone").value,

            days: Number($("days").value),

            start: $("start").value

        };

    if (!next.niche || !next.start) {

        status(
            "Enter a niche and start date.",
            true
        );

        return;

    }

    busy = true;

    $("generate").disabled = true;

    $("regen").disabled = true;

    status(

        regenerate

            ? "Regenerating your calendar..."

            : "Creating your content calendar..."

    );

    try {

        const data = await api(

            "/api/generate",

            "POST",

            {

                ...next,

                previous: regenerate

                    ? posts.map(p => p.title)

                    : []

            }

        );

        posts = data.posts;

        settings = next;

        showResults();

        await refreshCloud();

        status(
            `${posts.length} posts generated and saved successfully.`
        );

    } catch (error) {

        status(error.message, true);

    } finally {

        busy = false;

        $("generate").disabled = !connected;

        $("regen").disabled = !connected;

    }

}


// Form submission

$("form").onsubmit = event => {

    event.preventDefault();

    generate();

};


// Regenerate calendar

$("regen").onclick = () => {

    generate(true);

};


// Navigation buttons

document.querySelectorAll("nav button").forEach(el => {

    el.onclick = () => {

        showPage(el.dataset.page);

    };

});


// Clear history

$("clear").onclick = async () => {

    if (!connected) {

        alert("Database is not connected.");

        return;

    }

    if (!confirm("Clear calendar history?")) {

        return;

    }

    try {

        await api("/api/history", "DELETE");

        await refreshCloud();

        alert("History cleared successfully.");

    } catch (error) {

        alert(error.message);

    }

};


// Export CSV

$("download").onclick = () => {

    const quote = value => {

        let s = String(value);

        if (/^[\s]*[=+\-@\t\r]/.test(s)) {

            s = "'" + s;

        }

        return '"' + s.replaceAll('"', '""') + '"';

    };

    const rows = [

        [
            "Date",
            "Platform",
            "Format",
            "Title",
            "Caption",
            "Hashtags",
            "Suggested time"
        ],

        ...posts.map(p => [

            p.date,

            p.platform,

            p.format,

            p.title,

            p.caption,

            p.hashtags.join(" "),

            p.time

        ])

    ];

    const csv = rows.map(

        row => row.map(quote).join(",")

    ).join("\r\n");

    const blob = new Blob(

        ["\ufeff" + csv],

        {
            type: "text/csv;charset=utf-8"
        }

    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = "social-calendar.csv";

    link.click();

    setTimeout(

        () => URL.revokeObjectURL(url),

        1000

    );

};


// Set current date

const today = new Date();

$("start").value =

    `${today.getFullYear()}-` +

    `${String(today.getMonth() + 1).padStart(2, "0")}-` +

    `${String(today.getDate()).padStart(2, "0")}`;


// Initialize application

render();

connectGuest();