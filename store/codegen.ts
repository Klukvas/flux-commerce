import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: 'http://localhost:3000/graphql',
  documents: ['src/operations/**/*.ts'],
  ignoreNoDocuments: true,
  generates: {
    './src/lib/graphql/generated/': {
      preset: 'client',
      config: {
        documentMode: 'string',
        scalars: {
          DateTime: 'string',
          JSON: 'Record<string, unknown>',
          BigInt: 'string',
        },
      },
    },
  },
};

export default config;
