# Security

## Reporting a problem

Please don't open a public issue. On this repository's **Security** tab, choose **Report a vulnerability**. Say what you found, how to reproduce it and what it could lead to. Leave out real keys and customer data.

Fixes go into the latest version. There are no older supported versions yet.

## How the app is meant to run

Loopy Studio is for one person on their own computer. It listens on 127.0.0.1 and has no login: anyone who can reach the port can use it. Don't put it on a public server or behind a tunnel.

- Keys are kept in `.env.local`, and Meta and Shopify tokens in the local database. Both are plain files that only your user account can read. They are not encrypted.
- Pages the app publishes, and pages you clone, run in a sandbox without access to the app.
- Text from web pages, reviews and imported files reaches the AI. A page can try to steer the agent. The app asks you before a chat tool makes images or video, schedules a task, saves a memory, or opens a web address that appears neither in your messages nor in a page or result it read (your own website is always fine). Read the question before you say yes. A scheduled task was agreed to when you saved it, so its paid steps run without asking again, inside the daily budget. Research, drafts and plans use your AI service without asking.
- Outside links are only opened on public addresses, including redirects and everything a page loads while the app takes its picture. Reference videos from sites such as YouTube are downloaded by yt-dlp, limited to sites it knows.
