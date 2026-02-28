import { GraphQLError } from 'graphql';
import { createComplexityPlugin } from './complexity.plugin';

// Mock graphql-query-complexity
const mockGetComplexity = jest.fn();
jest.mock('graphql-query-complexity', () => ({
  getComplexity: (...args: unknown[]) => mockGetComplexity(...args),
  simpleEstimator: jest.fn().mockReturnValue('simple-estimator'),
  fieldExtensionsEstimator: jest.fn().mockReturnValue('field-estimator'),
}));

describe('createComplexityPlugin', () => {
  const mockSchema = {} as any;

  beforeEach(() => {
    mockGetComplexity.mockReset();
  });

  it('should create a plugin object with requestDidStart', () => {
    const plugin = createComplexityPlugin(mockSchema);

    expect(plugin).toHaveProperty('requestDidStart');
    expect(typeof plugin.requestDidStart).toBe('function');
  });

  it('should allow queries below the complexity limit', async () => {
    mockGetComplexity.mockReturnValue(50);

    const plugin = createComplexityPlugin(mockSchema);
    const listeners = await plugin.requestDidStart!({} as any);
    const didResolve = (listeners as any).didResolveOperation;

    await expect(
      didResolve({
        request: { operationName: 'TestQuery', variables: {} },
        document: {},
      }),
    ).resolves.not.toThrow();
  });

  it('should throw GraphQLError when complexity exceeds the limit', async () => {
    mockGetComplexity.mockReturnValue(1500);

    const plugin = createComplexityPlugin(mockSchema);
    const listeners = await plugin.requestDidStart!({} as any);
    const didResolve = (listeners as any).didResolveOperation;

    await expect(
      didResolve({
        request: { operationName: 'HeavyQuery', variables: {} },
        document: {},
      }),
    ).rejects.toThrow(GraphQLError);
  });

  it('should include complexity and max in error message', async () => {
    mockGetComplexity.mockReturnValue(1200);

    const plugin = createComplexityPlugin(mockSchema);
    const listeners = await plugin.requestDidStart!({} as any);
    const didResolve = (listeners as any).didResolveOperation;

    await expect(
      didResolve({
        request: { operationName: null, variables: {} },
        document: {},
      }),
    ).rejects.toThrow(/1200.*1000/);
  });

  it('should handle null operationName and variables', async () => {
    mockGetComplexity.mockReturnValue(10);

    const plugin = createComplexityPlugin(mockSchema);
    const listeners = await plugin.requestDidStart!({} as any);
    const didResolve = (listeners as any).didResolveOperation;

    await expect(
      didResolve({
        request: { operationName: null, variables: null },
        document: {},
      }),
    ).resolves.not.toThrow();

    expect(mockGetComplexity).toHaveBeenCalledWith(
      expect.objectContaining({
        operationName: undefined,
        variables: {},
      }),
    );
  });
});
