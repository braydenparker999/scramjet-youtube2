const express = require("express");
const fetch = require("node-fetch");
const cheerio = require("cheerio");
const app = express();

app.get("/proxy", async (req, res) => {
    const url = req.query.url;
    if (!url) return res.status(400).send("No URL provided");

    // If it's a YouTube watch page, redirect to Invidious (public instance)
    if (url.includes("youtube.com/watch")) {
        const videoId = new URL(url).searchParams.get("v");
        if (videoId) {
            return res.redirect(`https://yewtu.be/watch?v=${videoId}`);
        }
    }

    try {
        const response = await fetch(url, {
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; rv:91.0) Gecko/20100101 Firefox/91.0" }
        });
        let contentType = response.headers.get("content-type") || "";

        // Only rewrite HTML pages, pass others through
        if (contentType.includes("text/html")) {
            let html = await response.text();
            const $ = cheerio.load(html);

            // Rewrite all links and resources to go through our proxy
            $("a[href]").each((i, el) => {
                const href = $(el).attr("href");
                if (href && !href.startsWith("#") && !href.startsWith("javascript:")) {
                    try {
                        const absolute = new URL(href, url).href;
                        $(el).attr("href", `/proxy?url=${encodeURIComponent(absolute)}`);
                    } catch (e) {}
                }
            });

            // Also rewrite images, scripts, styles (optional – can break some sites)
            $("img[src]").each((i, el) => {
                const src = $(el).attr("src");
                if (src && !src.startsWith("data:")) {
                    try {
                        const absolute = new URL(src, url).href;
                        $(el).attr("src", `/proxy?url=${encodeURIComponent(absolute)}`);
                    } catch (e) {}
                }
            });

            res.send($.html());
        } else {
            // For all other content (images, CSS, JS, videos) just pipe through
            res.set("Content-Type", contentType);
            response.body.pipe(res);
        }
    } catch (err) {
        res.status(500).send("Proxy error: " + err.message);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Proxy running on port " + PORT));
