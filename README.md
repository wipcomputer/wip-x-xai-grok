###### WIP Computer
# wip-x-xai-grok

xAI Grok + X Platform. Everything X in one tool. Replaces wip-xai-grok and wip-xai-x.

**Grok API (api.x.ai):** search_web, search_x, generate_image, edit_image, generate_video, poll_video
**X Platform API (api.x.com):** fetch_post, search_recent, get_bookmarks, get_user, get_me, post_tweet, delete_tweet, bookmark, unbookmark, upload_media

Zero config. Auth via 1Password. Four interfaces: CLI, Module, MCP Server, Skill.

## Install

Open your AI coding tool and say:

```
Clone wipcomputer/wip-x-xai-grok and read the README and SKILL.md.
Then explain to me:
1. What is this tool?
2. What does it do?
3. What would it change or fix in our current system?

Then ask me if I have more questions, or if I want you to integrate it into our system.
```

### Authentication

Credentials are resolved automatically from 1Password via the `@wipcomputer/wip-1password` helper. No environment variables needed. See `core/auth.mjs` for details.

## Usage

### CLI

```bash
# Grok: AI-powered search
wip-x-xai-grok search-web "latest AI regulation developments"
wip-x-xai-grok search-x "what people are saying about OpenAI"
wip-x-xai-grok search-x "AI thoughts" --handles=elonmusk --from=2026-01-01

# X Platform: read
wip-x-xai-grok fetch https://x.com/parkertoddbrooks/status/123456
wip-x-xai-grok x-search "AI agents" --max=20
wip-x-xai-grok bookmarks --max=10
wip-x-xai-grok user parkertoddbrooks
wip-x-xai-grok me

# X Platform: write
wip-x-xai-grok post "Hello from wip-x-xai-grok"
wip-x-xai-grok post "Check this out" --media=photo.jpg
wip-x-xai-grok delete 123456
wip-x-xai-grok bookmark 123456
wip-x-xai-grok unbookmark 123456
wip-x-xai-grok upload photo.jpg

# Grok: image generation
wip-x-xai-grok imagine "a cat in space, photorealistic" --output=cat.png
wip-x-xai-grok imagine "minimalist logo" --aspect=16:9 --n=4
wip-x-xai-grok edit "make the sky purple" --image=photo.jpg --output=edited.jpg

# Grok: video generation
wip-x-xai-grok video "a sunset timelapse over the ocean" --duration=10 --wait
wip-x-xai-grok video-status abc123
```

### As a Module

```javascript
import { search_web, search_x, generate_image } from '@wipcomputer/wip-x-xai-grok';
import { fetch_post, post_tweet, get_bookmarks } from '@wipcomputer/wip-x-xai-grok/x-platform';

// Grok: search
const web = await search_web({ query: "UN climate summit" });
console.log(web.content);

// X Platform: read
const post = await fetch_post({ id_or_url: 'https://x.com/user/status/123' });
console.log(post.data.text);

// X Platform: write
const { data } = await post_tweet({ text: 'Hello from wip-x-xai-grok' });
console.log(`Posted: https://x.com/i/status/${data.id}`);
```

### MCP Server

Add to your `.mcp.json`:

```json
{
  "wip-x-xai-grok": {
    "command": "node",
    "args": ["/path/to/wip-x-xai-grok/mcp-server.mjs"]
  }
}
```

Exposes 16 tools: search_web, search_x, fetch_post, raw_x_search, get_bookmarks, get_user, get_me, post_tweet, delete_tweet, bookmark, unbookmark, upload_media, generate_image, edit_image, generate_video, poll_video.

## Tools

### Grok: Search (AI-synthesized)

| Tool | What | API |
|------|------|-----|
| `search_web` | Web search via Grok | api.x.ai |
| `search_x` | X/Twitter search via Grok (default for "search X") | api.x.ai |

### X Platform: Read (raw data)

| Tool | What | Auth |
|------|------|------|
| `fetch_post` | Fetch a post by ID or URL | Bearer |
| `raw_x_search` | Search tweets (last 7 days) | Bearer |
| `get_bookmarks` | Get your bookmarks | OAuth |
| `get_user` | Get user profile | Bearer |
| `get_me` | Get your own profile | OAuth |

### X Platform: Write

| Tool | What | Auth |
|------|------|------|
| `post_tweet` | Post a new tweet | OAuth |
| `delete_tweet` | Delete a tweet | OAuth |
| `bookmark` | Bookmark a post | OAuth |
| `unbookmark` | Remove a bookmark | OAuth |
| `upload_media` | Upload image/video/gif | OAuth |

### Grok: Media Generation

| Tool | What | Cost |
|------|------|------|
| `generate_image` | Text to image | $0.02/image |
| `edit_image` | Edit image with text | $0.022/image |
| `generate_video` | Text/image to video | $0.05-0.07/sec |
| `poll_video` | Check video status | free |

## Attribution

Grok search functions ported from [castanley/grok v1.0.3](https://clawhub.ai/castanley/grok) by Christopher Stanley on [ClawHub](https://clawhub.ai).

X Platform functions built on [@xdevplatform/xdk](https://github.com/xdevplatform/xdk) v0.4.0 (official X TypeScript SDK).

---

## License

```
MIT    All CLI tools, MCP servers, skills, and hooks (use anywhere, no restrictions).
AGPL   Commercial redistribution, marketplace listings, or bundling into paid services.
```

AGPL for personal use is free. Commercial licenses available.

Built by Parker Todd Brooks, Lēsa (OpenClaw, Claude Opus 4.6), Claude Code (Claude Opus 4.6).

By submitting a PR, you agree to the [Contributor License Agreement](CLA.md).
