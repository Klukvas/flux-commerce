import { PERMISSIONS_KEY, RequirePermission } from './require-permission.decorator';

describe('RequirePermission decorator', () => {
  it('should export the PERMISSIONS_KEY constant', () => {
    expect(PERMISSIONS_KEY).toBe('permissions');
  });

  it('should set metadata with a single permission', () => {
    const decorator = RequirePermission('catalog:read');

    class TestClass {
      testMethod() {}
    }

    decorator(TestClass.prototype, 'testMethod', Object.getOwnPropertyDescriptor(TestClass.prototype, 'testMethod')!);

    const metadata = Reflect.getMetadata(PERMISSIONS_KEY, TestClass.prototype.testMethod);

    expect(metadata).toEqual(['catalog:read']);
  });

  it('should set metadata with multiple permissions', () => {
    const decorator = RequirePermission('catalog:read', 'catalog:write', 'orders:read');

    class TestClass {
      testMethod() {}
    }

    decorator(TestClass.prototype, 'testMethod', Object.getOwnPropertyDescriptor(TestClass.prototype, 'testMethod')!);

    const metadata = Reflect.getMetadata(PERMISSIONS_KEY, TestClass.prototype.testMethod);

    expect(metadata).toEqual(['catalog:read', 'catalog:write', 'orders:read']);
  });

  it('should set metadata with no permissions (empty array)', () => {
    const decorator = RequirePermission();

    class TestClass {
      testMethod() {}
    }

    decorator(TestClass.prototype, 'testMethod', Object.getOwnPropertyDescriptor(TestClass.prototype, 'testMethod')!);

    const metadata = Reflect.getMetadata(PERMISSIONS_KEY, TestClass.prototype.testMethod);

    expect(metadata).toEqual([]);
  });
});
