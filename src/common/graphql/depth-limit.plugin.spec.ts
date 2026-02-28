import { GraphQLError, Kind, parse } from 'graphql';
import { createDepthLimitPlugin } from './depth-limit.plugin';

describe('createDepthLimitPlugin', () => {
  it('should create a plugin with requestDidStart', () => {
    const plugin = createDepthLimitPlugin();

    expect(plugin).toHaveProperty('requestDidStart');
    expect(typeof plugin.requestDidStart).toBe('function');
  });

  it('should allow queries within the depth limit', async () => {
    const plugin = createDepthLimitPlugin();
    const listeners = await plugin.requestDidStart!({} as any);
    const didResolve = (listeners as any).didResolveOperation;

    const document = parse(`
      query {
        user {
          name
          profile {
            bio
          }
        }
      }
    `);

    await expect(didResolve({ document })).resolves.not.toThrow();
  });

  it('should throw GraphQLError when depth exceeds 10', async () => {
    const plugin = createDepthLimitPlugin();
    const listeners = await plugin.requestDidStart!({} as any);
    const didResolve = (listeners as any).didResolveOperation;

    // Build a deeply nested query (depth 12)
    const document = parse(`
      query {
        l1 {
          l2 {
            l3 {
              l4 {
                l5 {
                  l6 {
                    l7 {
                      l8 {
                        l9 {
                          l10 {
                            l11 {
                              l12
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    `);

    await expect(didResolve({ document })).rejects.toThrow(GraphQLError);
    await expect(didResolve({ document })).rejects.toThrow(/too deep/i);
  });

  it('should allow queries exactly at depth 10', async () => {
    const plugin = createDepthLimitPlugin();
    const listeners = await plugin.requestDidStart!({} as any);
    const didResolve = (listeners as any).didResolveOperation;

    const document = parse(`
      query {
        l1 {
          l2 {
            l3 {
              l4 {
                l5 {
                  l6 {
                    l7 {
                      l8 {
                        l9 {
                          l10
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    `);

    await expect(didResolve({ document })).resolves.not.toThrow();
  });

  it('should handle queries with no selection sets (depth 1)', async () => {
    const plugin = createDepthLimitPlugin();
    const listeners = await plugin.requestDidStart!({} as any);
    const didResolve = (listeners as any).didResolveOperation;

    const document = parse(`
      query {
        version
      }
    `);

    await expect(didResolve({ document })).resolves.not.toThrow();
  });

  it('should handle documents with non-operation definitions', async () => {
    const plugin = createDepthLimitPlugin();
    const listeners = await plugin.requestDidStart!({} as any);
    const didResolve = (listeners as any).didResolveOperation;

    // Document with a fragment definition (non-operation)
    const document = parse(`
      query {
        user {
          name
        }
      }
      fragment UserFields on User {
        name
        email
      }
    `);

    await expect(didResolve({ document })).resolves.not.toThrow();
  });
});
