import type { Config } from 'jest';

const config: Config = {
  displayName: 'e2e',
  rootDir: '..',
  testRegex: '.*\\.e2e-spec\\.ts$',
  transform: {
    '^.+\\.ts$': '@swc/jest',
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  moduleNameMapper: {
    '^(.*)\\.js$': '$1',
  },
  testEnvironment: 'node',
  coverageDirectory: '<rootDir>/coverage/e2e',
  testTimeout: 60000,
};

export default config;
