import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const PERMISSIONS = [
  'catalog:read',
  'catalog:write',
  'orders:read',
  'orders:manage',
  'customers:read',
  'customers:manage',
  'settings:read',
  'settings:manage',
  'content:read',
  'content:manage',
] as const;

const READ_PERMISSIONS = [
  'catalog:read',
  'orders:read',
  'customers:read',
  'settings:read',
  'content:read',
] as const;

const DEFAULT_SETTINGS = [
  { key: 'store.name', value: 'EFluxCom Store', group: 'store', isPublic: true },
  { key: 'store.currency', value: 'USD', group: 'store', isPublic: true },
  { key: 'store.locale', value: 'en-US', group: 'store', isPublic: true },
  { key: 'store.timezone', value: 'UTC', group: 'store', isPublic: true },
  { key: 'tax.inclusive', value: false, group: 'tax', isPublic: false },
] as const;

const SEED_ADMIN_PASSWORD = process.env['SEED_ADMIN_PASSWORD'] ?? 'Admin123!';

async function seedAuthAndSettings(): Promise<void> {
  // Create permissions
  const permissionRecords = await Promise.all(
    PERMISSIONS.map((key) =>
      prisma.permission.upsert({
        where: { key },
        create: { key },
        update: {},
      }),
    ),
  );
  console.log(`Created ${permissionRecords.length} permissions`);

  // Create roles
  const superadminRole = await prisma.role.upsert({
    where: { name: 'superadmin' },
    create: { name: 'superadmin' },
    update: {},
  });

  const adminRole = await prisma.role.upsert({
    where: { name: 'admin' },
    create: { name: 'admin' },
    update: {},
  });
  console.log('Created roles: superadmin, admin');

  // Assign all permissions to superadmin
  for (const perm of permissionRecords) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: superadminRole.id, permissionId: perm.id },
      },
      create: { roleId: superadminRole.id, permissionId: perm.id },
      update: {},
    });
  }
  console.log('Assigned all permissions to superadmin');

  // Assign read permissions to admin
  const readPermRecords = permissionRecords.filter((p) =>
    (READ_PERMISSIONS as readonly string[]).includes(p.key),
  );
  for (const perm of readPermRecords) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id },
      },
      create: { roleId: adminRole.id, permissionId: perm.id },
      update: {},
    });
  }
  console.log('Assigned read permissions to admin');

  // Create initial admin user
  const adminPasswordHash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 12);
  const adminUser = await prisma.adminUser.upsert({
    where: {
      admin_email_unique: { email: 'admin@efluxcom.local', deletedAt: null as unknown as Date },
    },
    create: {
      email: 'admin@efluxcom.local',
      passwordHash: adminPasswordHash,
      firstName: 'Admin',
      lastName: 'User',
    },
    update: {},
  });

  // Assign superadmin role to admin user
  await prisma.adminUserRole.upsert({
    where: {
      adminUserId_roleId: { adminUserId: adminUser.id, roleId: superadminRole.id },
    },
    create: { adminUserId: adminUser.id, roleId: superadminRole.id },
    update: {},
  });
  console.log(`Created admin user: admin@efluxcom.local (superadmin)`);

  // Create default store settings
  for (const setting of DEFAULT_SETTINGS) {
    await prisma.storeSettings.upsert({
      where: { key: setting.key },
      create: {
        key: setting.key,
        value: setting.value as never,
        group: setting.group,
        isPublic: setting.isPublic,
      },
      update: {},
    });
  }
  console.log(`Created ${DEFAULT_SETTINGS.length} default store settings`);
}

async function seedAttributes(): Promise<{
  colorDef: { id: string };
  sizeDef: { id: string };
  materialDef: { id: string };
}> {
  // Color attribute (SELECT)
  const colorDef = await prisma.attributeDefinition.upsert({
    where: { slug: 'color' },
    create: {
      name: 'Color',
      slug: 'color',
      type: 'SELECT',
      isFilterable: true,
      isVisible: true,
      position: 0,
    },
    update: {},
  });

  const colorOptions = ['Red', 'Blue', 'Green', 'Black', 'White'];
  for (let i = 0; i < colorOptions.length; i++) {
    const label = colorOptions[i];
    const value = label.toLowerCase();
    await prisma.attributeOption.upsert({
      where: {
        attributeDefinitionId_value: {
          attributeDefinitionId: colorDef.id,
          value,
        },
      },
      create: {
        attributeDefinitionId: colorDef.id,
        label,
        value,
        position: i,
      },
      update: {},
    });
  }

  // Size attribute (SELECT)
  const sizeDef = await prisma.attributeDefinition.upsert({
    where: { slug: 'size' },
    create: {
      name: 'Size',
      slug: 'size',
      type: 'SELECT',
      isFilterable: true,
      isVisible: true,
      position: 1,
    },
    update: {},
  });

  const sizeOptions = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  for (let i = 0; i < sizeOptions.length; i++) {
    const label = sizeOptions[i];
    const value = label.toLowerCase();
    await prisma.attributeOption.upsert({
      where: {
        attributeDefinitionId_value: {
          attributeDefinitionId: sizeDef.id,
          value,
        },
      },
      create: {
        attributeDefinitionId: sizeDef.id,
        label,
        value,
        position: i,
      },
      update: {},
    });
  }

  // Material attribute (TEXT)
  const materialDef = await prisma.attributeDefinition.upsert({
    where: { slug: 'material' },
    create: {
      name: 'Material',
      slug: 'material',
      type: 'TEXT',
      isFilterable: true,
      isVisible: true,
      position: 2,
    },
    update: {},
  });

  console.log('Created attribute definitions: Color, Size, Material');

  return { colorDef, sizeDef, materialDef };
}

async function seedCatalog(attributeIds: {
  colorDef: { id: string };
  sizeDef: { id: string };
  materialDef: { id: string };
}): Promise<void> {
  // Categories
  const clothingCategory = await prisma.category.upsert({
    where: { category_slug_unique: { slug: 'clothing', deletedAt: null as unknown as Date } },
    create: {
      slug: 'clothing',
      name: 'Clothing',
      description: 'All clothing items',
      position: 0,
    },
    update: {},
  });

  await prisma.category.upsert({
    where: { category_slug_unique: { slug: 't-shirts', deletedAt: null as unknown as Date } },
    create: {
      slug: 't-shirts',
      name: 'T-Shirts',
      description: 'Casual t-shirts',
      parentId: clothingCategory.id,
      position: 0,
    },
    update: {},
  });

  const electronicsCategory = await prisma.category.upsert({
    where: { category_slug_unique: { slug: 'electronics', deletedAt: null as unknown as Date } },
    create: {
      slug: 'electronics',
      name: 'Electronics',
      description: 'Electronic devices and accessories',
      position: 1,
    },
    update: {},
  });

  await prisma.category.upsert({
    where: { category_slug_unique: { slug: 'accessories', deletedAt: null as unknown as Date } },
    create: {
      slug: 'accessories',
      name: 'Accessories',
      description: 'Fashion accessories',
      position: 2,
    },
    update: {},
  });

  console.log('Created categories: Clothing (T-Shirts), Electronics, Accessories');

  // Collection
  const newArrivalsCollection = await prisma.collection.upsert({
    where: { collection_slug_unique: { slug: 'new-arrivals', deletedAt: null as unknown as Date } },
    create: {
      slug: 'new-arrivals',
      name: 'New Arrivals',
      description: 'Latest products added to our store',
    },
    update: {},
  });
  console.log('Created collection: New Arrivals');

  // Product 1: Classic T-Shirt
  const tshirt = await prisma.product.upsert({
    where: { product_slug_unique: { slug: 'classic-cotton-tshirt', deletedAt: null as unknown as Date } },
    create: {
      slug: 'classic-cotton-tshirt',
      name: 'Classic Cotton T-Shirt',
      description: 'A comfortable cotton t-shirt for everyday wear.',
      shortDescription: 'Soft cotton tee',
      status: 'ACTIVE',
      metaTitle: 'Classic Cotton T-Shirt',
      metaDescription: 'Premium quality cotton t-shirt available in multiple colors and sizes.',
    },
    update: {},
  });

  // Connect T-Shirt to categories and collection
  await prisma.productCategory.upsert({
    where: { productId_categoryId: { productId: tshirt.id, categoryId: clothingCategory.id } },
    create: { productId: tshirt.id, categoryId: clothingCategory.id },
    update: {},
  });

  await prisma.productCollection.upsert({
    where: { productId_collectionId: { productId: tshirt.id, collectionId: newArrivalsCollection.id } },
    create: { productId: tshirt.id, collectionId: newArrivalsCollection.id },
    update: {},
  });

  // T-Shirt attribute: material
  await prisma.productAttributeValue.upsert({
    where: {
      productId_attributeDefinitionId: {
        productId: tshirt.id,
        attributeDefinitionId: attributeIds.materialDef.id,
      },
    },
    create: {
      productId: tshirt.id,
      attributeDefinitionId: attributeIds.materialDef.id,
      value: '100% Cotton',
    },
    update: {},
  });

  // T-Shirt variants
  const tshirtBlackM = await prisma.productVariant.upsert({
    where: { variant_sku_unique: { sku: 'TSH-BLK-M', deletedAt: null as unknown as Date } },
    create: {
      productId: tshirt.id,
      sku: 'TSH-BLK-M',
      name: 'Black / Medium',
      weight: 200,
      position: 0,
    },
    update: {},
  });

  await prisma.variantPrice.upsert({
    where: { variantId_currencyCode: { variantId: tshirtBlackM.id, currencyCode: 'USD' } },
    create: { variantId: tshirtBlackM.id, currencyCode: 'USD', amount: 2999 },
    update: {},
  });

  const tshirtWhiteL = await prisma.productVariant.upsert({
    where: { variant_sku_unique: { sku: 'TSH-WHT-L', deletedAt: null as unknown as Date } },
    create: {
      productId: tshirt.id,
      sku: 'TSH-WHT-L',
      name: 'White / Large',
      weight: 210,
      position: 1,
    },
    update: {},
  });

  await prisma.variantPrice.upsert({
    where: { variantId_currencyCode: { variantId: tshirtWhiteL.id, currencyCode: 'USD' } },
    create: { variantId: tshirtWhiteL.id, currencyCode: 'USD', amount: 2999 },
    update: {},
  });

  // Product 2: Wireless Mouse
  const mouse = await prisma.product.upsert({
    where: { product_slug_unique: { slug: 'wireless-ergonomic-mouse', deletedAt: null as unknown as Date } },
    create: {
      slug: 'wireless-ergonomic-mouse',
      name: 'Wireless Ergonomic Mouse',
      description: 'A sleek wireless mouse designed for all-day comfort.',
      shortDescription: 'Ergonomic wireless mouse',
      status: 'ACTIVE',
      metaTitle: 'Wireless Ergonomic Mouse',
      metaDescription: 'Premium wireless mouse with ergonomic design.',
    },
    update: {},
  });

  await prisma.productCategory.upsert({
    where: { productId_categoryId: { productId: mouse.id, categoryId: electronicsCategory.id } },
    create: { productId: mouse.id, categoryId: electronicsCategory.id },
    update: {},
  });

  await prisma.productCollection.upsert({
    where: { productId_collectionId: { productId: mouse.id, collectionId: newArrivalsCollection.id } },
    create: { productId: mouse.id, collectionId: newArrivalsCollection.id },
    update: {},
  });

  const mouseBlack = await prisma.productVariant.upsert({
    where: { variant_sku_unique: { sku: 'MSE-BLK', deletedAt: null as unknown as Date } },
    create: {
      productId: mouse.id,
      sku: 'MSE-BLK',
      name: 'Black',
      weight: 85,
      length: 12,
      width: 7,
      height: 4,
      dimensionUnit: 'CM',
      position: 0,
    },
    update: {},
  });

  await prisma.variantPrice.upsert({
    where: { variantId_currencyCode: { variantId: mouseBlack.id, currencyCode: 'USD' } },
    create: { variantId: mouseBlack.id, currencyCode: 'USD', amount: 4999 },
    update: {},
  });

  console.log('Created products: Classic Cotton T-Shirt, Wireless Ergonomic Mouse');
}

async function main(): Promise<void> {
  console.log('Seeding database...');

  await seedAuthAndSettings();
  const attributeIds = await seedAttributes();
  await seedCatalog(attributeIds);

  console.log('Seeding complete!');
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
