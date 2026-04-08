#!/usr/bin/env node

/**
 * mcp-server.mjs
 * Combined MCP server for xAI Grok API + X Platform API.
 * All tools from both APIs in a single server.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

// Grok API (xAI)
import {
  search_web, search_x,
  generate_image, edit_image,
  generate_video, poll_video,
} from './core/grok.mjs';

// X Platform API
import {
  fetch_post, search_recent,
  get_bookmarks, get_user, get_me,
  post_tweet, delete_tweet,
  bookmark_post, unbookmark_post,
  upload_media,
} from './core/x-platform.mjs';

const server = new Server(
  { name: 'wip-x-xai-grok', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

// ── Tool Definitions ──

const TOOLS = [
  // ── Grok: Search ──
  {
    name: 'search_web',
    description: 'Search the web using xAI Grok. Returns AI-synthesized answer with citations. Use for current events, documentation, real-time data.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query' },
        allowed_domains: { type: 'array', items: { type: 'string' }, description: 'Restrict to these domains (max 5)' },
        excluded_domains: { type: 'array', items: { type: 'string' }, description: 'Exclude these domains (max 5)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'search_x',
    description: 'Search X (Twitter) using xAI Grok. Returns AI-synthesized summary of what people are saying. Use for social sentiment, trending discussions. Default tool for "search X".',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query' },
        allowed_x_handles: { type: 'array', items: { type: 'string' }, description: 'Only these accounts (max 10, no @)' },
        excluded_x_handles: { type: 'array', items: { type: 'string' }, description: 'Exclude these accounts (max 10, no @)' },
        from_date: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
        to_date: { type: 'string', description: 'End date (YYYY-MM-DD)' },
      },
      required: ['query'],
    },
  },

  // ── X Platform: Read ──
  {
    name: 'fetch_post',
    description: 'Fetch a single X/Twitter post by ID or URL. Returns full post data with author info. Use for reading specific tweets.',
    inputSchema: {
      type: 'object',
      properties: {
        id_or_url: { type: 'string', description: 'Tweet ID or full URL (e.g. https://x.com/user/status/123)' },
      },
      required: ['id_or_url'],
    },
  },
  {
    name: 'raw_x_search',
    description: 'Search recent tweets (last 7 days) using X API v2. Returns raw tweet data with metadata. Use when you need exact tweet text, not AI summary.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query (supports X search operators)' },
        max_results: { type: 'number', description: 'Max results (10-100, default 10)' },
        start_time: { type: 'string', description: 'Start time (ISO 8601)' },
        end_time: { type: 'string', description: 'End time (ISO 8601)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_bookmarks',
    description: 'Get bookmarked posts for the authenticated user. Requires OAuth credentials.',
    inputSchema: {
      type: 'object',
      properties: {
        max_results: { type: 'number', description: 'Max results (default 20)' },
      },
    },
  },
  {
    name: 'get_user',
    description: 'Get X user profile by username or ID.',
    inputSchema: {
      type: 'object',
      properties: {
        username_or_id: { type: 'string', description: 'Username (with or without @) or numeric user ID' },
      },
      required: ['username_or_id'],
    },
  },
  {
    name: 'get_me',
    description: 'Get the authenticated user\'s own X profile.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },

  // ── X Platform: Write ──
  {
    name: 'post_tweet',
    description: 'Post a new tweet. Requires OAuth credentials (not just bearer token).',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Tweet text (max 280 characters)' },
        reply_to: { type: 'string', description: 'Tweet ID to reply to' },
        quote_tweet_id: { type: 'string', description: 'Tweet ID to quote' },
        media_ids: { type: 'array', items: { type: 'string' }, description: 'Media IDs to attach (upload first with upload_media)' },
      },
      required: ['text'],
    },
  },
  {
    name: 'delete_tweet',
    description: 'Delete a tweet by ID. Requires OAuth credentials.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Tweet ID to delete' },
      },
      required: ['id'],
    },
  },
  {
    name: 'bookmark',
    description: 'Bookmark an X post. Requires OAuth credentials.',
    inputSchema: {
      type: 'object',
      properties: {
        tweet_id: { type: 'string', description: 'Tweet ID to bookmark' },
      },
      required: ['tweet_id'],
    },
  },
  {
    name: 'unbookmark',
    description: 'Remove a bookmark from an X post. Requires OAuth credentials.',
    inputSchema: {
      type: 'object',
      properties: {
        tweet_id: { type: 'string', description: 'Tweet ID to unbookmark' },
      },
      required: ['tweet_id'],
    },
  },
  {
    name: 'upload_media',
    description: 'Upload media (image/video/gif) for use in tweets. Returns a media ID.',
    inputSchema: {
      type: 'object',
      properties: {
        file_path: { type: 'string', description: 'Path to the file to upload' },
        media_type: { type: 'string', description: 'MIME type (auto-detected from extension if omitted)' },
      },
      required: ['file_path'],
    },
  },

  // ── Grok: Image Generation ──
  {
    name: 'generate_image',
    description: 'Generate images from text using Grok Imagine. $0.02/image. Returns temporary URL (download promptly).',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Text description of desired image (max 8000 chars)' },
        n: { type: 'number', description: 'Number of images (1-10, default: 1)' },
        aspect_ratio: { type: 'string', description: 'Aspect ratio: 1:1, 16:9, 9:16, 4:3, 3:2, etc.' },
        response_format: { type: 'string', description: '"url" or "b64_json" (default: "url")' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'edit_image',
    description: 'Edit images using natural language with Grok Imagine. Provide source image URL and edit instruction.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Edit instruction' },
        image: { type: 'string', description: 'Source image URL or base64 data URI' },
      },
      required: ['prompt', 'image'],
    },
  },

  // ── Grok: Video Generation ──
  {
    name: 'generate_video',
    description: 'Start async video generation with Grok Imagine. Returns request_id. Use poll_video to check status. 1-15 seconds, 480p or 720p.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Text description of desired video' },
        duration: { type: 'number', description: 'Duration in seconds (1-15, default: 5)' },
        resolution: { type: 'string', description: '"480p" or "720p" (default: "720p")' },
        aspect_ratio: { type: 'string', description: 'Aspect ratio: 16:9, 9:16, 1:1, etc.' },
        image: { type: 'string', description: 'Seed image URL for image-to-video (optional)' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'poll_video',
    description: 'Check status of a video generation request. Returns status, video URL when complete.',
    inputSchema: {
      type: 'object',
      properties: {
        request_id: { type: 'string', description: 'Request ID from generate_video' },
      },
      required: ['request_id'],
    },
  },
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS,
}));

// ── Tool Handlers ──

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: params } = request.params;

  try {
    let result;

    switch (name) {
      // ── Grok: Search ──
      case 'search_web':
        result = await search_web(params);
        return { content: [{ type: 'text', text: result.content + (result.citations?.length
          ? '\n\nSources:\n' + result.citations.map((c, i) => `${i + 1}. ${c.title || 'Untitled'} - ${c.url || ''}`).join('\n')
          : '') }] };

      case 'search_x':
        result = await search_x(params);
        return { content: [{ type: 'text', text: result.content + (result.citations?.length
          ? '\n\nSources:\n' + result.citations.map((c, i) => `${i + 1}. ${c.title || 'Untitled'} - ${c.url || ''}`).join('\n')
          : '') }] };

      // ── X Platform: Read ──
      case 'fetch_post':
        result = await fetch_post(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      case 'raw_x_search':
        result = await search_recent(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      case 'get_bookmarks':
        result = await get_bookmarks(params || {});
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      case 'get_user':
        result = await get_user(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      case 'get_me':
        result = await get_me();
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      // ── X Platform: Write ──
      case 'post_tweet':
        result = await post_tweet(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      case 'delete_tweet':
        result = await delete_tweet(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      case 'bookmark':
        result = await bookmark_post(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      case 'unbookmark':
        result = await unbookmark_post(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      case 'upload_media':
        result = await upload_media(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      // ── Grok: Image Generation ──
      case 'generate_image':
        result = await generate_image(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      case 'edit_image':
        result = await edit_image(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      // ── Grok: Video Generation ──
      case 'generate_video':
        result = await generate_video(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      case 'poll_video':
        result = await poll_video(params);
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };

      default:
        return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true };
    }
  } catch (error) {
    return { content: [{ type: 'text', text: `Error: ${error.message}` }], isError: true };
  }
});

// ── Start ──

const transport = new StdioServerTransport();
await server.connect(transport);
