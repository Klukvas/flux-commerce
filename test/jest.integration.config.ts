import type { Config } from 'jest';

const config: Config = {
  displayName: 'integration',
  rootDir: '..',
  testRegex: '.*\\.integration\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': '@swc/jest',
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  moduleNameMapper: {
    '^(.*)\\.js$': '$1',
  },
  testEnvironment: 'node',
  coverageDirectory: '<rootDir>/coverage/integration',
  testTimeout: 30000,
};

export default config;
