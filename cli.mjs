#!/usr/bin/env node

/**
 * cli.mjs
 * Combined CLI for xAI Grok API + X Platform API.
 * Sensor (search, read) + Actuator (generate, write).
 */

import { writeFileSync } from 'node:fs';

// Grok API
import {
  search_web, search_x,
  generate_image, edit_image,
  generate_video, poll_video, wait_for_video,
} from './core/grok.mjs';

// X Platform API
import {
  fetch_post, search_recent,
  get_bookmarks, get_user, get_me,
  post_tweet, delete_tweet,
  bookmark_post, unbookmark_post,
  upload_media,
} from './core/x-platform.mjs';

const args = process.argv.slice(2);
const command = args[0];

function getFlag(name) {
  const prefix = `--${name}=`;
  const arg = args.find(a => a.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : null;
}

function getPositional(index) {
  const positionals = args.slice(1).filter(a => !a.startsWith('--'));
  return positionals[index] || null;
}

function usage() {
  console.log(`wip-x-xai-grok ... xAI Grok + X Platform. Everything X in one tool.

Grok Search (AI-synthesized):
  search-web "query" [--domains=a.com,b.com] [--exclude=x.com]
  search-x "query" [--handles=user1,user2] [--from=2026-01-01] [--to=2026-02-20]

X Platform Read:
  fetch <url_or_id>                           Fetch a single post
  x-search <query> [--max=10]                Search recent tweets (raw data)
  bookmarks [--max=20]                        Get your bookmarks
  user <username>                              Get user profile
  me                                           Get your profile

X Platform Write:
  post <text> [--reply-to=id] [--media=file] [--quote=id]
  delete <id>                                  Delete a tweet
  bookmark <tweet_id>                          Bookmark a post
  unbookmark <tweet_id>                        Remove a bookmark
  upload <file>                                Upload media, get media ID

Grok Image Generation:
  imagine "prompt" [--output=file.png] [--n=1] [--aspect=16:9]
  edit "prompt" --image=source.png [--output=out.png]

Grok Video Generation:
  video "prompt" [--duration=10] [--resolution=720p] [--output=out.mp4] [--wait]
  video-status <request_id>`);
}

async function main() {
  if (!command || command === '--help' || command === '-h') {
    usage();
    process.exit(0);
  }

  try {
    switch (command) {
      // ── Grok: Search ──

      case 'search-web': {
        const query = getPositional(0);
        if (!query) { console.error('Error: query required'); usage(); process.exit(1); }
        const opts = { query };
        const domains = getFlag('domains');
        const exclude = getFlag('exclude');
        if (domains) opts.allowed_domains = domains.split(',');
        if (exclude) opts.excluded_domains = exclude.split(',');

        const result = await search_web(opts);
        console.log(result.content);
        if (result.citations?.length) {
          console.log('\nSources:');
          result.citations.forEach((c, i) => console.log(`  ${i + 1}. ${c.title || 'Untitled'} - ${c.url || ''}`));
        }
        break;
      }

      case 'search-x': {
        const query = getPositional(0);
        if (!query) { console.error('Error: query required'); usage(); process.exit(1); }
        const opts = { query };
        const handles = getFlag('handles');
        const from = getFlag('from');
        const to = getFlag('to');
        if (handles) opts.allowed_x_handles = handles.split(',');
        if (from) opts.from_date = from;
        if (to) opts.to_date = to;

        const result = await search_x(opts);
        console.log(result.content);
        if (result.citations?.length) {
          console.log('\nSources:');
          result.citations.forEach((c, i) => console.log(`  ${i + 1}. ${c.title || 'Untitled'} - ${c.url || ''}`));
        }
        break;
      }

      // ── X Platform: Read ──

      case 'fetch': {
        const target = getPositional(0);
        if (!target) { console.error('Usage: wip-x-xai-grok fetch <url_or_id>'); process.exit(1); }
        const result = await fetch_post({ id_or_url: target });
        console.log(JSON.stringify(result, null, 2));
        break;
      }

      case 'x-search': {
        const query = getPositional(0);
        if (!query) { console.error('Usage: wip-x-xai-grok x-search <query>'); process.exit(1); }
        const max = getFlag('max') ? parseInt(getFlag('max'), 10) : undefined;
        const result = await search_recent({ query, max_results: max });
        if (result.data) {
          for (const tweet of result.data) {
            const author = result.includes?.users?.find(u => u.id === tweet.author_id);
            console.log(`@${author?.username || tweet.author_id}: ${tweet.text}`);
            console.log(`  ${tweet.created_at}  id:${tweet.id}`);
            console.log();
          }
          console.log(`${result.data.length} results`);
        } else {
          console.log('No results.');
        }
        break;
      }

      case 'bookmarks': {
        const max = getFlag('max') ? parseInt(getFlag('max'), 10) : undefined;
        const result = await get_bookmarks({ max_results: max });
        if (result.data) {
          for (const tweet of result.data) {
            const author = result.includes?.users?.find(u => u.id === tweet.author_id);
            console.log(`@${author?.username || tweet.author_id}: ${tweet.text}`);
            console.log(`  ${tweet.created_at}  id:${tweet.id}`);
            console.log();
          }
          console.log(`${result.data.length} bookmarks`);
        } else {
          console.log('No bookmarks.');
        }
        break;
      }

      case 'user': {
        const target = getPositional(0);
        if (!target) { console.error('Usage: wip-x-xai-grok user <username>'); process.exit(1); }
        const result = await get_user({ username_or_id: target });
        if (result.data) {
          const u = result.data;
          console.log(`@${u.username} (${u.name})`);
          if (u.description) console.log(u.description);
          if (u.public_metrics) {
            console.log(`Followers: ${u.public_metrics.followers_count}  Following: ${u.public_metrics.following_count}  Posts: ${u.public_metrics.tweet_count}`);
          }
          console.log(`ID: ${u.id}  Created: ${u.created_at}`);
        } else {
          console.log('User not found.');
        }
        break;
      }

      case 'me': {
        const result = await get_me();
        if (result.data) {
          const u = result.data;
          console.log(`@${u.username} (${u.name})`);
          if (u.description) console.log(u.description);
          if (u.public_metrics) {
            console.log(`Followers: ${u.public_metrics.followers_count}  Following: ${u.public_metrics.following_count}  Posts: ${u.public_metrics.tweet_count}`);
          }
          console.log(`ID: ${u.id}`);
        }
        break;
      }

      // ── X Platform: Write ──

      case 'post': {
        const text = getPositional(0);
        if (!text) { console.error('Usage: wip-x-xai-grok post <text>'); process.exit(1); }
        const replyTo = getFlag('reply-to');
        const quote = getFlag('quote');
        const mediaFile = getFlag('media');

        let mediaIds;
        if (mediaFile) {
          const upload = await upload_media({ file_path: mediaFile });
          if (upload.data?.id) mediaIds = [upload.data.id];
        }

        const result = await post_tweet({ text, reply_to: replyTo, media_ids: mediaIds, quote_tweet_id: quote });
        if (result.data) {
          console.log(`Posted: https://x.com/i/status/${result.data.id}`);
        } else {
          console.error('Failed to post:', result.errors);
        }
        break;
      }

      case 'delete': {
        const id = getPositional(0);
        if (!id) { console.error('Usage: wip-x-xai-grok delete <id>'); process.exit(1); }
        const result = await delete_tweet({ id });
        console.log(result.data?.deleted ? 'Deleted.' : 'Failed to delete.');
        break;
      }

      case 'bookmark': {
        const tweetId = getPositional(0);
        if (!tweetId) { console.error('Usage: wip-x-xai-grok bookmark <tweet_id>'); process.exit(1); }
        const result = await bookmark_post({ tweet_id: tweetId });
        console.log(result.data?.bookmarked ? 'Bookmarked.' : 'Failed to bookmark.');
        break;
      }

      case 'unbookmark': {
        const tweetId = getPositional(0);
        if (!tweetId) { console.error('Usage: wip-x-xai-grok unbookmark <tweet_id>'); process.exit(1); }
        const result = await unbookmark_post({ tweet_id: tweetId });
        console.log('Unbookmarked.');
        break;
      }

      case 'upload': {
        const file = getPositional(0);
        if (!file) { console.error('Usage: wip-x-xai-grok upload <file>'); process.exit(1); }
        const result = await upload_media({ file_path: file });
        if (result.data) {
          console.log(`Media ID: ${result.data.id}`);
        } else {
          console.error('Upload failed:', result.errors);
        }
        break;
      }

      // ── Grok: Image Generation ──

      case 'imagine': {
        const prompt = getPositional(0);
        if (!prompt) { console.error('Error: prompt required'); usage(); process.exit(1); }
        const opts = { prompt };
        const n = getFlag('n');
        const aspect = getFlag('aspect');
        const output = getFlag('output');
        if (n) opts.n = parseInt(n, 10);
        if (aspect) opts.aspect_ratio = aspect;

        const result = await generate_image(opts);
        for (const img of result.images) {
          if (output && img.url) {
            const res = await fetch(img.url);
            const buf = Buffer.from(await res.arrayBuffer());
            writeFileSync(output, buf);
            console.log(`Saved to ${output}`);
          } else {
            console.log(img.url || '[base64 data]');
          }
          if (img.revised_prompt) console.log(`Revised prompt: ${img.revised_prompt}`);
        }
        break;
      }

      case 'edit': {
        const prompt = getPositional(0);
        const image = getFlag('image');
        if (!prompt) { console.error('Error: prompt required'); usage(); process.exit(1); }
        if (!image) { console.error('Error: --image required'); usage(); process.exit(1); }
        const output = getFlag('output');

        const result = await edit_image({ prompt, image });
        for (const img of result.images) {
          if (output && img.url) {
            const res = await fetch(img.url);
            const buf = Buffer.from(await res.arrayBuffer());
            writeFileSync(output, buf);
            console.log(`Saved to ${output}`);
          } else {
            console.log(img.url || '[base64 data]');
          }
        }
        break;
      }

      // ── Grok: Video Generation ──

      case 'video': {
        const prompt = getPositional(0);
        if (!prompt) { console.error('Error: prompt required'); usage(); process.exit(1); }
        const opts = { prompt };
        const duration = getFlag('duration');
        const resolution = getFlag('resolution');
        const aspect = getFlag('aspect');
        const image = getFlag('image');
        const output = getFlag('output');
        const wait = args.includes('--wait');
        if (duration) opts.duration = parseInt(duration, 10);
        if (resolution) opts.resolution = resolution;
        if (aspect) opts.aspect_ratio = aspect;
        if (image) opts.image = image;

        const result = await generate_video(opts);
        console.log(`Video generation started. Request ID: ${result.request_id}`);

        if (wait || output) {
          console.log('Waiting for completion...');
          const video = await wait_for_video({ request_id: result.request_id });
          console.log(`Status: ${video.status}`);
          if (video.url) {
            if (output) {
              const res = await fetch(video.url);
              const buf = Buffer.from(await res.arrayBuffer());
              writeFileSync(output, buf);
              console.log(`Saved to ${output}`);
            } else {
              console.log(`URL: ${video.url}`);
            }
          }
        } else {
          console.log(`Check status: wip-x-xai-grok video-status ${result.request_id}`);
        }
        break;
      }

      case 'video-status': {
        const request_id = getPositional(0);
        if (!request_id) { console.error('Error: request_id required'); usage(); process.exit(1); }
        const result = await poll_video({ request_id });
        console.log(JSON.stringify(result, null, 2));
        break;
      }

      default:
        console.error(`Unknown command: ${command}`);
        usage();
        process.exit(1);
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}

main();
