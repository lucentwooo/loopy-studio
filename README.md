# Loopy Studio

A free, open-source creative workspace for DTC brands. Chat with an agent that knows your products, make static ads and video ads, build landing pages, and launch to Meta, all from one app that runs on your own machine.

Made by [Loopy](https://www.tryloopy.io). Want this done for you by a team, with our in-house creative playbooks? **[Book a call](https://www.tryloopy.io)**.

> Early version (0.1). It works, and it will change. Please report problems in Issues.

![A chat asking for a yes and showing the cost before it makes images](docs/chat.jpg)

![The landing page builder with its templates](docs/pages.jpg)

## Requirements

Loopy Studio is built and tested on macOS. Linux mostly works (see the notes below). Windows is not supported.

- **Node.js 22.13 or newer.**
- **ffmpeg and ffprobe** for video and audio. On macOS: `brew install ffmpeg`.
- **whisper-cli and a Whisper model** for transcripts and captions. On macOS: `brew install whisper-cpp`, then `npm run setup:whisper` to download the model into `data/models/`. Set `LB_WHISPER_MODEL` to use a model you already have.
- **python3 with Pillow** for video ads and captions burned into videos. On macOS: `PIP_BREAK_SYSTEM_PACKAGES=1 python3 -m pip install --user pillow`. On Debian or Ubuntu: `sudo apt install python3-pil fonts-dejavu-core`.
- **Google Chrome** (or Chromium) for page screenshots and page reviews. On Linux, or if Chrome is somewhere unusual, set `LB_CHROME` to its full path.
- **zip** for downloads that bundle many files.
- Optional: **yt-dlp** to use TikTok or YouTube links as reference videos in the Director.
- Optional: **OpenCV** for the step that places your real product photo into videos: `npm run setup:cv`.

Linux notes: image conversion uses ffmpeg where macOS would use `sips`. Install Chrome or Chromium and set `LB_CHROME`. The `brew` commands above have apt or dnf equivalents.

## Run it

```bash
git clone https://github.com/lucentwooo/loopy-studio.git
cd loopy-studio
npm install
cp .env.example .env.local   # optional: settings and keys, or set them later in Settings → General
npm start                    # builds the app the first time, then http://127.0.0.1:48174
```

After pulling an update, run `npm install && npm run build` before `npm start`.

Open http://127.0.0.1:48174, add your brand, then connect an AI service. You can look around with no keys at all.

`npm run dev` runs the API with a hot-reloading UI on http://localhost:5173. `npm test` runs the tests.

## Connect your AI

Everything runs on your own accounts. Loopy Studio has no server of its own and never sees your logins.

**Chat, planning and copy** use an AI plan you already pay for. Pick one in **Settings → General → AI service**:

- **Claude Code** (Claude Pro or Max). Install [Claude Code](https://claude.com/claude-code), run `claude` once in a terminal and sign in.
- **Codex** (ChatGPT Plus or Pro). Run `npm i -g @openai/codex`, then `codex login` and choose Sign in with ChatGPT.
- **OpenRouter**, pay as you go: put `OPENROUTER_API_KEY` in Settings or `.env.local`.

Loopy Studio starts the official Claude Code or Codex app you installed, in read-only mode with its own tools turned off, and reads the answer. You sign in inside that app, never in Loopy Studio. Usage counts against your plan's normal limits. Auto (the default) uses the first one that's ready: Claude Code, then Codex, then OpenRouter.

**Images, video and voice** need a key from one pay-as-you-go service: [Revana](https://revana.si) (`REVANA_API_KEY`) or [KIE](https://kie.ai) (`KIE_API_KEY`). Add it in **Settings → General** or `.env.local`. With both saved, pick which one to use under **Images, video and voice**; Auto uses Revana.

`LB_DAILY_BUDGET_USD` (default 10) caps what Loopy Studio spends per day on your pay-as-you-go keys. In chat, the agent asks for a yes, with the estimated cost, before it makes images or video. Prices are estimates: your provider's bill is the final word, so set a limit there too.

## Your data and security

Your database, media and keys stay on your machine, in `data/` and `.env.local`. What you ask for is sent to the AI and media services you connect, and to Meta or Shopify if you link them.

Loopy Studio is made for one person on their own computer. It listens on 127.0.0.1 only and has no login, so don't put it on a public server or behind a tunnel. To report a security problem, see [SECURITY.md](SECURITY.md).

## Skills

Loopy follows skills: folders with a `SKILL.md`, like Claude Code skills. On the **Skills** page, choose **Skill folders** to link a brand's workspace folder or add a skills library. Both the chat agent and the Director use them.

The Director picks a brand's skills for a video by reading two optional lists in the `SKILL.md` front matter:

- `formats:` the Director formats the skill can plan.
- `styles:` the Director styles the skill adds a look for.

Values are option keys. Each format and style in `GET /api/director/options` has a `key`, for example `drama-ad`, `story-product` or `before-after`. A skill can also say whether it writes the words or plans the shots with `role: script`, `role: visual` or `role: both`.

```markdown
---
name: Drama script
description: Writes short drama ad scripts from the brand's reviews.
formats: [drama-ad, story-product]
role: script
---

# Drama script

1. Read the brand docs...
```

When a format has no matching skill, the Director uses its simple planner.

## Contributing

Tests need ffmpeg. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
