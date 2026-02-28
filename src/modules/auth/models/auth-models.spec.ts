import { LazyMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/lazy-metadata.storage';
import { TypeMetadataStorage } from '@nestjs/graphql/dist/schema-builder/storages/type-metadata.storage';
import { CustomerModel } from './customer.model';
import { AdminUserModel } from './admin-user.model';
import { RoleModel } from './role.model';
import { PermissionModel } from './permission.model';
import {
  RegisterSuccess,
  LoginSuccess,
  AdminLoginSuccess,
  RefreshTokenSuccess,
  RequestPasswordResetSuccess,
  ResetPasswordSuccess,
  LogoutPayload,
  AuthenticationError,
} from './auth-payloads.model';

const MODEL_TYPES: Function[] = [
  CustomerModel,
  AdminUserModel,
  RoleModel,
  PermissionModel,
  RegisterSuccess,
  LoginSuccess,
  AdminLoginSuccess,
  RefreshTokenSuccess,
  RequestPasswordResetSuccess,
  ResetPasswordSuccess,
  LogoutPayload,
  AuthenticationError,
];

describe('Auth models', () => {
  it('should instantiate all model classes', () => {
    for (const ModelClass of MODEL_TYPES) {
      expect(new ModelClass()).toBeDefined();
    }
  });

  it('should resolve all @Field type factory functions', () => {
    LazyMetadataStorage.load(MODEL_TYPES);

    const storage = TypeMetadataStorage as unknown as {
      metadataByTargetCollection: {
        get(target: Function): {
          fields: { getAll(): Array<{ typeFn?: () => unknown }> };
        };
      };
    };

    for (const type of MODEL_TYPES) {
      const targetMeta = storage.metadataByTargetCollection.get(type);
      const fields = targetMeta.fields.getAll();
      for (const field of fields) {
        if (field.typeFn) {
          expect(() => field.typeFn!()).not.toThrow();
        }
      }
    }
  });
});
