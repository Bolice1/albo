import { exportJWK, generateKeyPair, JWK, KeyLike, SignJWT } from 'jose';
import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { AddressInfo } from 'node:net';

export interface WeatherAndAirQualityTestServer {
  readonly baseUrl: string;
  setUnavailable(unavailable: boolean): void;
  close(): Promise<void>;
}

export interface RoutingAndWebhookTestServer {
  readonly baseUrl: string;
  readonly smsWebhookUrl: string;
  readonly pushWebhookUrl: string;
  readonly recordedWebhookBodies: Array<Record<string, unknown>>;
  setRoutingAvailable(available: boolean): void;
  setWebhookStatus(statusCode: number): void;
  clearRecordedWebhooks(): void;
  close(): Promise<void>;
}

export interface JwksOidcTestServer {
  readonly jwksUrl: string;
  readonly issuer: string;
  readonly audience: string;
  mintRs256Token(subject: string, extraClaims?: Record<string, unknown>): Promise<string>;
  mintWrongKeyRs256Token(subject: string): Promise<string>;
  close(): Promise<void>;
}

function listenEphemeral(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      resolve(addr.port);
    });
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

/**
 * Real local HTTP server implementing the Open-Meteo `/v1/forecast` and `/v1/air-quality`
 * JSON contracts consumed by `HttpEnvironmentalProviderAdapter`.
 */
export async function startWeatherAndAirQualityTestServer(): Promise<WeatherAndAirQualityTestServer> {
  let unavailable = false;

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    if (unavailable) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: true, reason: 'Upstream environmental feed unavailable' }));
      return;
    }

    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const nowIso = new Date().toISOString();

    if (url.pathname === '/v1/forecast') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          current: {
            time: nowIso,
            temperature_2m: 23.4,
            precipitation: 14.2,
          },
          current_units: {
            temperature_2m: 'degC',
            precipitation: 'mm',
          },
        }),
      );
      return;
    }

    if (url.pathname === '/v1/air-quality') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          current: {
            time: nowIso,
            pm2_5: 19.6,
          },
          current_units: {
            pm2_5: 'ug/m3',
          },
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end();
  });

  const port = await listenEphemeral(server);
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    setUnavailable(next: boolean) {
      unavailable = next;
    },
    close: () => closeServer(server),
  };
}

/**
 * Real local HTTP server implementing the OSRM `/route/v1/:profile/:coords` contract
 * and zero-PHI SMS/Push webhook gateway contracts.
 */
export async function startRoutingAndWebhookTestServer(): Promise<RoutingAndWebhookTestServer> {
  let routingAvailable = true;
  let webhookStatus = 200;
  const recordedWebhookBodies: Array<Record<string, unknown>> = [];

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');

    if (url.pathname.startsWith('/route/v1/')) {
      if (!routingAvailable) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: 'ServiceUnavailable' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          code: 'Ok',
          routes: [
            {
              distance: 4250,
              duration: 540,
            },
          ],
        }),
      );
      return;
    }

    if ((url.pathname === '/sms' || url.pathname === '/push') && req.method === 'POST') {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          parsed = {};
        }

        if (webhookStatus >= 200 && webhookStatus < 300) {
          recordedWebhookBodies.push(parsed);
          res.writeHead(webhookStatus, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              message_id: `gw-${String(parsed.channel ?? 'ext')}-${recordedWebhookBodies.length}`,
            }),
          );
          return;
        }

        res.writeHead(webhookStatus, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'gateway_rejected' }));
      });
      return;
    }

    res.writeHead(404);
    res.end();
  });

  const port = await listenEphemeral(server);
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    smsWebhookUrl: `${baseUrl}/sms`,
    pushWebhookUrl: `${baseUrl}/push`,
    recordedWebhookBodies,
    setRoutingAvailable(next: boolean) {
      routingAvailable = next;
    },
    setWebhookStatus(status: number) {
      webhookStatus = status;
    },
    clearRecordedWebhooks() {
      recordedWebhookBodies.length = 0;
    },
    close: () => closeServer(server),
  };
}

/**
 * Real local asymmetric RS256 OIDC JWKS server for testing `OidcJwtVerifierService` (`JWT_JWKS_URL`).
 */
export async function startJwksOidcTestServer(): Promise<JwksOidcTestServer> {
  const primaryPair = await generateKeyPair('RS256');
  const wrongPair = await generateKeyPair('RS256');

  const publicJwk: JWK = await exportJWK(primaryPair.publicKey);
  const primaryKid = 'primary';
  const untrustedKid = 'untrusted';
  publicJwk.kid = primaryKid;
  publicJwk.alg = 'RS256';
  publicJwk.use = 'sig';

  const issuer = 'https://oidc.synthetic.albo.invalid';
  const audience = 'albo-core-api';

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    if (req.url === '/.well-known/jwks.json') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ keys: [publicJwk] }));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const port = await listenEphemeral(server);

  const mintSignedToken = async (
    signer: KeyLike,
    kid: string,
    subject: string,
    extraClaims: Record<string, unknown> = {},
  ): Promise<string> => {
    const nowSec = Math.floor(Date.now() / 1000);
    return new SignJWT(extraClaims)
      .setProtectedHeader({ alg: 'RS256', kid, typ: 'JWT' })
      .setSubject(subject)
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt(nowSec)
      .setExpirationTime(nowSec + 900)
      .sign(signer);
  };

  return {
    jwksUrl: `http://127.0.0.1:${port}/.well-known/jwks.json`,
    issuer,
    audience,
    mintRs256Token: (subject, extra) =>
      mintSignedToken(primaryPair.privateKey, primaryKid, subject, extra),
    mintWrongKeyRs256Token: (subject) =>
      mintSignedToken(wrongPair.privateKey, untrustedKid, subject),
    close: () => closeServer(server),
  };
}
