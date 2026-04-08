/**
 * core/auth.mjs
 * Unified auth for xAI Grok API + X Platform API.
 * All credentials come from 1Password via the JS SDK helper.
 *
 * xAI key: 1Password item "x.ai - wip-computer-beta" field "credential"
 * X Platform: 1Password item "X API Key - wip-01" fields:
 *   "bearer token", "api key", "api secret", "access token", "access token secret"
 */

import { opRead, opReadMultiple } from '@wipcomputer/wip-1password/helper';

// ── xAI Grok Auth ──

let _xaiKey = null;

/**
 * Resolve xAI API key from 1Password.
 */
export async function resolveXaiKey() {
  if (_xaiKey) return _xaiKey;

  try {
    _xaiKey = await opRead('x.ai - wip-computer-beta', 'credential');
    return _xaiKey;
  } catch (err) {
    throw new Error(
      'xAI API key not found in 1Password.\n' +
      'Expected: vault "Agent Secrets", item "x.ai - wip-computer-beta", field "credential".\n' +
      'Get your key from https://console.x.ai/'
    );
  }
}

// ── X Platform Auth ──

let _xAuth = null;

/**
 * Resolve all X Platform credentials from 1Password.
 */
export async function resolveXAuth() {
  if (_xAuth) return _xAuth;

  try {
    const fields = await opReadMultiple('X API Key - wip-01', [
      'bearer token', 'api key', 'api secret', 'access token', 'access token secret'
    ]);

    _xAuth = {
      bearerToken: fields['bearer token'],
      apiKey: fields['api key'],
      apiSecret: fields['api secret'],
      accessToken: fields['access token'],
      accessTokenSecret: fields['access token secret'],
    };

    if (!_xAuth.bearerToken && !_xAuth.apiKey) {
      throw new Error('No bearer token or API key found');
    }

    return _xAuth;
  } catch (err) {
    throw new Error(
      'X Platform API credentials not found in 1Password.\n' +
      'Expected: vault "Agent Secrets", item "X API Key - wip-01".\n' +
      'Fields: "bearer token", "api key", "api secret", "access token", "access token secret".\n' +
      'Get credentials at https://developer.x.com/en/portal/dashboard'
    );
  }
}

/**
 * Build the config object for the @xdevplatform/xdk Client constructor.
 */
export async function getClientConfig(auth) {
  if (!auth) auth = await resolveXAuth();

  if (auth.apiKey && auth.apiSecret && auth.accessToken && auth.accessTokenSecret) {
    const { OAuth1 } = await import('@xdevplatform/xdk');
    const oauth1 = new OAuth1({
      apiKey: auth.apiKey,
      apiSecret: auth.apiSecret,
      accessToken: auth.accessToken,
      accessTokenSecret: auth.accessTokenSecret,
    });
    return { oauth1 };
  }

  if (auth.bearerToken) {
    return { bearerToken: auth.bearerToken };
  }

  throw new Error('No valid auth configuration. Need bearer token or full OAuth 1.0a credentials.');
}

/**
 * Reset cached credentials (for testing or credential rotation).
 */
export function resetAuth() {
  _xaiKey = null;
  _xAuth = null;
}
