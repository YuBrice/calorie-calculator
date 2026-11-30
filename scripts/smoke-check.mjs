import { spawn } from 'node:child_process';

const LOCAL_HOST = '127.0.0.1';
const LOCAL_PORT = 4173;
const LOCAL_URL = `http://${LOCAL_HOST}:${LOCAL_PORT}`;
const PREVIEW_READY_TIMEOUT_MS = 15_000;
const REQUEST_TIMEOUT_MS = 10_000;
const REMOTE_MAX_ATTEMPTS = 5;
const REMOTE_RETRY_DELAY_MS = 3_000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseArgs(argv) {
  let mode = null;
  let targetUrl = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--local') {
      mode = 'local';
    } else if (arg === '--url') {
      mode = 'url';
      targetUrl = argv[i + 1] ?? null;
      i += 1;
    } else if (arg.startsWith('--url=')) {
      mode = 'url';
      targetUrl = arg.slice('--url='.length);
    }
  }

  return { mode, targetUrl };
}

function normalizeBaseUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  return parsed.toString().replace(/\/+$/, '');
}

async function fetchWithTimeout(url) {
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const body = await response.text();
  return { response, body };
}

function startLocalPreviewServer() {
  const child = spawn(
    'npx',
    ['vite', 'preview', '--host', LOCAL_HOST, '--port', String(LOCAL_PORT), '--strictPort'],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    },
  );

  let logs = '';
  child.stdout?.on('data', (chunk) => {
    logs += chunk.toString();
  });
  child.stderr?.on('data', (chunk) => {
    logs += chunk.toString();
  });

  const stop = async () => {
    if (child.exitCode !== null || child.killed) {
      return;
    }

    try {
      if (process.platform !== 'win32' && child.pid) {
        process.kill(-child.pid, 'SIGTERM');
      } else {
        child.kill('SIGTERM');
      }
    } catch {
      // Process may have already exited.
    }

    const deadline = Date.now() + 3_000;
    while (child.exitCode === null && Date.now() < deadline) {
      await sleep(100);
    }

    if (child.exitCode === null) {
      try {
        if (process.platform !== 'win32' && child.pid) {
          process.kill(-child.pid, 'SIGKILL');
        } else {
          child.kill('SIGKILL');
        }
      } catch {
        // Ignore if already terminated.
      }
    }
  };

  return {
    child,
    getLogs: () => logs.trim(),
    stop,
  };
}

async function waitForServerReady(baseUrl, child, getLogs) {
  const deadline = Date.now() + PREVIEW_READY_TIMEOUT_MS;
  let lastError = null;

  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `Local preview server exited early (code ${child.exitCode}).\n${getLogs()}`,
      );
    }

    try {
      const res = await fetch(baseUrl, {
        signal: AbortSignal.timeout(2_000),
      });
      if (res.ok) {
        return;
      }
      lastError = new Error(`HTTP ${res.status}`);
    } catch (error) {
      lastError = error;
    }

    await sleep(300);
  }

  throw new Error(
    `Timed out waiting ${PREVIEW_READY_TIMEOUT_MS / 1000}s for ${baseUrl}: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }\n${getLogs()}`,
  );
}

function extractFirstAsset(html, extension) {
  const regex = new RegExp(`["'](\\/assets\\/[^"'\\s>]+\\.${extension})["']`);
  const match = html.match(regex);
  return match ? match[1] : null;
}

async function runChecks(baseUrl) {
  const results = [];

  // Check 1: GET /
  const root = await fetchWithTimeout(`${baseUrl}/`);
  const rootContentType = root.response.headers.get('content-type') ?? '';
  const hasTitle = /<title>[^<]*個人熱量與營養計算器[^<]*<\/title>/.test(root.body);
  const hasRootDiv = root.body.includes('<div id="root">');

  if (root.response.status !== 200) {
    throw new Error(`GET / returned HTTP ${root.response.status} (expected 200)`);
  }
  if (!rootContentType.toLowerCase().includes('text/html')) {
    throw new Error(`GET / content-type "${rootContentType}" does not include text/html`);
  }
  if (!hasTitle) {
    throw new Error('GET / HTML missing <title> containing "個人熱量與營養計算器"');
  }
  if (!hasRootDiv) {
    throw new Error('GET / HTML missing <div id="root">');
  }
  results.push(`PASS GET / -> 200 (${rootContentType}), title & #root verified`);

  // Check 2: First /assets/*.js and /assets/*.css
  const jsAssetPath = extractFirstAsset(root.body, 'js');
  const cssAssetPath = extractFirstAsset(root.body, 'css');

  if (!jsAssetPath) {
    throw new Error('Could not find /assets/*.js reference in index.html');
  }
  if (!cssAssetPath) {
    throw new Error('Could not find /assets/*.css reference in index.html');
  }

  const jsRes = await fetchWithTimeout(`${baseUrl}${jsAssetPath}`);
  if (jsRes.response.status !== 200 || jsRes.body.length === 0) {
    throw new Error(`GET ${jsAssetPath} failed (HTTP ${jsRes.response.status})`);
  }
  results.push(`PASS GET ${jsAssetPath} -> 200 (${jsRes.body.length} bytes)`);

  const cssRes = await fetchWithTimeout(`${baseUrl}${cssAssetPath}`);
  if (cssRes.response.status !== 200 || cssRes.body.length === 0) {
    throw new Error(`GET ${cssAssetPath} failed (HTTP ${cssRes.response.status})`);
  }
  results.push(`PASS GET ${cssAssetPath} -> 200 (${cssRes.body.length} bytes)`);

  // Check 3: GET /weekly (SPA fallback)
  const weekly = await fetchWithTimeout(`${baseUrl}/weekly`);
  const weeklyContentType = weekly.response.headers.get('content-type') ?? '';
  if (weekly.response.status !== 200) {
    throw new Error(`GET /weekly returned HTTP ${weekly.response.status} (expected 200)`);
  }
  if (!weekly.body.includes('<div id="root">')) {
    throw new Error('GET /weekly HTML missing <div id="root"> (SPA fallback failed)');
  }
  results.push(`PASS GET /weekly -> 200 (${weeklyContentType}), SPA fallback verified`);

  return results;
}

async function runWithRetry(baseUrl, maxAttempts, retryDelayMs) {
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await runChecks(baseUrl);
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(
          `[smoke-check] Attempt ${attempt}/${maxAttempts} failed (${message}). Retrying in ${
            retryDelayMs / 1000
          }s...`,
        );
        await sleep(retryDelayMs);
      }
    }
  }

  throw lastError;
}

async function main() {
  const { mode, targetUrl } = parseArgs(process.argv.slice(2));

  if (mode !== 'local' && (mode !== 'url' || !targetUrl)) {
    console.error('Usage: node scripts/smoke-check.mjs (--local | --url <https://...>)');
    process.exit(1);
  }

  if (mode === 'local') {
    const server = startLocalPreviewServer();
    try {
      await waitForServerReady(LOCAL_URL, server.child, server.getLogs);
      const summary = await runChecks(LOCAL_URL);
      console.log(`\nSmoke Check Summary (${LOCAL_URL}):`);
      for (const line of summary) {
        console.log(`- ${line}`);
      }
      console.log('All 4 smoke checks passed.');
    } finally {
      await server.stop();
    }
    return;
  }

  const normalizedUrl = normalizeBaseUrl(targetUrl);
  const summary = await runWithRetry(
    normalizedUrl,
    REMOTE_MAX_ATTEMPTS,
    REMOTE_RETRY_DELAY_MS,
  );
  console.log(`\nSmoke Check Summary (${normalizedUrl}):`);
  for (const line of summary) {
    console.log(`- ${line}`);
  }
  console.log('All 4 smoke checks passed.');
}

main().catch((error) => {
  console.error(`\nSmoke Check FAILED: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
