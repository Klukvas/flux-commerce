import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

interface GqlOptions {
  readonly token?: string;
  readonly cookie?: string;
  readonly headers?: Readonly<Record<string, string>>;
}

interface GqlResponse {
  readonly body: {
    readonly data?: Record<string, unknown>;
    readonly errors?: ReadonlyArray<{
      readonly message: string;
      readonly extensions?: Record<string, unknown>;
    }>;
  };
  readonly headers: Record<string, string>;
}

export function gql(app: INestApplication) {
  return {
    async send(
      query: string,
      variables?: Record<string, unknown>,
      options?: GqlOptions,
    ): Promise<GqlResponse> {
      const req = request(app.getHttpServer()).post('/graphql').send({ query, variables });

      if (options?.token) {
        req.set('Authorization', `Bearer ${options.token}`);
      }
      if (options?.cookie) {
        req.set('Cookie', options.cookie);
      }
      if (options?.headers) {
        for (const [key, value] of Object.entries(options.headers)) {
          req.set(key, value);
        }
      }

      const res = await req.expect(200);
      return { body: res.body, headers: res.headers };
    },
  };
}

export function extractData<T>(body: { data?: Record<string, unknown> }, operationName: string): T {
  const data = body.data?.[operationName];
  if (data === undefined) {
    throw new Error(
      `Operation "${operationName}" not found in response. Keys: ${Object.keys(body.data ?? {}).join(', ')}`,
    );
  }
  return data as T;
}

export function expectSuccess<T>(
  body: { data?: Record<string, unknown> },
  operationName: string,
): T {
  const result = extractData<{ __typename: string }>(body, operationName);
  if (result.__typename && result.__typename.includes('Error')) {
    throw new Error(`Expected success but got ${result.__typename}: ${JSON.stringify(result)}`);
  }
  return result as T;
}

export function expectError(
  body: { data?: Record<string, unknown> },
  operationName: string,
  expectedTypename?: string,
): { __typename: string; message: string } {
  const result = extractData<{ __typename: string; message: string }>(body, operationName);
  if (expectedTypename && result.__typename !== expectedTypename) {
    throw new Error(`Expected ${expectedTypename} but got ${result.__typename}`);
  }
  return result;
}

export function extractCookie(headers: Record<string, string>, name: string): string | undefined {
  const cookies = headers['set-cookie'];
  if (!cookies) return undefined;

  const cookieArray = Array.isArray(cookies) ? cookies : [cookies];
  const match = cookieArray.find((c: string) => c.startsWith(`${name}=`));
  return match;
}

export function getCookieValue(cookieStr: string): string {
  return cookieStr.split(';')[0];
}
