import express from "express";
import { createClient } from "redis";
import dotenv from "dotenv";
dotenv.config({ path: ".env" });

class Main {
    constructor() {
        this.app = express();
        this.port = process.env.PORT || 3000;
        this.redisClient = createClient();
        this.domain = process.env.DOMAIN || 'http://localhost:3000';
        this.app.use(express.urlencoded({ extended: true }));
        this.app.use(express.json());
    }

    async start() {
        await this.redisClient.connect();
        this.app.listen(this.port, () => {
            console.log(`Server started on port ${this.port} (${this.domain})`);
        });

        await this.initWebserver();
        this.redisClient.on('error', err => console.error('Redis error', err));
    }

    async generateShortUrl(originalUrl) {
        const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let shortUrl = '';
        for (let i = 0; i < 9; i++) {
            shortUrl += characters.charAt(Math.floor(Math.random() * characters.length));
        }
        await this.redisClient.set(shortUrl, originalUrl);
        return `${this.domain}/${shortUrl}`;
    }

    async getOriginalUrl(shortUrl) {
        return await this.redisClient.get(shortUrl);
    }

    async initWebserver() {

        this.app.get('/', (req, res) => {
            const html = '# URL Shortener\n Enter your URL to shorten it';
            const form = '<form action="/shorten" method="post">\n    <input type="url" name="url" placeholder="URL" required>\n    <button type="submit">Shorten</button>\n</form>';
            res.send(`${html}\n${form}`);
        })

        this.app.post("/shorten", async (req, res) => {
            const ourl = req.body.url;
            let successful = ''
            try {
                new URL(ourl)
                successful = ourl
            } catch (er) {
                try {
                    new URL(`http://${ourl}`)
                    successful = `http://${ourl}`
                } catch (er) {
                    try {
                        new URL(`https://${ourl}`)
                        successful = `https://${ourl}`
                    }
                    catch (er) {
                        return res.status(400).send('Invalid URL');
                    }
                }
            }
            const shortUrl = await this.generateShortUrl(successful);
            res.send(`Short URL: ${shortUrl}`);
        })
        this.app.get(`/:short`, async (req, res) => {
            const shortUrl = req.params.short;
            const originalUrl = await this.getOriginalUrl(shortUrl);
            if (originalUrl) {
                res.redirect(originalUrl);
            } else {
                res.status(404).send('URL not found');
            }
        })
    }
}

const server = new Main();
server.start();